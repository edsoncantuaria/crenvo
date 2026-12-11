import { getCookie } from 'hono/cookie';
import { Hono } from 'hono';
import { requireSession, sameOriginOnly, securityHeaders, SESSION_COOKIE } from './auth/middleware';
import { sessionUser } from './auth/service';
import { getDb } from './db/client';
import type { AppBindings, Env } from './env';
import { baseNow } from './lib/clock';
import { AppError } from './lib/errors';
import { publishAllDue } from './scheduler';
import { accountRoutes } from './routes/account';
import { authRoutes } from './routes/auth';
import { clientRoutes } from './routes/clients';
import { mediaRoutes } from './routes/media';

export const app = new Hono<AppBindings>();

app.use('*', securityHeaders);
app.get('/api/saude', (c) => c.json({ ok: true }));
app.route('/midia', mediaRoutes);
app.use('/api/*', sameOriginOnly);
app.route('/api/auth', authRoutes);

// Tudo abaixo exige sessão; cada cliente é conferido contra o dono em `clientRoutes`.
app.use('/api/*', requireSession);
app.route('/api/clientes', clientRoutes);
app.route('/api/conta', accountRoutes);
app.notFound((c) => c.json({ erro: 'nao_encontrada' }, 404));

app.onError((error, c) => {
  if (error instanceof AppError) return c.json({ erro: error.code, ...error.extra }, error.status as 400);
  console.error('erro não tratado', error);
  return c.json({ erro: 'erro_interno' }, 500);
});

// Telas do app: sem sessão vão para o login antes de qualquer HTML ser servido.
app.get('/*', async (c) => {
  const token = getCookie(c, SESSION_COOKIE);
  const user = token ? await sessionUser(getDb(c.env.DB), token, baseNow(c.env)) : null;
  if (!user) {
    const url = new URL(c.req.url);
    return c.redirect(`/login.html?proximo=${encodeURIComponent(url.pathname + url.search)}`, 302);
  }
  return c.env.ASSETS.fetch(c.req.raw);
});

export default {
  fetch: app.fetch,
  /** Cron de 1 minuto: publica os posts agendados que já chegaram na hora. */
  async scheduled(controller: ScheduledController, env: Env, ctx: ExecutionContext): Promise<void> {
    ctx.waitUntil(publishAllDue(getDb(env.DB), env, controller.scheduledTime));
  },
};
