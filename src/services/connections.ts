import { eq } from 'drizzle-orm';
import { z } from 'zod';
import type { AppDb } from '../db/client';
import { connections } from '../db/schema';
import type { ClientRow, Env } from '../env';
import { AppError } from '../lib/errors';
import { seal, unseal } from '../lib/seal';
import { logActivity } from './activity';
import { channelFor, type Account } from './channel';
import { MetaError } from './meta-api';

export const connectionInput = z.object({
  pageId: z.string().trim().regex(/^\d{5,30}$/, 'O ID da Página tem só números.'),
  token: z.string().trim().min(20, 'Cole o token de acesso da Página.').max(600),
});

export interface Connection {
  account: Account;
  token: string;
}

const rowOf = (db: AppDb, clientId: string) => db.select().from(connections).where(eq(connections.clientId, clientId)).get();

/** O que a tela pode saber da conta conectada: nunca o token. */
export async function accountOf(db: AppDb, clientId: string): Promise<Account | null> {
  const row = await rowOf(db, clientId);
  return row ? { pageId: row.pageId, pageName: row.pageName, igUserId: row.igUserId, igUsername: row.igUsername } : null;
}

/** Conta e token decifrado, só para publicar. `null` se não há conexão ou o segredo mudou. */
export async function loadConnection(db: AppDb, env: Env, clientId: string): Promise<Connection | null> {
  const row = await rowOf(db, clientId);
  if (!row) return null;
  try {
    const token = await unseal(env.CHANNEL_SECRET ?? '', row.tokenSealed);
    return { account: { pageId: row.pageId, pageName: row.pageName, igUserId: row.igUserId, igUsername: row.igUsername }, token };
  } catch {
    return null;
  }
}

/** Confere o token na Meta antes de guardar (cifrado). */
export async function connect(db: AppDb, env: Env, client: ClientRow, input: z.infer<typeof connectionInput>, now: number): Promise<Account> {
  const channel = channelFor(env);
  const account = await channel.verify(input.pageId, input.token).catch((error: unknown) => {
    if (error instanceof MetaError) throw new AppError('conexao_recusada', 422, { motivo: error.message });
    throw error;
  });
  const tokenSealed = await seal(env.CHANNEL_SECRET ?? '', input.token);
  const values = { ...account, tokenSealed, createdAt: now };
  await db
    .insert(connections)
    .values({ clientId: client.id, ...values })
    .onConflictDoUpdate({ target: connections.clientId, set: values });
  await logActivity(db, client.id, now, `Canal conectado: ${account.pageName}`);
  return account;
}

export async function disconnect(db: AppDb, clientId: string, now: number): Promise<void> {
  await db.delete(connections).where(eq(connections.clientId, clientId));
  await logActivity(db, clientId, now, 'Canal desconectado');
}
