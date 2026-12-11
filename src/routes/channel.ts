import { Hono } from 'hono';
import { getDb } from '../db/client';
import type { AppBindings } from '../env';
import { baseNow } from '../lib/clock';
import { AppError } from '../lib/errors';
import { hit } from '../lib/rate-limit';
import { HOUR } from '../lib/time';
import { connect, connectionInput, disconnect } from '../services/connections';
import { readBody } from './http';

/** Montado em /api/clientes/:cid/canal; o cliente da URL já foi validado contra o dono. */
export const channelRoutes = new Hono<AppBindings>();

channelRoutes.put('/', async (c) => {
  const body = await readBody(c, connectionInput);
  if ('response' in body) return body.response;
  const db = getDb(c.env.DB);
  const now = baseNow(c.env);
  if (!(await hit(db, `canal:${c.get('user').userId}`, 20, HOUR, now))) throw new AppError('muitas_tentativas', 429);
  return c.json({ canal: await connect(db, c.env, c.get('client'), body.data, now) });
});

channelRoutes.delete('/', async (c) => {
  await disconnect(getDb(c.env.DB), c.get('client').id, baseNow(c.env));
  return c.json({ ok: true });
});
