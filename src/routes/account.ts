import { Hono } from 'hono';
import { deleteCookie } from 'hono/cookie';
import { SESSION_COOKIE } from '../auth/middleware';
import { getDb } from '../db/client';
import type { AppBindings } from '../env';
import { deleteAccount } from '../services/account';

export const accountRoutes = new Hono<AppBindings>();

accountRoutes.delete('/', async (c) => {
  await deleteAccount(getDb(c.env.DB), c.get('user').userId);
  deleteCookie(c, SESSION_COOKIE, { path: '/' });
  return c.json({ ok: true });
});
