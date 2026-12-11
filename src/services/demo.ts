import { and, eq } from 'drizzle-orm';
import type { AppDb } from '../db/client';
import { activity, clients, posts, usage } from '../db/schema';
import { RULES } from '../domain/rules';
import type { ClientRow, Env } from '../env';
import { AppError } from '../lib/errors';
import { baseNow, clientNow } from '../lib/clock';
import { addDays, instantOf, localParts, minutesOf } from '../lib/time';
import { publishDue, type PublishOutcome } from '../scheduler';
import { removeClientData } from './clients';
import { DEMO_CLIENTS, type DemoClient } from './demo-data';
import { DEMO_IMAGES } from './demo-images';

async function seedClient(db: AppDb, userId: string, demo: DemoClient, base: number, taken: Set<string>): Promise<void> {
  const today = localParts(base).dia;
  const id = crypto.randomUUID();
  await db.insert(clients).values({
    id,
    userId,
    name: taken.has(demo.nome.toLocaleLowerCase('pt-BR')) ? `${demo.nome} (exemplo)` : demo.nome,
    tagsJson: JSON.stringify(demo.tags),
    demo: true,
    clockOffsetMs: instantOf(today, demo.relogio) - base,
    createdAt: base,
  });
  for (const [i, p] of demo.posts.entries()) {
    const image = p.imagem ? DEMO_IMAGES[p.imagem] : undefined;
    await db.insert(posts).values({
      id: crypto.randomUUID(),
      clientId: id,
      status: p.status,
      dia: p.d === null ? '' : addDays(today, p.d),
      hora: p.hora,
      title: p.titulo,
      body: p.texto,
      tagsJson: JSON.stringify(p.tags),
      channel: p.canal ?? 'ig-feed',
      error: p.erro ?? '',
      imageName: image ? `${p.imagem}.png` : '',
      imageMime: image ? 'image/png' : '',
      imageData: image ?? '',
      createdAt: base + i,
      updatedAt: base + i,
    });
  }
  for (const [i, a] of demo.atividade.entries()) {
    await db.insert(activity).values({ clientId: id, dia: today, hora: a.hora, text: a.texto, at: base - i });
  }
  const before = demo.geracoes - demo.geracoesHoje;
  await db.insert(usage).values([
    { clientId: id, dia: today, count: demo.geracoesHoje },
    { clientId: id, dia: addDays(today, -1), count: before },
  ]);
}

/** Carrega (ou restaura) os três clientes de demonstração da conta. Os clientes reais não são tocados. */
export async function loadDemo(db: AppDb, userId: string, env: Pick<Env, 'NOW_ISO'>): Promise<void> {
  const existing = await db.select().from(clients).where(and(eq(clients.userId, userId), eq(clients.demo, true)));
  for (const c of existing) await removeClientData(db, c.id);
  const base = baseNow(env);
  const real = await db.select().from(clients).where(eq(clients.userId, userId));
  const taken = new Set(real.map((c) => c.name.toLocaleLowerCase('pt-BR')));
  for (const demo of DEMO_CLIENTS) await seedClient(db, userId, demo, base, taken);
}

export interface Advance extends PublishOutcome {
  relogio: string;
}

/** Relógio simulado do cliente de demonstração: anda até `para` (HH:MM de hoje) e publica o que venceu. */
export async function advanceClock(db: AppDb, env: Pick<Env, 'NOW_ISO'>, client: ClientRow, para: string): Promise<Advance> {
  if (!client.demo) throw new AppError('relogio_real', 409);
  const now = clientNow(env, client);
  const { dia, hora } = localParts(now);
  const limit = RULES.horaFim * 60;
  if (!/^\d{2}:\d{2}$/.test(para) || minutesOf(para) <= minutesOf(hora) || minutesOf(para) > limit) {
    throw new AppError('horario_invalido', 422);
  }
  const offset = client.clockOffsetMs + (instantOf(dia, para) - now);
  await db.update(clients).set({ clockOffsetMs: offset }).where(eq(clients.id, client.id));
  const outcome = await publishDue(db, { ...client, clockOffsetMs: offset }, instantOf(dia, para));
  return { ...outcome, relogio: para };
}
