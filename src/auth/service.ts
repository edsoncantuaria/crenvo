import { and, eq, gt, isNull } from 'drizzle-orm';
import { z } from 'zod';
import type { AppDb } from '../db/client';
import { clients, passwordResets, sessions, users } from '../db/schema';
import type { Env, SessionUser } from '../env';
import { hashPassword, newId, randomToken, sha256Hex, verifyPassword } from '../lib/crypto';
import { bump, clear, isLimited } from '../lib/rate-limit';
import { DAY, HOUR, MINUTE } from '../lib/time';
import type { Mail } from '../services/mail';

export const SESSION_TTL = 14 * DAY;
const RESET_TTL = HOUR;
const MAX_FAILURES = 5;
const FAILURE_WINDOW = 15 * MINUTE;

const password = z.string().min(8, 'A senha precisa ter pelo menos 8 caracteres.').max(200);

export const registerInput = z.object({
  negocio: z.string().trim().min(2, 'Diga o nome do negócio.').max(80),
  /** Opcional: sem nome, a conta usa o nome do negócio. */
  nome: z.string().trim().min(2).max(60).optional(),
  email: z.string().trim().toLowerCase().email().max(120),
  senha: password,
});
export const loginInput = z.object({ email: z.string().trim().toLowerCase().email(), senha: z.string().min(1).max(200) });
export const forgotInput = z.object({ email: z.string().trim().toLowerCase().email() });
export const resetInput = z.object({ token: z.string().min(20).max(200), senha: password });

export type RegisterInput = z.infer<typeof registerInput>;

async function startSession(db: AppDb, userId: string, now: number): Promise<string> {
  const token = randomToken();
  await db.insert(sessions).values({ tokenHash: await sha256Hex(token), userId, expiresAt: now + SESSION_TTL, createdAt: now });
  return token;
}

/** Cria a conta e o primeiro cliente (o próprio negócio), com a agenda vazia. */
export async function register(db: AppDb, input: RegisterInput, now: number): Promise<{ token: string } | { error: 'email_em_uso' }> {
  const taken = await db.select({ id: users.id }).from(users).where(eq(users.email, input.email)).get();
  if (taken) return { error: 'email_em_uso' };
  const userId = newId();
  await db.insert(users).values({ id: userId, email: input.email, name: input.nome ?? input.negocio, passwordHash: await hashPassword(input.senha), createdAt: now });
  await db.insert(clients).values({ id: newId(), userId, name: input.negocio, createdAt: now });
  return { token: await startSession(db, userId, now) };
}

export async function login(
  db: AppDb,
  input: z.infer<typeof loginInput>,
  ip: string,
  now: number,
): Promise<{ token: string } | { error: 'credenciais_invalidas' | 'muitas_tentativas' }> {
  const key = `login:${ip}:${input.email}`;
  if (await isLimited(db, key, MAX_FAILURES, FAILURE_WINDOW, now)) return { error: 'muitas_tentativas' };
  const user = await db.select().from(users).where(eq(users.email, input.email)).get();
  const valid = user ? await verifyPassword(input.senha, user.passwordHash) : false;
  if (!user || !valid) {
    await bump(db, key, FAILURE_WINDOW, now);
    return { error: 'credenciais_invalidas' };
  }
  await clear(db, key);
  return { token: await startSession(db, user.id, now) };
}

export async function logout(db: AppDb, token: string): Promise<void> {
  await db.delete(sessions).where(eq(sessions.tokenHash, await sha256Hex(token)));
}

export async function sessionUser(db: AppDb, token: string, now: number): Promise<SessionUser | null> {
  const row = await db
    .select({ userId: users.id, name: users.name, email: users.email })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.tokenHash, await sha256Hex(token)), gt(sessions.expiresAt, now)))
    .get();
  return row ?? null;
}

const RESET_MAIL = {
  en: { subject: 'Reset your Crenvo password', intro: 'Use this link to choose a new password (valid for 1 hour, single use):' },
  pt: { subject: 'Redefinir sua senha do Crenvo', intro: 'Use este link para escolher uma nova senha (vale por 1 hora e só pode ser usado uma vez):' },
  es: { subject: 'Restablece tu contraseña de Crenvo', intro: 'Usa este enlace para elegir una nueva contraseña (vale 1 hora y solo se puede usar una vez):' },
};

/** Gera o token (uso único, 1 h) e entrega o link por e-mail. `false` quando o e-mail não pode ser enviado. */
export async function requestReset(
  db: AppDb,
  env: Env,
  email: string,
  now: number,
  send: (mail: Mail) => Promise<boolean>,
  lingua?: string,
): Promise<boolean> {
  const user = await db.select().from(users).where(eq(users.email, email)).get();
  if (!user) return true;
  const token = randomToken();
  await db.insert(passwordResets).values({ tokenHash: await sha256Hex(token), userId: user.id, expiresAt: now + RESET_TTL });
  const mensagem = lingua === 'pt' || lingua === 'es' ? RESET_MAIL[lingua] : RESET_MAIL.en;
  return send({
    to: user.email,
    subject: mensagem.subject,
    text: `${mensagem.intro}\n${env.APP_URL}/nova-senha.html?token=${token}`,
  });
}

export async function resetPassword(db: AppDb, input: z.infer<typeof resetInput>, now: number): Promise<'ok' | 'token_invalido'> {
  const hash = await sha256Hex(input.token);
  const row = await db
    .select()
    .from(passwordResets)
    .where(and(eq(passwordResets.tokenHash, hash), isNull(passwordResets.usedAt), gt(passwordResets.expiresAt, now)))
    .get();
  if (!row) return 'token_invalido';
  await db.update(passwordResets).set({ usedAt: now }).where(eq(passwordResets.tokenHash, hash));
  await db.update(users).set({ passwordHash: await hashPassword(input.senha) }).where(eq(users.id, row.userId));
  await db.delete(sessions).where(eq(sessions.userId, row.userId));
  return 'ok';
}
