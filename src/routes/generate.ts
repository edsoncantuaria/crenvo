import { Hono } from 'hono';
import { z } from 'zod';
import type { AppBindings } from '../env';
import { LANGUAGES, RULES, deadlineOf, titleOf } from '../domain/rules';
import { usageDay } from '../lib/clock';
import { AppError } from '../lib/errors';
import { hit } from '../lib/rate-limit';
import { MINUTE } from '../lib/time';
import { generatePost, rewritePost, type GeneratedText } from '../services/ai';
import { refundGeneration, reserveGeneration } from '../services/usage';
import { ctxOf, readBody } from './http';

/** Montado em /api/clientes/:cid. Cada geração conta no teto diário do cliente; se o modelo falha, a vaga volta. */
export const generateRoutes = new Hono<AppBindings>();

const generateInput = z.object({
  brief: z.string().trim().min(12, 'Conte um pouco mais: escreva pelo menos uma frase.').max(400),
  tom: z.enum(['caloroso', 'direto', 'divertido']).default('caloroso'),
  idioma: z.enum(LANGUAGES).default('en'),
});
const rewriteInput = z.object({
  texto: z.string().trim().min(1).max(RULES.limite),
  modo: z.enum(['curto', 'caloroso', 'direto', 'divertido', 'regerar']),
  tags: z.array(z.string().max(40)).max(40).default([]),
});

async function metered(c: Parameters<typeof ctxOf>[0], run: () => Promise<GeneratedText>): Promise<GeneratedText> {
  const ctx = ctxOf(c);
  const user = c.get('user');
  if (!(await hit(ctx.db, `gerar:${user.userId}`, 20, MINUTE, Date.now()))) throw new AppError('muitas_tentativas', 429);
  const day = usageDay(c.env);
  await reserveGeneration(ctx.db, ctx.client.id, day);
  try {
    return await run();
  } catch (error) {
    await refundGeneration(ctx.db, ctx.client.id, day);
    throw error;
  }
}

generateRoutes.post('/gerar', async (c) => {
  const body = await readBody(c, generateInput);
  if ('response' in body) return body.response;
  const baseTags = JSON.parse(c.get('client').tagsJson) as string[];
  const out = await metered(c, () =>
    generatePost(c.env, { brief: body.data.brief, tone: body.data.tom, language: body.data.idioma, clientName: c.get('client').name, baseTags }),
  );
  return c.json({ titulo: titleOf(out.texto), texto: out.texto, tags: out.tags, prazo: deadlineOf(body.data.brief) });
});

generateRoutes.post('/reescrever', async (c) => {
  const body = await readBody(c, rewriteInput);
  if ('response' in body) return body.response;
  const out = await metered(c, () => rewritePost(c.env, { texto: body.data.texto, mode: body.data.modo, tags: body.data.tags }));
  return c.json({ texto: out.texto });
});
