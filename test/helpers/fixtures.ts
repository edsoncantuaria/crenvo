import { register } from '../../src/auth/service';
import type { AppDb } from '../../src/db/client';
import { clients, connections } from '../../src/db/schema';
import type { ClientRow } from '../../src/env';
import { localParts } from '../../src/lib/time';
import type { ClientCtx } from '../../src/services/posts';
import { seal } from '../../src/lib/seal';
import { NOW, type TestDb } from './db';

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

/** Contexto de operação no instante `now` (padrão: 11/12/2026 14:20). */
export const ctxFor = (db: AppDb, client: ClientRow, now = NOW): ClientCtx => ({ db, client, nowMs: now, clock: localParts(now) });

/** Grava a conta conectada direto no banco (token cifrado como em produção). */
export async function connectClient(t: TestDb, client: ClientRow, igUserId = '17840000000001'): Promise<void> {
  await t.db.insert(connections).values({
    clientId: client.id,
    pageId: '100200300',
    pageName: 'Padaria Teste',
    igUserId,
    igUsername: igUserId ? 'padariateste' : '',
    tokenSealed: await seal(t.env.CHANNEL_SECRET ?? '', 'token-de-pagina-de-teste-123456'),
    createdAt: NOW,
  });
}
