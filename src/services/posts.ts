import { and, eq, getTableColumns } from 'drizzle-orm';
import type { AppDb } from '../db/client';
import { posts } from '../db/schema';
import type { CreatePostInput, UpdatePostInput, WhenInput } from '../domain/post-input';
import { RULES, channelProblem, checkSchedule, nextFree, type Slot, type Status } from '../domain/rules';
import type { ClientRow } from '../env';
import { AppError } from '../lib/errors';
import { addDays, minutesOf } from '../lib/time';
import { logActivity } from './activity';
import { accountOf } from './connections';
import { parseImage } from './images';
import { toPostDto, type PostListRow } from './post-dto';

/** Tudo que uma operação precisa saber do cliente e do instante atual. */
export interface ClientCtx {
  db: AppDb;
  client: ClientRow;
  nowMs: number;
  clock: { dia: string; hora: string };
}

const { imageData, ...listColumns } = getTableColumns(posts);
void imageData; // a imagem fica fora das listagens

const toSlots = (rows: PostListRow[]): Slot[] =>
  rows.map((r) => ({ id: r.id, dia: r.dia, hora: r.hora, status: r.status as Status }));

export async function listPostRows(db: AppDb, clientId: string): Promise<PostListRow[]> {
  return db.select(listColumns).from(posts).where(eq(posts.clientId, clientId));
}

export async function listPosts(db: AppDb, clientId: string) {
  return (await listPostRows(db, clientId)).map(toPostDto);
}

async function loadRow(ctx: ClientCtx, id: string): Promise<PostListRow> {
  const row = await ctx.db
    .select(listColumns)
    .from(posts)
    .where(and(eq(posts.id, id), eq(posts.clientId, ctx.client.id)))
    .get();
  if (!row) throw new AppError('post_nao_encontrado', 404);
  return row;
}

interface Placement {
  status: Status;
  dia: string;
  hora: string;
}

/** Traduz "para onde vai" em status/dia/hora, aplicando relógio, agenda e intervalo entre posts. */
async function place(ctx: ClientCtx, when: WhenInput, ignoreId?: string): Promise<Placement> {
  if (when.tipo === 'rascunho') return { status: 'rascunho', dia: '', hora: '' };
  const others = toSlots(await listPostRows(ctx.db, ctx.client.id));
  if (when.tipo === 'proximo-livre') {
    const hora = nextFree(others, ctx.clock.dia, minutesOf(ctx.clock.hora), ignoreId);
    if (!hora) throw new AppError('sem_horario_hoje', 409);
    return { status: 'agendado', dia: ctx.clock.dia, hora };
  }
  const maxDia = addDays(ctx.clock.dia, RULES.diasAFrente);
  const problem = checkSchedule({ dia: when.dia, hora: when.hora, ignoreId }, ctx.clock, others, maxDia);
  if (problem) throw new AppError(problem.error, 422, problem.conflictHora ? { horaOcupada: problem.conflictHora } : {});
  return { status: 'agendado', dia: when.dia, hora: when.hora };
}

/** Só entra na agenda o que a rede vai aceitar: conta conectada e, no Instagram, imagem JPEG. */
async function assertPublishable(ctx: ClientCtx, placement: Placement, channel: string, imageMime: string): Promise<void> {
  if (placement.status !== 'agendado') return;
  const problem = channelProblem(channel, await accountOf(ctx.db, ctx.client.id), imageMime);
  if (problem) throw new AppError(problem, 422);
}

export async function createPost(ctx: ClientCtx, input: CreatePostInput) {
  const placement = await place(ctx, input.quando ?? { tipo: 'rascunho' });
  const image = input.imagem ? parseImage(input.imagem) : null;
  await assertPublishable(ctx, placement, input.canal, image?.mime ?? '');
  const id = crypto.randomUUID();
  await ctx.db.insert(posts).values({
    id,
    clientId: ctx.client.id,
    ...placement,
    title: input.titulo,
    body: input.texto,
    tagsJson: JSON.stringify(input.tags),
    channel: input.canal,
    imageName: image?.name ?? '',
    imageMime: image?.mime ?? '',
    imageData: image?.data ?? '',
    createdAt: ctx.nowMs,
    updatedAt: ctx.nowMs,
  });
  const verb = placement.status === 'agendado' ? 'Agendado' : 'Rascunho salvo';
  await logActivity(ctx.db, ctx.client.id, ctx.nowMs, `${verb}: ${input.titulo}`);
  return toPostDto(await loadRow(ctx, id));
}

function assertEditable(status: string): void {
  if (status === 'publicado') throw new AppError('post_publicado', 409);
  if (status === 'enviando') throw new AppError('post_enviando', 409);
}

const ACTIVITY_VERB: Record<string, string> = {
  'rascunho>agendado': 'Agendado',
  'falha>agendado': 'Reagendado após falha',
  'agendado>agendado': 'Editado',
  'agendado>rascunho': 'Agendamento cancelado',
  'rascunho>rascunho': 'Rascunho salvo',
  'falha>falha': 'Editado',
};

export async function updatePost(ctx: ClientCtx, id: string, input: UpdatePostInput) {
  const row = await loadRow(ctx, id);
  assertEditable(row.status);
  const placement: Placement = input.quando
    ? await place(ctx, input.quando, id)
    : { status: row.status as Status, dia: row.dia, hora: row.hora };
  const image = input.imagem ? parseImage(input.imagem) : null;
  const imageChange =
    input.imagem === undefined
      ? {}
      : { imageName: image?.name ?? '', imageMime: image?.mime ?? '', imageData: image?.data ?? '' };
  await assertPublishable(ctx, placement, input.canal, input.imagem === undefined ? row.imageMime : (image?.mime ?? ''));
  const changed = await ctx.db
    .update(posts)
    .set({
      ...placement,
      error: placement.status === 'falha' ? row.error : '',
      title: input.titulo,
      body: input.texto,
      tagsJson: JSON.stringify(input.tags),
      channel: input.canal,
      updatedAt: ctx.nowMs,
      ...imageChange,
    })
    .where(and(eq(posts.id, id), eq(posts.status, row.status)))
    .returning({ id: posts.id });
  if (changed.length === 0) throw new AppError('post_enviando', 409);
  const verb = ACTIVITY_VERB[`${row.status}>${placement.status}`] ?? 'Editado';
  await logActivity(ctx.db, ctx.client.id, ctx.nowMs, `${verb}: ${input.titulo}`);
  return toPostDto(await loadRow(ctx, id));
}

/** Nova tentativa de um post que falhou: vai para o próximo horário livre depois do relógio, nunca para o passado. */
export async function retryPost(ctx: ClientCtx, id: string) {
  const row = await loadRow(ctx, id);
  if (row.status !== 'falha') throw new AppError('post_nao_falhou', 409);
  const placement = await place(ctx, { tipo: 'proximo-livre' }, id);
  await assertPublishable(ctx, placement, row.channel, row.imageMime);
  await ctx.db.update(posts).set({ ...placement, error: '', updatedAt: ctx.nowMs }).where(eq(posts.id, id));
  await logActivity(ctx.db, ctx.client.id, ctx.nowMs, `Reagendado após falha: ${row.title}`);
  return toPostDto(await loadRow(ctx, id));
}

export async function removePost(ctx: ClientCtx, id: string, verb = 'Excluído'): Promise<void> {
  const row = await loadRow(ctx, id);
  if (row.status === 'enviando') throw new AppError('post_enviando', 409);
  await ctx.db.delete(posts).where(eq(posts.id, id));
  await logActivity(ctx.db, ctx.client.id, ctx.nowMs, `${verb}: ${row.title}`);
}

/** Cópia como rascunho, com a imagem, sem dia nem horário. */
export async function duplicatePost(ctx: ClientCtx, id: string) {
  await loadRow(ctx, id);
  const full = await ctx.db.select().from(posts).where(eq(posts.id, id)).get();
  if (!full) throw new AppError('post_nao_encontrado', 404);
  const copyId = crypto.randomUUID();
  await ctx.db.insert(posts).values({
    ...full,
    id: copyId,
    status: 'rascunho',
    dia: '',
    hora: '',
    error: '',
    externalUrl: '',
    createdAt: ctx.nowMs,
    updatedAt: ctx.nowMs,
  });
  return toPostDto(await loadRow(ctx, copyId));
}

export async function postImage(ctx: ClientCtx, id: string): Promise<{ mime: string; data: string } | null> {
  const row = await ctx.db
    .select({ mime: posts.imageMime, data: posts.imageData })
    .from(posts)
    .where(and(eq(posts.id, id), eq(posts.clientId, ctx.client.id)))
    .get();
  return row && row.data ? row : null;
}
