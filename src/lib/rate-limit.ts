import { eq } from 'drizzle-orm';
import type { AppDb } from '../db/client';
import { rateLimits } from '../db/schema';

/** Conta uma ocorrência na janela fixa da chave (abre outra janela quando a anterior terminou). */
export async function bump(db: AppDb, key: string, windowMs: number, now: number): Promise<void> {
  const row = await db.select().from(rateLimits).where(eq(rateLimits.key, key)).get();
  if (!row || now - row.windowStart >= windowMs) {
    await db
      .insert(rateLimits)
      .values({ key, count: 1, windowStart: now })
      .onConflictDoUpdate({ target: rateLimits.key, set: { count: 1, windowStart: now } });
    return;
  }
  await db.update(rateLimits).set({ count: row.count + 1 }).where(eq(rateLimits.key, key));
}

/** Conta e devolve `true` enquanto está dentro do limite; passou dele, `false` e não conta. */
export async function hit(db: AppDb, key: string, max: number, windowMs: number, now: number): Promise<boolean> {
  if (await isLimited(db, key, max, windowMs, now)) return false;
  await bump(db, key, windowMs, now);
  return true;
}

/** Só consulta, sem contar: o login conta apenas as falhas. */
export async function isLimited(db: AppDb, key: string, max: number, windowMs: number, now: number): Promise<boolean> {
  const row = await db.select().from(rateLimits).where(eq(rateLimits.key, key)).get();
  return !!row && now - row.windowStart < windowMs && row.count >= max;
}

export async function clear(db: AppDb, key: string): Promise<void> {
  await db.delete(rateLimits).where(eq(rateLimits.key, key));
}
