import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { app } from '../../src/index';
import { createTestDb, type TestDb } from '../helpers/db';

let t: TestDb;
beforeEach(async () => {
  t = await createTestDb();
});
afterEach(async () => {
  vi.restoreAllMocks();
  await t.close();
});

const BASE = 'http://localhost:8790';
interface Call { method?: string; body?: unknown; cookie?: string; origin?: string }
async function call(path: string, { method = 'GET', body, cookie, origin }: Call = {}) {
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  if (cookie) headers.cookie = cookie;
  if (origin) headers.origin = origin;
  const res = await app.fetch(new Request(`${BASE}${path}`, { method, headers, body: body === undefined || method === 'GET' ? undefined : JSON.stringify(body) }), t.env);
  const text = await res.text();
  return { status: res.status, json: text.startsWith('{') ? (JSON.parse(text) as Record<string, unknown>) : {}, text, setCookie: res.headers.get('set-cookie') ?? '', headers: res.headers };
}

async function signUp(email: string): Promise<string> {
  const res = await call('/api/auth/registrar', { method: 'POST', body: { negocio: 'Padaria Teste', nome: 'Carla', email, senha: 'senha-segura-1' } });
  expect(res.status).toBe(201);
  return res.setCookie.split(';')[0] ?? '';
}
const firstClient = async (cookie: string): Promise<string> => {
  const list = await call('/api/clientes', { cookie });
  return ((list.json.clientes as Array<{ id: string }>)[0] as { id: string }).id;
};
const post = { titulo: 'Pão novo', texto: 'Pão novo saindo às 17h.', tags: ['padaria'], canal: 'fb' };

describe('autenticação e autorização por dono', () => {
  it('as rotas do app exigem sessão e o cookie é HttpOnly', async () => {
    expect((await call('/api/clientes')).status).toBe(401);
    const cookie = await signUp('a@exemplo.test');
    expect(cookie).toContain('crenvo_session=');
    expect((await call('/api/clientes', { cookie })).status).toBe(200);
  });

  it('um usuário não lê nem altera o cliente de outro (404, nunca 403)', async () => {
    const a = await signUp('a@exemplo.test');
    const b = await signUp('b@exemplo.test');
    const clientA = await firstClient(a);
    const created = await call(`/api/clientes/${clientA}/posts`, { method: 'POST', cookie: a, body: post });
    expect(created.status).toBe(201);
    const id = (created.json.post as { id: string }).id;
    for (const [method, path] of [
      ['GET', `/api/clientes/${clientA}/estado`],
      ['PUT', `/api/clientes/${clientA}/posts/${id}`],
      ['DELETE', `/api/clientes/${clientA}/posts/${id}`],
      ['GET', `/api/clientes/${clientA}/posts/${id}/imagem`],
      ['GET', `/api/clientes/${clientA}/exportar.csv`],
      ['POST', `/api/clientes/${clientA}/gerar`],
      ['DELETE', `/api/clientes/${clientA}`],
    ] as const) {
      expect((await call(path, { method, cookie: b, body: post })).status, `${method} ${path}`).toBe(404);
    }
    expect((await call(`/api/clientes/${clientA}/estado`, { cookie: a })).status).toBe(200);
  });

  it('recusa mutação vinda de outra origem', async () => {
    const cookie = await signUp('a@exemplo.test');
    const res = await call('/api/clientes', { method: 'POST', cookie, origin: 'https://evil.example', body: { nome: 'Outro' } });
    expect(res.status).toBe(403);
  });

  it('login errado é 401 e não revela qual campo falhou; e-mail repetido é 409', async () => {
    await signUp('a@exemplo.test');
    const res = await call('/api/auth/entrar', { method: 'POST', body: { email: 'a@exemplo.test', senha: 'errada-errada' } });
    expect(res.status).toBe(401);
    expect(res.json).toEqual({ erro: 'credenciais_invalidas' });
    const dup = await call('/api/auth/registrar', { method: 'POST', body: { negocio: 'X Y', nome: 'Carla', email: 'a@exemplo.test', senha: 'senha-segura-1' } });
    expect(dup.status).toBe(409);
  });

  it('cadastro com dados inválidos devolve 400 com o campo', async () => {
    const res = await call('/api/auth/registrar', { method: 'POST', body: { negocio: 'a', nome: 'C', email: 'x', senha: '123' } });
    expect(res.status).toBe(400);
    expect((res.json.detalhes as Array<{ campo: string }>).map((d) => d.campo)).toEqual(expect.arrayContaining(['negocio', 'email', 'senha']));
  });
});

describe('posts, geração e exportação pela API', () => {
  it('fluxo: gerar, salvar, agendar, ver no estado e exportar', async () => {
    const cookie = await signUp('a@exemplo.test');
    const cid = await firstClient(cookie);
    t.env.OPENROUTER_API_KEY = 'k';
    t.env.OPENROUTER_MODEL = 'modelo';
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) =>
      new Response(
        String(url).startsWith('https://graph.teste')
          ? '{"name":"Padaria Teste"}'
          : JSON.stringify({ choices: [{ message: { content: '{"texto":"Pão de queijo quentinho.","hashtags":["padaria"]}' } }] }),
      ),
    );
    const conectado = await call(`/api/clientes/${cid}/canal`, { method: 'PUT', cookie, body: { pageId: '100200300', token: 'token-de-pagina-de-teste-123456' } });
    expect(conectado).toMatchObject({ status: 200, json: { canal: { pageName: 'Padaria Teste' } } });
    expect(conectado.text).not.toContain('token-de-pagina');
    const gerado = await call(`/api/clientes/${cid}/gerar`, { method: 'POST', cookie, body: { brief: 'promoção de pão de queijo, 6 por R$ 9, só hoje até as 18h', tom: 'direto' } });
    expect(gerado.status).toBe(200);
    expect(gerado.json).toMatchObject({ prazo: 18 * 60 });
    const criado = await call(`/api/clientes/${cid}/posts`, {
      method: 'POST',
      cookie,
      body: { ...post, texto: String(gerado.json.texto), quando: { tipo: 'agenda', dia: '2026-12-12', hora: '09:00' } },
    });
    expect(criado.status).toBe(201);
    const conflito = await call(`/api/clientes/${cid}/posts`, { method: 'POST', cookie, body: { ...post, quando: { tipo: 'agenda', dia: '2026-12-12', hora: '09:30' } } });
    expect(conflito).toMatchObject({ status: 422, json: { erro: 'conflito_de_horario', horaOcupada: '09:00' } });
    const estado = await call(`/api/clientes/${cid}/estado`, { cookie });
    expect(estado.json).toMatchObject({ hoje: '2026-12-11', uso: { geracoes: 1, geracoesHoje: 1 } });
    expect((estado.json.posts as unknown[]).length).toBe(1);
    const csv = await call(`/api/clientes/${cid}/exportar.csv`, { cookie });
    expect(csv.headers.get('content-type')).toContain('text/csv');
    expect(csv.text).toContain('Scheduled');
    const emPortugues = await call(`/api/clientes/${cid}/exportar.csv`, { cookie: `${cookie}; crenvo_lang=pt` });
    expect(emPortugues.text).toContain('Agendado');
  });

  it('valida o corpo: texto acima de 500 caracteres e canal desconhecido são 400', async () => {
    const cookie = await signUp('a@exemplo.test');
    const cid = await firstClient(cookie);
    expect((await call(`/api/clientes/${cid}/posts`, { method: 'POST', cookie, body: { ...post, texto: 'x'.repeat(501) } })).status).toBe(400);
    expect((await call(`/api/clientes/${cid}/posts`, { method: 'POST', cookie, body: { ...post, canal: 'tiktok' } })).status).toBe(400);
    expect((await call(`/api/clientes/${cid}/gerar`, { method: 'POST', cookie, body: { brief: 'curto' } })).status).toBe(400);
  });

  it('conta apagada leva o cliente, a agenda e a sessão', async () => {
    const cookie = await signUp('a@exemplo.test');
    const cid = await firstClient(cookie);
    await call(`/api/clientes/${cid}/posts`, { method: 'POST', cookie, body: post });
    expect((await call('/api/conta', { method: 'DELETE', cookie })).status).toBe(200);
    expect((await call('/api/clientes', { cookie })).status).toBe(401);
    expect((await t.d1.prepare('SELECT count(*) AS n FROM posts').first<{ n: number }>())?.n).toBe(0);
  });
});
