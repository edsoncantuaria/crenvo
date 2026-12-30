import { Hono } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import { SESSION_COOKIE } from '../auth/middleware';
import {
  SESSION_TTL, forgotInput, login, loginInput, logout, register, registerInput, requestReset, resetInput, resetPassword, sessionUser,
} from '../auth/service';
import { getDb } from '../db/client';
import type { AppBindings } from '../env';
import { baseNow } from '../lib/clock';
import { hit } from '../lib/rate-limit';
import { HOUR } from '../lib/time';
import { sendMail } from '../services/mail';
import { openSocket } from '../services/mail-socket';
import { clientIp, readBody } from './http';

export const authRoutes = new Hono<AppBindings>();

function startCookie(c: Parameters<typeof setCookie>[0], token: string): void {
  setCookie(c, SESSION_COOKIE, token, {
    httpOnly: true,
    secure: new URL(c.req.url).protocol === 'https:',
    sameSite: 'Lax',
    path: '/',
    maxAge: SESSION_TTL / 1000,
  });
}

authRoutes.post('/registrar', async (c) => {
  const body = await readBody(c, registerInput);
  if ('response' in body) return body.response;
  const db = getDb(c.env.DB);
  const now = baseNow(c.env);
  if (!(await hit(db, `registrar:${clientIp(c)}`, Number(c.env.REGISTER_LIMIT_PER_HOUR) || 10, HOUR, now))) return c.json({ erro: 'muitas_tentativas' }, 429);
  const result = await register(db, body.data, now);
  if ('error' in result) return c.json({ erro: result.error }, 409);
  startCookie(c, result.token);
  return c.json({ ok: true }, 201);
});

authRoutes.post('/entrar', async (c) => {
  const body = await readBody(c, loginInput);
  if ('response' in body) return body.response;
  const result = await login(getDb(c.env.DB), body.data, clientIp(c), baseNow(c.env));
  if ('error' in result) return c.json({ erro: result.error }, result.error === 'muitas_tentativas' ? 429 : 401);
  startCookie(c, result.token);
  return c.json({ ok: true });
});

authRoutes.post('/sair', async (c) => {
  const token = getCookie(c, SESSION_COOKIE);
  if (token) await logout(getDb(c.env.DB), token);
  deleteCookie(c, SESSION_COOKIE, { path: '/' });
  return c.json({ ok: true });
});

/** Responde igual exista a conta ou não (não revela quem tem cadastro); só falha se o e-mail não puder sair. */
authRoutes.post('/esqueci', async (c) => {
  const body = await readBody(c, forgotInput);
  if ('response' in body) return body.response;
  const db = getDb(c.env.DB);
  const now = baseNow(c.env);
  const allowed = (await hit(db, `esqueci:ip:${clientIp(c)}`, 8, HOUR, now)) && (await hit(db, `esqueci:${body.data.email}`, 3, HOUR, now));
  if (!allowed) return c.json({ erro: 'muitas_tentativas' }, 429);
  const sent = await requestReset(db, c.env, body.data.email, now, (mail) => sendMail(c.env, mail, openSocket), getCookie(c, 'crenvo_lang'));
  return sent ? c.json({ ok: true }) : c.json({ erro: 'email_indisponivel' }, 503);
});

authRoutes.post('/redefinir', async (c) => {
  const body = await readBody(c, resetInput);
  if ('response' in body) return body.response;
  const result = await resetPassword(getDb(c.env.DB), body.data, baseNow(c.env));
  return result === 'ok' ? c.json({ ok: true }) : c.json({ erro: result }, 400);
});

/** Estado da sessão sem exigir login: as telas de entrada usam para pular direto para a agenda. */
authRoutes.get('/sessao', async (c) => {
  const token = getCookie(c, SESSION_COOKIE);
  const user = token ? await sessionUser(getDb(c.env.DB), token, baseNow(c.env)) : null;
  return c.json({ logado: user !== null });
});
