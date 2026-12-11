import { Hono } from 'hono';
import { deleteCookie } from 'hono/cookie';
import { SESSION_COOKIE } from '../auth/middleware';
import { getDb } from '../db/client';
import type { AppBindings } from '../env';
import { deleteAccount } from '../services/account';
import { loadDemo } from '../services/demo';

export const accountRoutes = new Hono<AppBindings>();

/** Carrega (ou restaura) os três clientes de demonstração, rotulados como tal. */
accountRoutes.post('/demo', async (c) => {
  await loadDemo(getDb(c.env.DB), c.get('user').userId, c.env);
  return c.json({ ok: true }, 201);
});

accountRoutes.delete('/', async (c) => {
  await deleteAccount(getDb(c.env.DB), c.get('user').userId);
  deleteCookie(c, SESSION_COOKIE, { path: '/' });
  return c.json({ ok: true });
});
