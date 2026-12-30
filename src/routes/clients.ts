import { Hono } from 'hono';
import { getCookie } from 'hono/cookie';
import { createMiddleware } from 'hono/factory';
import { getDb } from '../db/client';
import { LANGUAGES } from '../domain/rules';
import type { AppBindings } from '../env';
import { baseNow, usageDay } from '../lib/clock';
import { AppError } from '../lib/errors';
import { listActivity } from '../services/activity';
import { accountOf } from '../services/connections';
import { clientAvatar, createClient, clientInput, deleteClient, findClient, listClients, updateClient } from '../services/clients';
import { postsToCsv, postsToJson } from '../services/export';
import { imageBytes } from '../services/images';
import { listPosts } from '../services/posts';
import { buildState, clientDto } from '../services/state';
import { usageSummary } from '../services/usage';
import { channelRoutes } from './channel';
import { generateRoutes } from './generate';
import { ctxOf, readBody } from './http';
import { postRoutes } from './posts';

export const clientRoutes = new Hono<AppBindings>();

clientRoutes.get('/', async (c) => {
  const rows = await listClients(getDb(c.env.DB), c.get('user').userId);
  return c.json({ clientes: rows.map(clientDto), usuario: { nome: c.get('user').name, email: c.get('user').email } });
});

clientRoutes.post('/', async (c) => {
  const body = await readBody(c, clientInput);
  if ('response' in body) return body.response;
  const row = await createClient(getDb(c.env.DB), c.get('user').userId, body.data, baseNow(c.env));
  return c.json({ cliente: clientDto(row) }, 201);
});

/** Todo caminho com `:cid` só passa se o cliente for do usuário logado (autorização por dono). */
const ownClient = createMiddleware<AppBindings>(async (c, next) => {
  const client = await findClient(getDb(c.env.DB), c.get('user').userId, c.req.param('cid') ?? '');
  if (!client) throw new AppError('cliente_nao_encontrado', 404);
  c.set('client', client);
  return next();
});
clientRoutes.use('/:cid/*', ownClient);
clientRoutes.use('/:cid', ownClient);

clientRoutes.get('/:cid/estado', async (c) => c.json(await buildState(getDb(c.env.DB), c.env, c.get('client'))));

clientRoutes.patch('/:cid', async (c) => {
  const body = await readBody(c, clientInput);
  if ('response' in body) return body.response;
  const updated = await updateClient(getDb(c.env.DB), c.get('client'), body.data, baseNow(c.env));
  return c.json({ ok: true, cliente: clientDto(updated) });
});

clientRoutes.get('/:cid/avatar', async (c) => {
  const avatar = await clientAvatar(getDb(c.env.DB), c.get('client').id);
  if (!avatar) return c.json({ erro: 'imagem_nao_encontrada' }, 404);
  return new Response(imageBytes(avatar.data), {
    headers: { 'content-type': avatar.mime, 'cache-control': 'private, max-age=86400', 'x-content-type-options': 'nosniff' },
  });
});

clientRoutes.delete('/:cid', async (c) => {
  await deleteClient(getDb(c.env.DB), c.get('user').userId, c.get('client'));
  return c.json({ ok: true });
});

/** Custo, uso e atividade da conta do cliente. */
clientRoutes.get('/:cid/conta', async (c) => {
  const ctx = ctxOf(c);
  const uso = await usageSummary(ctx.db, ctx.client.id, usageDay(c.env));
  return c.json({
    email: c.get('user').email,
    negocio: ctx.client.name,
    avatar: clientDto(ctx.client).avatar,
    uso: { geracoes: uso.total, geracoesHoje: uso.hoje },
    atividade: await listActivity(ctx.db, ctx.client.id),
    canal: await accountOf(ctx.db, ctx.client.id),
  });
});

clientRoutes.get('/:cid/exportar.csv', async (c) => {
  const language = LANGUAGES.find((l) => l === getCookie(c, 'crenvo_lang'));
  const body = postsToCsv(await listPosts(getDb(c.env.DB), c.get('client').id), language);
  return c.body(body, 200, { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': 'attachment; filename="crenvo-agenda.csv"' });
});

clientRoutes.get('/:cid/exportar.json', async (c) => {
  const body = postsToJson(c.get('client').name, await listPosts(getDb(c.env.DB), c.get('client').id));
  return c.body(body, 200, { 'content-type': 'application/json', 'content-disposition': 'attachment; filename="crenvo-agenda.json"' });
});

clientRoutes.route('/:cid/canal', channelRoutes);
clientRoutes.route('/:cid/posts', postRoutes);
clientRoutes.route('/:cid', generateRoutes);
