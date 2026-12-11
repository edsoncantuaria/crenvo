import type { Env } from '../env';
import { AppError } from '../lib/errors';
import { metaChannel } from './meta-channel';

export interface Account {
  pageId: string;
  pageName: string;
  igUserId: string;
  igUsername: string;
}

export interface OutgoingPost {
  channel: string;
  /** Legenda pronta, com as hashtags. */
  caption: string;
  image: { bytes: Uint8Array<ArrayBuffer>; mime: string; name: string; publicUrl: string } | null;
}

export type PublishResult = { ok: true; url: string } | { ok: false; error: string };

/** Canal de destino. Um provedor novo implementa esta interface e entra em `channelFor`. */
export interface Channel {
  /** Confere o token e devolve o que a conta permite publicar. */
  verify(pageId: string, token: string): Promise<Account>;
  publish(account: Account, token: string, post: OutgoingPost): Promise<PublishResult>;
}

/** Provedor escolhido por `CHANNEL_PROVIDER`. Sem ele (ou sem o segredo), nada é agendado nem publicado. */
export function channelFor(env: Env): Channel {
  const configured = env.CHANNEL_PROVIDER === 'meta' && (env.CHANNEL_SECRET ?? '').length >= 16;
  if (!configured) throw new AppError('canal_nao_configurado', 503);
  return metaChannel(env);
}

export const captionOf = (text: string, tags: string[]): string =>
  tags.length ? `${text}\n\n${tags.map((t) => `#${t}`).join(' ')}` : text;
