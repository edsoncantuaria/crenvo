import type { ClientRow, Env } from '../env';
import { localParts } from './time';

/** Relógio real do servidor; `NOW_ISO` fixa o instante nos testes. */
export const baseNow = (env: Pick<Env, 'NOW_ISO'>): number => (env.NOW_ISO ? Date.parse(env.NOW_ISO) : Date.now());

/** Instante do cliente: real, mais o deslocamento do relógio simulado (clientes de demonstração). */
export const clientNow = (env: Pick<Env, 'NOW_ISO'>, client: Pick<ClientRow, 'clockOffsetMs'>): number =>
  baseNow(env) + client.clockOffsetMs;

export const clientClock = (env: Pick<Env, 'NOW_ISO'>, client: Pick<ClientRow, 'clockOffsetMs'>) =>
  localParts(clientNow(env, client));

/** Dia (local) em que o teto diário de gerações é contado: relógio real, sem o deslocamento da demonstração. */
export const usageDay = (env: Pick<Env, 'NOW_ISO'>): string => localParts(baseNow(env)).dia;
