import type { PostListRow } from './post-dto';

export type PublishResult = { ok: true } | { ok: false; error: string };

/** Canal de destino. Na v1 só existe o mural do próprio Dial; conectores reais entram aqui. */
export interface Channel {
  publish(post: PostListRow): Promise<PublishResult>;
}

/** O mural é o próprio banco: publicar é mudar o status, então nunca falha. */
export const demoChannel: Channel = { publish: async () => ({ ok: true }) };
