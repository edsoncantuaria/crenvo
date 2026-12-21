import { expect, test } from '@playwright/test';
import { SENHA, criarConta, novoEmail } from './helpers';

test.describe('dono, sessão e limites', () => {
  test('outro usuário não vê, edita nem apaga clientes e posts alheios (404)', async ({ playwright, baseURL }) => {
    const dono = await playwright.request.newContext({ baseURL });
    const intruso = await playwright.request.newContext({ baseURL });
    await criarConta(dono, { semear: true });
    await criarConta(intruso, { negocio: 'Loja Intrusa' });
    const { clientes } = await (await dono.get('/api/clientes')).json();
    const cid = clientes[0].id as string;
    const { posts } = await (await dono.get(`/api/clientes/${cid}/estado`)).json();
    const pid = posts[0].id as string;

    expect((await intruso.get(`/api/clientes/${cid}/estado`)).status()).toBe(404);
    expect((await intruso.get(`/api/clientes/${cid}/avatar`)).status()).toBe(404);
    expect((await intruso.get(`/api/clientes/${cid}/exportar.csv`)).status()).toBe(404);
    expect((await intruso.delete(`/api/clientes/${cid}/canal`)).status()).toBe(404);
    expect((await intruso.get(`/midia/${pid}?exp=9999999999999&sig=falsa`)).status()).toBe(403);
    expect((await intruso.delete(`/api/clientes/${cid}/posts/${pid}`)).status()).toBe(404);
    expect((await intruso.post(`/api/clientes/${cid}/gerar`, { data: { brief: 'um brief qualquer bem longo', tom: 'direto' } })).status()).toBe(404);
    expect((await dono.get(`/api/clientes/${cid}/estado`)).status()).toBe(200);
    await dono.dispose();
    await intruso.dispose();
  });

  test('sem sessão: API responde 401 e mutação de outra origem é recusada', async ({ playwright, baseURL }) => {
    const anonimo = await playwright.request.newContext({ baseURL });
    expect((await anonimo.get('/api/clientes')).status()).toBe(401);
    const cruzada = await anonimo.post('/api/auth/entrar', { data: { email: 'a@b.test', senha: SENHA }, headers: { origin: 'https://outro-site.exemplo' } });
    expect([403, 400]).toContain(cruzada.status());
    await anonimo.dispose();
  });

  test('tentativas de login erradas são limitadas', async ({ playwright, baseURL }) => {
    const ctx = await playwright.request.newContext({ baseURL });
    const email = novoEmail();
    await ctx.post('/api/auth/registrar', { data: { negocio: 'Loja Limite', email, senha: SENHA } });
    const anon = await playwright.request.newContext({ baseURL });
    const codigos: number[] = [];
    for (let i = 0; i < 7; i += 1) codigos.push((await anon.post('/api/auth/entrar', { data: { email, senha: 'senha-errada-1' } })).status());
    expect(codigos.slice(0, 4).every((c) => c === 401)).toBe(true);
    expect(codigos.at(-1)).toBe(429);
    await ctx.dispose();
    await anon.dispose();
  });

  test('a geração com IA é limitada por minuto', async ({ page }) => {
    const request = page.request;
    await criarConta(request, { negocio: 'Loja Teto' });
    const { clientes } = await (await request.get('/api/clientes')).json();
    const cid = clientes[0].id as string;
    const codigos: number[] = [];
    for (let i = 0; i < 25; i += 1) {
      codigos.push((await request.post(`/api/clientes/${cid}/gerar`, { data: { brief: `Promoção número ${i} de pão de queijo hoje`, tom: 'direto' } })).status());
    }
    expect(codigos.slice(0, 5).every((c) => c === 200)).toBe(true);
    expect(codigos).toContain(429);
  });
});
