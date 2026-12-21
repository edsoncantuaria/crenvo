import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import type { AppDb } from '../db/client';
import { activity, clients, connections, posts, usage } from '../db/schema';
import { imageInput } from '../domain/post-input';
import type { ClientRow } from '../env';
import { AppError } from '../lib/errors';
import { logActivity } from './activity';
import { parseImage } from './images';

export const clientInput = z.object({
  nome: z.string().trim().min(2, 'Diga o nome do negócio.').max(80),
  /** Ausente: mantém. `null`: remove. Objeto: substitui. */
  imagem: imageInput.nullable().optional(),
});
export type ClientInput = z.infer<typeof clientInput>;
const MAX_CLIENTS = 20;

export async function listClients(db: AppDb, userId: string): Promise<ClientRow[]> {
  return db.select().from(clients).where(eq(clients.userId, userId)).orderBy(clients.createdAt);
}

export async function findClient(db: AppDb, userId: string, id: string): Promise<ClientRow | null> {
  return (await db.select().from(clients).where(and(eq(clients.id, id), eq(clients.userId, userId))).get()) ?? null;
}

const sameName = (a: string, b: string): boolean => a.localeCompare(b, 'pt-BR', { sensitivity: 'accent' }) === 0;

/** Duas marcas com o mesmo nome ficam indistinguíveis no seletor e na lista: o servidor recusa. */
function assertNameFree(existing: ClientRow[], name: string, ignoreId?: string): void {
  if (existing.some((c) => c.id !== ignoreId && sameName(c.name, name))) throw new AppError('nome_repetido', 409);
}

export async function createClient(
  db: AppDb,
  userId: string,
  input: string | ClientInput,
  now: number,
): Promise<ClientRow> {
  const data: ClientInput = typeof input === 'string' ? { nome: input } : input;
  const existing = await listClients(db, userId);
  if (existing.length >= MAX_CLIENTS) throw new AppError('limite_de_clientes', 409, { limite: MAX_CLIENTS });
  assertNameFree(existing, data.nome);
  const image = data.imagem ? parseImage(data.imagem) : null;
  const row: ClientRow = {
    id: crypto.randomUUID(),
    userId,
    name: data.nome,
    tagsJson: '[]',
    avatarName: image?.name ?? '',
    avatarMime: image?.mime ?? '',
    avatarData: image?.data ?? '',
    createdAt: now,
  };
  await db.insert(clients).values(row);
  return row;
}

export async function updateClient(
  db: AppDb,
  client: ClientRow,
  input: string | ClientInput,
  now: number,
): Promise<ClientRow> {
  const data: ClientInput = typeof input === 'string' ? { nome: input } : input;
  assertNameFree(await listClients(db, client.userId), data.nome, client.id);
  const image = data.imagem ? parseImage(data.imagem) : null;
  const imageChange =
    data.imagem === undefined
      ? {}
      : { avatarName: image?.name ?? '', avatarMime: image?.mime ?? '', avatarData: image?.data ?? '' };
  await db.update(clients).set({ name: data.nome, ...imageChange }).where(eq(clients.id, client.id));
  const mudouNome = data.nome !== client.name;
  const mudouFoto = data.imagem !== undefined;
  if (mudouNome) await logActivity(db, client.id, now, `Nome do negócio alterado para ${data.nome}`);
  else if (mudouFoto) await logActivity(db, client.id, now, image ? 'Foto do negócio atualizada' : 'Foto do negócio removida');
  return (await findClient(db, client.userId, client.id)) ?? client;
}

export const renameClient = updateClient;

export async function clientAvatar(db: AppDb, clientId: string): Promise<{ mime: string; data: string } | null> {
  const row = await db
    .select({ mime: clients.avatarMime, data: clients.avatarData })
    .from(clients)
    .where(eq(clients.id, clientId))
    .get();
  return row && row.data ? row : null;
}

/** Apaga o cliente com a agenda, a atividade e o uso. A última marca da conta não pode ser apagada. */
export async function deleteClient(db: AppDb, userId: string, client: ClientRow): Promise<void> {
  if ((await listClients(db, userId)).length <= 1) throw new AppError('ultimo_cliente', 409);
  await removeClientData(db, client.id);
}

export async function removeClientData(db: AppDb, clientId: string): Promise<void> {
  await db.batch([
    db.delete(posts).where(eq(posts.clientId, clientId)),
    db.delete(activity).where(eq(activity.clientId, clientId)),
    db.delete(usage).where(eq(usage.clientId, clientId)),
    db.delete(connections).where(eq(connections.clientId, clientId)),
    db.delete(clients).where(eq(clients.id, clientId)),
  ]);
}
