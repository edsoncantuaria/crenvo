import { normalizeTag } from '../domain/rules';

export type Tone = 'caloroso' | 'direto' | 'divertido';
export type RewriteMode = Tone | 'curto' | 'regerar';

const TONES: Record<Tone, { opens: string; closes: string }> = {
  caloroso: { opens: '', closes: 'A gente espera você por aqui.' },
  direto: { opens: '', closes: 'Só enquanto durar.' },
  divertido: { opens: 'Alerta de coisa boa! ', closes: 'Corre que vale a pena.' },
};
const ORDER = Object.keys(TONES) as Tone[];
const STOP = new Set(['promoção', 'hoje', 'até', 'para', 'com', 'uma', 'pelo', 'pela', 'mais', 'desde', 'quando', 'sobre', 'balcão']);

const mainSentence = (text: string): string =>
  (text.replace(/^Alerta de coisa boa!\s*/, '').split(/(?<=[.!?])\s+/)[0] ?? text).replace(/[.!?]+$/, '');

/** Gerador determinístico para testes e demonstração local sem chave: modelos de frase, sem modelo de linguagem. */
export function stubGenerate(brief: string, tone: Tone, baseTags: string[]): { texto: string; tags: string[] } {
  const base = brief.trim().replace(/[.!?\s]+$/, '');
  const sentence = (base.charAt(0).toUpperCase() + base.slice(1)).replace(/R\$ /g, 'R$ ');
  const t = TONES[tone];
  const words = base.split(/\s+/).map(normalizeTag).filter((w) => w.length >= 5 && !STOP.has(w));
  return { texto: `${t.opens}${sentence}. ${t.closes}`, tags: [...new Set([...words.slice(0, 3), ...baseTags])] };
}

/** "curto" fica com a primeira frase; "regerar" passa para o tom seguinte. */
export function stubRewrite(text: string, mode: RewriteMode): string {
  const base = mainSentence(text);
  if (mode === 'curto') return `${base}.`;
  const current = ORDER.find((t) => text.trim().endsWith(TONES[t].closes));
  const tone = mode === 'regerar' ? (ORDER[(ORDER.indexOf(current ?? 'divertido') + 1) % ORDER.length] ?? 'caloroso') : mode;
  return `${TONES[tone].opens}${base}. ${TONES[tone].closes}`;
}

/** Prazo do brief ("até as 18h", "até às 18h30") em minutos desde 00:00; 0 quando não há. */
export function deadlineOf(brief: string): number {
  const m = /até (?:as|às) (\d{1,2})h(?:(\d{2}))?/i.exec(brief);
  return m ? Number(m[1]) * 60 + Number(m[2] ?? 0) : 0;
}

