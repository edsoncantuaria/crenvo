import { and, eq, inArray, lt } from 'drizzle-orm';
import type { AppDb } from './db/client';
import { clients, posts } from './db/schema';
import type { ClientRow, Env } from './env';
import { localParts, MINUTE } from './lib/time';
import { logActivity } from './services/activity';
import { captionOf, channelFor, type Channel, type OutgoingPost, type PublishResult } from './services/channel';
import { loadConnection, type Connection } from './services/connections';
import { imageBytes } from './services/images';
import { mediaUrl } from './services/media-link';

export interface PublishOutcome {
  publicados: string[];
  falharam: string[];
}

type PostRow = typeof posts.$inferSelect;

const STUCK_MS = 10 * MINUTE;
const INTERRUPTED = 'O envio foi interrompido. Confira na rede se o post saiu antes de tentar de novo.';
const DISCONNECTED = 'Nenhuma conta conectada para este cliente. Conecte a Página em Conta.';

/** Passa o post para "enviando" só se ainda estiver agendado: duas execuções nunca publicam o mesmo post. */
async function claim(db: AppDb, id: string, now: number): Promise<boolean> {
  const rows = await db
    .update(posts)
    .set({ status: 'enviando', updatedAt: now })
    .where(and(eq(posts.id, id), eq(posts.status, 'agendado')))
    .returning({ id: posts.id });
  return rows.length > 0;
}

async function outgoing(env: Env, post: PostRow, now: number): Promise<OutgoingPost> {
  const image = post.imageData
    ? { bytes: imageBytes(post.imageData), mime: post.imageMime, name: post.imageName, publicUrl: await mediaUrl(env, post.id, now) }
    : null;
  return { channel: post.channel, caption: captionOf(post.body, JSON.parse(post.tagsJson) as string[]), image };
}

async function send(env: Env, channel: Channel, connection: Connection | null, post: PostRow, now: number): Promise<PublishResult> {
  if (!connection) return { ok: false, error: DISCONNECTED };
  try {
    return await channel.publish(connection.account, connection.token, await outgoing(env, post, now));
  } catch (error) {
    console.warn('publicação falhou', error instanceof Error ? error.message : 'erro');
    return { ok: false, error: INTERRUPTED };
  }
}

async function record(db: AppDb, post: PostRow, result: PublishResult, now: number): Promise<void> {
  const change = result.ok
    ? { status: 'publicado', error: '', externalUrl: result.url, updatedAt: now }
    : { status: 'falha', error: result.error, updatedAt: now };
  await db.update(posts).set(change).where(eq(posts.id, post.id));
  const text = result.ok ? `Publicado: ${post.title}` : `Falha ao publicar: ${post.title}`;
  await logActivity(db, post.clientId, now, text, { dia: post.dia, hora: post.hora });
}

/** Publica os posts do cliente cujo horário já chegou. O relógio entra por parâmetro. */
export async function publishDue(db: AppDb, env: Env, client: ClientRow, nowMs: number, channel = channelFor(env)): Promise<PublishOutcome> {
  const now = localParts(nowMs);
  const scheduled = await db.select().from(posts).where(and(eq(posts.clientId, client.id), eq(posts.status, 'agendado')));
  const due = scheduled
    .filter((p) => p.dia < now.dia || (p.dia === now.dia && p.hora <= now.hora))
    .sort((a, b) => `${a.dia} ${a.hora}`.localeCompare(`${b.dia} ${b.hora}`));
  const outcome: PublishOutcome = { publicados: [], falharam: [] };
  if (due.length === 0) return outcome;
  const connection = await loadConnection(db, env, client.id);
  for (const post of due) {
    if (!(await claim(db, post.id, nowMs))) continue;
    const result = await send(env, channel, connection, post, nowMs);
    await record(db, post, result, nowMs);
    (result.ok ? outcome.publicados : outcome.falharam).push(post.id);
  }
  return outcome;
}

/** Um envio que ficou pela metade (execução derrubada) vira falha visível, nunca reenvio automático. */
async function releaseStuck(db: AppDb, nowMs: number): Promise<void> {
  await db
    .update(posts)
    .set({ status: 'falha', error: INTERRUPTED, updatedAt: nowMs })
    .where(and(eq(posts.status, 'enviando'), lt(posts.updatedAt, nowMs - STUCK_MS)));
}

/** Gatilho do cron: percorre os clientes que têm algo agendado e publica o que venceu. */
export async function publishAllDue(db: AppDb, env: Env, nowMs: number): Promise<number> {
  await releaseStuck(db, nowMs);
  const rows = await db.selectDistinct({ clientId: posts.clientId }).from(posts).where(eq(posts.status, 'agendado'));
  if (rows.length === 0) return 0;
  const channel = channelFor(env);
  const owners = await db
    .select()
    .from(clients)
    .where(inArray(clients.id, rows.map((r) => r.clientId)));
  let total = 0;
  for (const client of owners) {
    const out = await publishDue(db, env, client, nowMs, channel);
    total += out.publicados.length + out.falharam.length;
  }
  return total;
}
