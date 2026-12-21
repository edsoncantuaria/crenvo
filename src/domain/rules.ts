import { hhmmOf, minutesOf } from '../lib/time';

/** Regras de produto num lugar só; a tela recebe estes valores pelo estado e não repete número. */
export const RULES = {
  limite: 500,
  maxTags: 12,
  intervalo: 60,
  horaInicio: 7,
  horaFim: 21,
  tetoDia: 30,
  tituloMax: 80,
  imagemMaxBytes: 600 * 1024,
  diasAFrente: 60,
  /** Estimativa por geração com modelo barato (~400 tokens). Não é fatura. */
  custoPorGeracao: 0.00004,
} as const;

export const CHANNELS = [
  { id: 'ig-feed', label: 'Instagram · feed' },
  { id: 'ig-stories', label: 'Instagram · stories' },
  { id: 'fb', label: 'Facebook' },
] as const;
export const CHANNEL_IDS = ['ig-feed', 'ig-stories', 'fb'] as const;
export type ChannelId = (typeof CHANNEL_IDS)[number];

export const STATUSES = ['rascunho', 'agendado', 'enviando', 'publicado', 'falha'] as const;
export type Status = (typeof STATUSES)[number];

export interface Slot {
  id: string;
  dia: string;
  hora: string;
  status: Status;
}

const TITLE_IDEAL = 48;
const WEAK_END = /\s+(?:de|da|do|das|dos|com|e|para|a|o|as|os|no|na|em|até|às|por|só)$/i;

/** Título curto e completo: a primeira frase; se passar do ideal, só as cláusulas que cabem. Nunca termina em reticências. */
export function titleOf(text: string): string {
  const clean = text.trim().replace(/\s+/g, ' ');
  const sentence = (clean.split(/(?<=[.!?])\s/)[0] ?? clean).replace(/[.!?]+$/, '');
  if (sentence.length <= TITLE_IDEAL) return sentence;
  let title = '';
  for (const part of sentence.split(/,\s*/)) {
    const joined = title ? `${title}, ${part}` : part;
    if (joined.length > TITLE_IDEAL) break;
    title = joined;
  }
  if (!title) title = sentence.slice(0, TITLE_IDEAL + 1).replace(/\s+\S*$/, '');
  while (WEAK_END.test(title)) title = title.replace(WEAK_END, '');
  return title;
}

export const normalizeTag = (tag: string): string =>
  tag.trim().replace(/^#+/, '').replace(/[^\p{L}\p{N}_]/gu, '').toLowerCase();

/** Hashtags normalizadas, sem repetição, no máximo `maxTags`. */
export function cleanTags(tags: string[]): string[] {
  return [...new Set(tags.map(normalizeTag).filter(Boolean))].slice(0, RULES.maxTags);
}

/** Horários da grade: de 30 em 30 minutos, da abertura até meia hora antes do fim. */
export const SLOT_TIMES: string[] = Array.from(
  { length: ((RULES.horaFim - RULES.horaInicio) * 60) / 30 },
  (_, i) => hhmmOf(RULES.horaInicio * 60 + i * 30),
);

/** Post agendado (ou publicado / falho) a menos de `intervalo` minutos do horário pedido, no mesmo dia. */
export function conflict(posts: Slot[], dia: string, hora: string, ignoreId?: string): Slot | null {
  const target = minutesOf(hora);
  return (
    posts.find(
      (p) =>
        p.id !== ignoreId &&
        p.dia === dia &&
        p.hora !== '' &&
        p.status !== 'rascunho' &&
        Math.abs(minutesOf(p.hora) - target) < RULES.intervalo,
    ) ?? null
  );
}

/** Próximo horário livre em `dia` depois de `afterMinutes`; vazio se o dia acabou. */
export function nextFree(posts: Slot[], dia: string, afterMinutes: number, ignoreId?: string): string {
  return SLOT_TIMES.find((h) => minutesOf(h) > afterMinutes && !conflict(posts, dia, h, ignoreId)) ?? '';
}

export type ScheduleError = 'horario_invalido' | 'dia_invalido' | 'horario_passado' | 'conflito_de_horario';

/** Valida dia e hora de um agendamento contra o relógio do cliente e a grade atual. */
export function checkSchedule(
  input: { dia: string; hora: string; ignoreId?: string },
  now: { dia: string; hora: string },
  posts: Slot[],
  maxDia: string,
): { error: ScheduleError; conflictHora?: string } | null {
  if (!SLOT_TIMES.includes(input.hora)) return { error: 'horario_invalido' };
  if (input.dia < now.dia || input.dia > maxDia) return { error: 'dia_invalido' };
  if (input.dia === now.dia && minutesOf(input.hora) <= minutesOf(now.hora)) return { error: 'horario_passado' };
  const other = conflict(posts, input.dia, input.hora, input.ignoreId);
  return other ? { error: 'conflito_de_horario', conflictHora: other.hora } : null;
}

const STATUS_LABELS: Record<Status, string> = {
  rascunho: 'Rascunho',
  agendado: 'Agendado',
  enviando: 'Enviando',
  publicado: 'Publicado',
  falha: 'Falhou',
};
export const statusLabel = (s: Status): string => STATUS_LABELS[s];
export const channelLabel = (id: string): string => CHANNELS.find((c) => c.id === id)?.label ?? CHANNELS[0].label;

/** Prazo do brief ("até as 18h", "até às 18h30") em minutos desde 00:00; 0 quando não há. */
export function deadlineOf(brief: string): number {
  const m = /até (?:as|às) (\d{1,2})h(?:(\d{2}))?/i.exec(brief);
  return m ? Number(m[1]) * 60 + Number(m[2] ?? 0) : 0;
}

export type ChannelProblem = 'canal_nao_conectado' | 'instagram_nao_vinculado' | 'imagem_obrigatoria' | 'imagem_nao_jpeg';

/** O que impede um post de entrar na agenda, dado a conta conectada e a imagem. */
export function channelProblem(channel: string, account: { igUserId: string } | null, imageMime: string): ChannelProblem | null {
  if (!account) return 'canal_nao_conectado';
  if (channel === 'fb') return null;
  if (!account.igUserId) return 'instagram_nao_vinculado';
  if (!imageMime) return 'imagem_obrigatoria';
  return imageMime === 'image/jpeg' ? null : 'imagem_nao_jpeg';
}
