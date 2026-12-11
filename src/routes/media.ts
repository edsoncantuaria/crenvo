import { eq } from 'drizzle-orm';
import { Hono } from 'hono';
import { getDb } from '../db/client';
import { posts } from '../db/schema';
import type { AppBindings } from '../env';
import { baseNow } from '../lib/clock';
import { imageBytes } from '../services/images';
import { validMediaLink } from '../services/media-link';

/** Única rota de imagem sem sessão: só com assinatura válida, usada pela Meta ao publicar. */
export const mediaRoutes = new Hono<AppBindings>();

mediaRoutes.get('/:id', async (c) => {
  const link = { postId: c.req.param('id'), exp: Number(c.req.query('exp')), sig: c.req.query('sig') ?? '' };
  if (!(await validMediaLink(c.env, link, baseNow(c.env)))) return c.json({ erro: 'link_invalido' }, 403);
  const row = await getDb(c.env.DB).select({ mime: posts.imageMime, data: posts.imageData }).from(posts).where(eq(posts.id, link.postId)).get();
  if (!row?.data) return c.json({ erro: 'imagem_nao_encontrada' }, 404);
  return new Response(imageBytes(row.data), { headers: { 'content-type': row.mime, 'x-content-type-options': 'nosniff' } });
});
