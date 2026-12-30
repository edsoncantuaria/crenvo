import type { Context } from 'hono';
import type { ZodType, ZodTypeDef } from 'zod';
import { getDb } from '../db/client';
import type { AppBindings } from '../env';
import { baseNow } from '../lib/clock';
import { localParts } from '../lib/time';
import type { ClientCtx } from '../services/posts';

type Ctx = Context<AppBindings>;

/** Lê e valida o corpo JSON; devolve a resposta 400 pronta quando inválido. */
export async function readBody<T>(
  c: Ctx,
  schema: ZodType<T, ZodTypeDef, unknown>,
): Promise<{ data: T } | { response: Response }> {
  const raw = await c.req.json().catch(() => null);
  const parsed = schema.safeParse(raw);
  if (parsed.success) return { data: parsed.data };
  const detalhes = parsed.error.issues.map((i) => ({ campo: i.path.join('.'), mensagem: i.message }));
  return { response: c.json({ erro: 'dados_invalidos', detalhes }, 400) };
}

/** IP da Cloudflare; sem ele, o último salto de `x-forwarded-for` (o único que o proxy próximo acrescentou). */
export const clientIp = (c: Ctx): string =>
  c.req.header('cf-connecting-ip') || c.req.header('x-forwarded-for')?.split(',').pop()?.trim() || 'local';

/** Contexto da operação: banco, cliente da URL e o instante atual. */
export function ctxOf(c: Ctx): ClientCtx {
  const client = c.get('client');
  const nowMs = baseNow(c.env);
  return { db: getDb(c.env.DB), client, nowMs, clock: localParts(nowMs) };
}
