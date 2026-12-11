import type { Env } from '../env';
import { localParts } from './time';

/** Relógio do servidor; `NOW_ISO` fixa o instante nos testes. */
export const baseNow = (env: Pick<Env, 'NOW_ISO'>): number => (env.NOW_ISO ? Date.parse(env.NOW_ISO) : Date.now());

/** Dia local em que o teto diário de gerações é contado. */
export const usageDay = (env: Pick<Env, 'NOW_ISO'>): string => localParts(baseNow(env)).dia;
