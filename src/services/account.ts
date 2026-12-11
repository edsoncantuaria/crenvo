import { eq } from 'drizzle-orm';
import type { AppDb } from '../db/client';
import { sessions, users } from '../db/schema';
import { listClients, removeClientData } from './clients';

/** Apaga tudo da conta: clientes (escaleta, atividade, uso), sessões e o usuário. */
export async function deleteAccount(db: AppDb, userId: string): Promise<void> {
  for (const client of await listClients(db, userId)) await removeClientData(db, client.id);
  await db.delete(sessions).where(eq(sessions.userId, userId));
  await db.delete(users).where(eq(users.id, userId));
}
