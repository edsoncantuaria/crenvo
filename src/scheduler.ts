import { eq, inArray } from 'drizzle-orm';
import type { AppDb } from './db/client';
import { clients, posts } from './db/schema';
import type { ClientRow, Env } from './env';
import { clientNow } from './lib/clock';
import { localParts } from './lib/time';
import { logActivity } from './services/activity';
import { demoChannel, type Channel } from './services/channel';
import { listPostRows } from './services/posts';

export interface PublishOutcome {
  publicados: string[];
  falharam: string[];
}

/** Publica os posts agendados cujo horário já chegou no relógio do cliente. O relógio entra por parâmetro. */
export async function publishDue(db: AppDb, client: ClientRow, nowMs: number, channel: Channel = demoChannel): Promise<PublishOutcome> {
  const now = localParts(nowMs);
  const due = (await listPostRows(db, client.id))
    .filter((p) => p.status === 'grade' && (p.dia < now.dia || (p.dia === now.dia && p.hora <= now.hora)))
    .sort((a, b) => `${a.dia} ${a.hora}`.localeCompare(`${b.dia} ${b.hora}`));
  const outcome: PublishOutcome = { publicados: [], falharam: [] };
  for (const post of due) {
    const result = await channel.publish(post);
    const at = { dia: post.dia, hora: post.hora };
    if (result.ok) {
      await db.update(posts).set({ status: 'no-ar', error: '', updatedAt: nowMs }).where(eq(posts.id, post.id));
      await logActivity(db, client.id, nowMs, `Publicado na demo: ${post.title}`, at);
      outcome.publicados.push(post.id);
    } else {
      await db.update(posts).set({ status: 'falha', error: result.error, updatedAt: nowMs }).where(eq(posts.id, post.id));
      await logActivity(db, client.id, nowMs, `Falha ao publicar: ${post.title}`, at);
      outcome.falharam.push(post.id);
    }
  }
  return outcome;
}

/** Gatilho do cron: percorre os clientes que têm algo na grade e publica o que venceu. */
export async function publishAllDue(db: AppDb, env: Pick<Env, 'NOW_ISO'>, channel: Channel = demoChannel): Promise<number> {
  const rows = await db.selectDistinct({ clientId: posts.clientId }).from(posts).where(eq(posts.status, 'grade'));
  if (rows.length === 0) return 0;
  const owners = await db
    .select()
    .from(clients)
    .where(inArray(clients.id, rows.map((r) => r.clientId)));
  let total = 0;
  for (const client of owners) {
    const out = await publishDue(db, client, clientNow(env, client), channel);
    total += out.publicados.length + out.falharam.length;
  }
  return total;
}

