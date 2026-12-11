import { eq } from 'drizzle-orm';
import type { AppDb } from '../db/client';
import { clients } from '../db/schema';
import { CHANNELS, RULES, SLOT_TIMES } from '../domain/rules';
import type { ClientRow, Env } from '../env';
import { clientClock, clientNow, usageDay } from '../lib/clock';
import { addDays } from '../lib/time';
import { publishDue } from '../scheduler';
import { toPostDto } from './post-dto';
import { listPostRows } from './posts';
import { usageSummary } from './usage';

export const clientDto = (c: ClientRow) => ({ id: c.id, nome: c.name, demo: c.demo, tags: JSON.parse(c.tagsJson) as string[] });

/** Tudo que a tela precisa de uma vez: relógio, regras, posts e uso. Publica antes o que já venceu. */
export async function buildState(db: AppDb, env: Env, client: ClientRow) {
  const nowMs = clientNow(env, client);
  await publishDue(db, client, nowMs);
  const fresh = (await db.select().from(clients).where(eq(clients.id, client.id)).get()) ?? client;
  const clock = clientClock(env, fresh);
  const uso = await usageSummary(db, client.id, usageDay(env));
  return {
    cliente: clientDto(fresh),
    hoje: clock.dia,
    relogio: clock.hora,
    janela: { de: addDays(clock.dia, -31), ate: addDays(clock.dia, RULES.diasAFrente) },
    regras: { ...RULES, horarios: SLOT_TIMES, canais: CHANNELS },
    uso: { geracoes: uso.total, geracoesHoje: uso.hoje },
    posts: (await listPostRows(db, client.id)).map(toPostDto),
  };
}
