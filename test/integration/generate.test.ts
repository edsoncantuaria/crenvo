import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { generatePost, rewritePost } from '../../src/services/ai';
import { AppError } from '../../src/lib/errors';
import { refundGeneration, reserveGeneration, usageSummary } from '../../src/services/usage';
import { RULES } from '../../src/domain/rules';
import { createTestDb, type TestDb } from '../helpers/db';
import { createUserWithClient } from '../helpers/fixtures';

let t: TestDb;
beforeEach(async () => {
  t = await createTestDb();
});
afterEach(async () => {
  vi.restoreAllMocks();
  await t.close();
});

const answer = (texto: string) =>
  new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify({ texto, hashtags: ['#Pão', 'queijo'] }) } }] }), { status: 200 });
const request = { brief: 'promoção de pão de queijo hoje', tone: 'caloroso' as const, language: 'pt' as const, clientName: 'Padaria', baseTags: ['padaria'] };

describe('teto diário de gerações', () => {
  it('reserva até o teto, recusa a seguinte e devolve a vaga quando o modelo falha', async () => {
    const { client } = await createUserWithClient(t.db);
    for (let i = 0; i < RULES.tetoDia; i += 1) await reserveGeneration(t.db, client.id, '2026-12-11');
    await expect(reserveGeneration(t.db, client.id, '2026-12-11')).rejects.toMatchObject({ code: 'teto_diario', status: 429 });
    await refundGeneration(t.db, client.id, '2026-12-11');
    await reserveGeneration(t.db, client.id, '2026-12-11');
    expect(await usageSummary(t.db, client.id, '2026-12-11')).toEqual({ total: RULES.tetoDia, hoje: RULES.tetoDia });
    await reserveGeneration(t.db, client.id, '2026-12-12');
    expect((await usageSummary(t.db, client.id, '2026-12-12')).hoje).toBe(1);
  });
});

describe('geração com modelo (OpenRouter por variável de ambiente)', () => {
  const env = () => ({ ...t.env, OPENROUTER_API_KEY: 'k', OPENROUTER_MODEL: 'free/modelo:free', OPENROUTER_FALLBACK_MODEL: 'barato/modelo' });

  it('usa o modelo gratuito e normaliza as hashtags', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(answer('Pão de queijo quentinho.'));
    const out = await generatePost(env(), request);
    expect(out).toEqual({ texto: 'Pão de queijo quentinho.', tags: ['pão', 'queijo', 'padaria'] });
    const body = JSON.parse(String((fetchSpy.mock.calls[0]?.[1] as RequestInit).body)) as { model: string; messages: Array<{ content: string }> };
    expect(body.model).toBe('free/modelo:free');
    expect(body.messages[1]?.content).toContain('<brief>promoção de pão de queijo hoje</brief>');
  });

  it('pede o idioma escolhido ao gerar e o do próprio texto ao reescrever', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => answer('Ok.'));
    const system = (call: number) => (JSON.parse(String((fetchSpy.mock.calls[call]?.[1] as RequestInit).body)) as { messages: Array<{ content: string }> }).messages[0]?.content;
    for (const language of ['en', 'pt', 'es'] as const) await generatePost(env(), { ...request, language });
    await rewritePost(env(), { texto: 'Fresh bread today.', mode: 'curto', tags: [] });
    expect([system(0), system(1), system(2), system(3)]).toEqual([
      expect.stringContaining('em inglês'),
      expect.stringContaining('em português do Brasil'),
      expect.stringContaining('em espanhol'),
      expect.stringContaining('no mesmo idioma do texto recebido'),
    ]);
  });

  it('cai para o modelo barato quando o gratuito falha ou devolve texto inválido', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response('{}', { status: 503 }))
      .mockResolvedValueOnce(answer('Segunda tentativa.'));
    expect((await generatePost(env(), request)).texto).toBe('Segunda tentativa.');
    expect(fetchSpy).toHaveBeenCalledTimes(2);
    fetchSpy.mockReset().mockResolvedValueOnce(answer('x'.repeat(600))).mockResolvedValueOnce(answer('Cabe.'));
    expect((await generatePost(env(), request)).texto).toBe('Cabe.');
  });

  it('erro claro quando os dois falham ou quando não há chave', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('erro', { status: 500 }));
    await expect(generatePost(env(), request)).rejects.toMatchObject({ code: 'ia_indisponivel', status: 503 });
    await expect(generatePost({ ...env(), OPENROUTER_API_KEY: undefined }, request)).rejects.toBeInstanceOf(AppError);
  });

  it('reescrever devolve só o texto novo e mantém as hashtags', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(answer('Mais curto.'));
    expect(await rewritePost(env(), { texto: 'Texto longo aqui.', mode: 'curto', tags: ['a'] })).toEqual({ texto: 'Mais curto.', tags: ['a'] });
  });
});
