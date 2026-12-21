import type { AppDb } from '../db/client';
import { CHANNELS, RULES, SLOT_TIMES } from '../domain/rules';
import type { ClientRow, Env } from '../env';
import { baseNow, usageDay } from '../lib/clock';
import { addDays, localParts } from '../lib/time';
import { accountOf } from './connections';
import { toPostDto } from './post-dto';
import { listPostRows } from './posts';
import { usageSummary } from './usage';

export const clientDto = (c: ClientRow) => ({
  id: c.id,
  nome: c.name,
  tags: JSON.parse(c.tagsJson) as string[],
  avatar: c.avatarName
    ? { nome: c.avatarName, url: `/api/clientes/${c.id}/avatar?v=${encodeURIComponent(c.avatarName)}-${c.avatarData.length}` }
    : null,
});

/** Tudo que a tela precisa de uma vez: relógio, regras, conta conectada, posts e uso. Quem publica é o cron. */
export async function buildState(db: AppDb, env: Env, client: ClientRow) {
  const clock = localParts(baseNow(env));
  const uso = await usageSummary(db, client.id, usageDay(env));
  return {
    cliente: clientDto(client),
    hoje: clock.dia,
    relogio: clock.hora,
    janela: { de: addDays(clock.dia, -31), ate: addDays(clock.dia, RULES.diasAFrente) },
    regras: { ...RULES, horarios: SLOT_TIMES, canais: CHANNELS },
    canal: await accountOf(db, client.id),
    uso: { geracoes: uso.total, geracoesHoje: uso.hoje },
    posts: (await listPostRows(db, client.id)).map(toPostDto),
  };
}
