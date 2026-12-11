import { eq } from 'drizzle-orm';
import { register } from '../../src/auth/service';
import type { AppDb } from '../../src/db/client';
import { clients } from '../../src/db/schema';
import type { ClientRow } from '../../src/env';
import { localParts } from '../../src/lib/time';
import type { ClientCtx } from '../../src/services/posts';
import { NOW } from './db';

export const input = { negocio: 'Padaria Teste', nome: 'Carla', email: 'carla@exemplo.test', senha: 'senha-segura-1' };

/** Cadastra um usuário e devolve o primeiro cliente (o próprio negócio). */
export async function createUserWithClient(db: AppDb, email = input.email): Promise<{ userId: string; client: ClientRow }> {
  const result = await register(db, { ...input, email }, NOW);
  if (!('token' in result)) throw new Error('cadastro falhou');
  const rows = await db.select().from(clients).orderBy(clients.createdAt);
  const row = rows.at(-1);
  if (!row) throw new Error('sem cliente');
  return { userId: row.userId, client: row };
}

/** Contexto de operação com o relógio do cliente em `now` (padrão: 11/12/2026 14:20). */
export const ctxFor = (db: AppDb, client: ClientRow, now = NOW): ClientCtx => ({
  db,
  client,
  nowMs: now + client.clockOffsetMs,
  clock: localParts(now + client.clockOffsetMs),
});

export async function setOffset(db: AppDb, client: ClientRow, offsetMs: number): Promise<ClientRow> {
  await db.update(clients).set({ clockOffsetMs: offsetMs }).where(eq(clients.id, client.id));
  return { ...client, clockOffsetMs: offsetMs };
}
