import { Hono } from 'hono';
import { createPostInput, updatePostInput } from '../domain/post-input';
import type { AppBindings } from '../env';
import { AppError } from '../lib/errors';
import { createPost, duplicatePost, postImage, removePost, retryPost, updatePost } from '../services/posts';
import { imageBytes } from '../services/images';
import { ctxOf, readBody } from './http';

/** Montado em /api/clientes/:cid/posts; o cliente da URL já foi validado contra o dono. */
export const postRoutes = new Hono<AppBindings>();

const idOf = (param: string | undefined): string => {
  if (!param) throw new AppError('post_nao_encontrado', 404);
  return param;
};

postRoutes.post('/', async (c) => {
  const body = await readBody(c, createPostInput);
  if ('response' in body) return body.response;
  return c.json({ post: await createPost(ctxOf(c), body.data) }, 201);
});

postRoutes.put('/:id', async (c) => {
  const body = await readBody(c, updatePostInput);
  if ('response' in body) return body.response;
  return c.json({ post: await updatePost(ctxOf(c), idOf(c.req.param('id')), body.data) });
});

postRoutes.post('/:id/tentar-de-novo', async (c) => c.json({ post: await retryPost(ctxOf(c), idOf(c.req.param('id'))) }));

postRoutes.post('/:id/duplicar', async (c) => c.json({ post: await duplicatePost(ctxOf(c), idOf(c.req.param('id'))) }, 201));

postRoutes.delete('/:id', async (c) => {
  await removePost(ctxOf(c), idOf(c.req.param('id')));
  return c.json({ ok: true });
});

/** Imagem do post, só para o dono (a rota fica atrás da sessão e do cliente da URL). */
postRoutes.get('/:id/imagem', async (c) => {
  const image = await postImage(ctxOf(c), idOf(c.req.param('id')));
  if (!image) return c.json({ erro: 'imagem_nao_encontrada' }, 404);
  return new Response(imageBytes(image.data), {
    headers: { 'content-type': image.mime, 'cache-control': 'private, max-age=86400', 'x-content-type-options': 'nosniff' },
  });
});
