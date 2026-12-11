import { desc, eq } from 'drizzle-orm';
import type { AppDb } from '../db/client';
import { activity } from '../db/schema';
import { localParts } from '../lib/time';

/** Trilha de auditoria do cliente: o que aconteceu e quando (relógio do cliente). */
export async function logActivity(db: AppDb, clientId: string, nowMs: number, text: string, at?: { dia: string; hora: string }) {
  const when = at ?? localParts(nowMs);
  await db.insert(activity).values({ clientId, dia: when.dia, hora: when.hora, text, at: nowMs });
}

export async function listActivity(db: AppDb, clientId: string, limit = 100) {
  const rows = await db.select().from(activity).where(eq(activity.clientId, clientId)).orderBy(desc(activity.id)).limit(limit);
  return rows.map((r) => ({ dia: r.dia, hora: r.hora, texto: r.text }));
}
