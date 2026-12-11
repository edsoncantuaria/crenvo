import { eq, sql } from 'drizzle-orm';
import type { AppDb } from '../db/client';
import { usage } from '../db/schema';
import { RULES } from '../domain/rules';
import { AppError } from '../lib/errors';

/** Reserva uma geração no teto diário (atômico). Sem vaga: 429. */
export async function reserveGeneration(db: AppDb, clientId: string, dia: string): Promise<void> {
  const rows = await db
    .insert(usage)
    .values({ clientId, dia, count: 1 })
    .onConflictDoUpdate({
      target: [usage.clientId, usage.dia],
      set: { count: sql`${usage.count} + 1` },
      setWhere: sql`${usage.count} < ${RULES.tetoDia}`,
    })
    .returning({ count: usage.count });
  if (rows.length === 0) throw new AppError('teto_diario', 429, { teto: RULES.tetoDia });
}

/** Devolve a geração quando o modelo falhou: nada é cobrado nem conta no teto. */
export async function refundGeneration(db: AppDb, clientId: string, dia: string): Promise<void> {
  await db
    .update(usage)
    .set({ count: sql`max(${usage.count} - 1, 0)` })
    .where(sql`${usage.clientId} = ${clientId} AND ${usage.dia} = ${dia}`);
}

export async function usageSummary(db: AppDb, clientId: string, dia: string): Promise<{ total: number; hoje: number }> {
  const rows = await db.select().from(usage).where(eq(usage.clientId, clientId));
  return { total: rows.reduce((s, r) => s + r.count, 0), hoje: rows.find((r) => r.dia === dia)?.count ?? 0 };
}
