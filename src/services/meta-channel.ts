import type { Env } from '../env';
import type { Account, Channel, OutgoingPost, PublishResult } from './channel';
import { graph, MetaError } from './meta-api';

const POLLS = 10;
const POLL_MS = 3000;

interface PageInfo {
  name?: string;
  instagram_business_account?: { id: string; username?: string };
}

const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

async function publishPage(env: Env, account: Account, token: string, post: OutgoingPost): Promise<string> {
  const { image } = post;
  const sent = image
    ? await graph<{ id: string; post_id?: string }>(env, `${account.pageId}/photos`, {
        token,
        method: 'POST',
        params: { caption: post.caption },
        file: { field: 'source', blob: new Blob([image.bytes], { type: image.mime }), name: image.name },
      })
    : await graph<{ id: string; post_id?: string }>(env, `${account.pageId}/feed`, { token, method: 'POST', params: { message: post.caption } });
  return `https://www.facebook.com/${sent.post_id ?? sent.id}`;
}

/** O Instagram baixa a imagem do link público; só publica depois que o contêiner fica pronto. */
async function waitContainer(env: Env, id: string, token: string): Promise<void> {
  for (let i = 0; i < POLLS; i += 1) {
    const { status_code: status } = await graph<{ status_code?: string }>(env, id, { token, params: { fields: 'status_code' } });
    if (status === 'FINISHED') return;
    if (status === 'ERROR' || status === 'EXPIRED') throw new MetaError('O Instagram não aceitou a imagem. Troque a foto e tente de novo.');
    await wait(POLL_MS);
  }
  throw new MetaError('O Instagram demorou demais para processar a imagem. Tente de novo.');
}

async function publishInstagram(env: Env, account: Account, token: string, post: OutgoingPost): Promise<string> {
  if (!account.igUserId || !post.image) throw new MetaError('O Instagram precisa de uma conta profissional ligada à Página e de uma imagem.');
  const kind: Record<string, string> = post.channel === 'ig-stories' ? { media_type: 'STORIES' } : { caption: post.caption };
  const params = { image_url: post.image.publicUrl, ...kind };
  const container = await graph<{ id: string }>(env, `${account.igUserId}/media`, { token, method: 'POST', params });
  await waitContainer(env, container.id, token);
  const media = await graph<{ id: string }>(env, `${account.igUserId}/media_publish`, { token, method: 'POST', params: { creation_id: container.id } });
  // O post já foi publicado: se o link não vier, não é falha de publicação.
  const link = await graph<{ permalink?: string }>(env, media.id, { token, params: { fields: 'permalink' } }).catch(() => ({ permalink: '' }));
  return link.permalink ?? '';
}

/** Instagram (feed e stories) e Página do Facebook pela Graph API da Meta. */
export function metaChannel(env: Env): Channel {
  return {
    async verify(pageId, token) {
      const page = await graph<PageInfo>(env, pageId, { token, params: { fields: 'name,instagram_business_account{id,username}' } });
      const ig = page.instagram_business_account;
      return { pageId, pageName: page.name ?? pageId, igUserId: ig?.id ?? '', igUsername: ig?.username ?? '' };
    },
    async publish(account, token, post): Promise<PublishResult> {
      try {
        const send = post.channel === 'fb' ? publishPage : publishInstagram;
        return { ok: true, url: await send(env, account, token, post) };
      } catch (error) {
        if (error instanceof MetaError) return { ok: false, error: error.message };
        throw error;
      }
    },
  };
}
