import type { Env } from '../env';
import { hmacSha256Hex, timingSafeEqual } from '../lib/crypto';
import { HOUR } from '../lib/time';

const sign = (secret: string, postId: string, exp: number): Promise<string> => hmacSha256Hex(secret, `midia.${postId}.${exp}`);

/** Link público, assinado e curto, para a Meta baixar a imagem de um post na hora de publicar. */
export async function mediaUrl(env: Pick<Env, 'APP_URL' | 'CHANNEL_SECRET'>, postId: string, now: number): Promise<string> {
  const exp = now + HOUR;
  return `${env.APP_URL}/midia/${postId}?exp=${exp}&sig=${await sign(env.CHANNEL_SECRET ?? '', postId, exp)}`;
}

export async function validMediaLink(
  env: Pick<Env, 'CHANNEL_SECRET'>,
  link: { postId: string; exp: number; sig: string },
  now: number,
): Promise<boolean> {
  if (!env.CHANNEL_SECRET || !Number.isFinite(link.exp) || link.exp < now) return false;
  return timingSafeEqual(link.sig, await sign(env.CHANNEL_SECRET, link.postId, link.exp));
}
