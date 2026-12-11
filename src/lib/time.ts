export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;
/** America/Sao_Paulo: UTC-3 fixo (sem horário de verão desde 2019). */
const OFFSET_MS = -3 * HOUR;

export const minutesOf = (hhmm: string): number => {
  const [h, m] = hhmm.split(':').map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
};

export const hhmmOf = (minutes: number): string =>
  `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

/** Dia e hora locais de um instante, como `{ dia: '2026-12-11', hora: '14:20' }`. */
export function localParts(at: number): { dia: string; hora: string } {
  const iso = new Date(at + OFFSET_MS).toISOString();
  return { dia: iso.slice(0, 10), hora: iso.slice(11, 16) };
}

/** Instante UTC do relógio local `dia` + `hora`. */
export const instantOf = (dia: string, hora: string): number => Date.parse(`${dia}T${hora}:00Z`) - OFFSET_MS;

export function addDays(dia: string, n: number): string {
  const t = new Date(`${dia}T00:00:00Z`);
  t.setUTCDate(t.getUTCDate() + n);
  return t.toISOString().slice(0, 10);
}

export const isDay = (value: string): boolean => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`));
