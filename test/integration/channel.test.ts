import { eq } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { connections, posts } from '../../src/db/schema';
import type { CreatePostInput } from '../../src/domain/post-input';
import type { ClientRow } from '../../src/env';
import { app } from '../../src/index';
import { publishAllDue, publishDue } from '../../src/scheduler';
import { channelFor } from '../../src/services/channel';
import { connect, loadConnection } from '../../src/services/connections';
import { mediaUrl } from '../../src/services/media-link';
import { createPost, listPosts, removePost, updatePost } from '../../src/services/posts';
import { createTestDb, NOW, type TestDb } from '../helpers/db';
import { connectClient, createUserWithClient, ctxFor } from '../helpers/fixtures';

const JPEG = btoa(String.fromCharCode(0xff, 0xd8, 0xff, 0xe0, 1, 2, 3));
const foto = { nome: 'foto.jpg', dataUrl: `data:image/jpeg;base64,${JPEG}` };
const LATER = Date.parse('2026-12-11T16:05:00-03:00');
const TOKEN = 'token-de-pagina-de-teste-123456';
const draft = (canal: CreatePostInput['canal']): CreatePostInput => ({
  titulo: 'Pão novo',
  texto: 'Pão novo saindo.',
  tags: ['padaria'],
  canal,
  imagem: foto,
  quando: { tipo: 'agenda', dia: '2026-12-11', hora: '16:00' },
});

let t: TestDb;
beforeEach(async () => {
  t = await createTestDb();
});
afterEach(async () => {
  vi.restoreAllMocks();
  await t.close();
});

interface Sent {
  path: string;
  auth: string;
  body: Record<string, string>;
}

/** Dublê da Graph API: guarda cada chamada e responde pelo caminho. */
function fakeGraph(answers: Record<string, unknown>): Sent[] {
  const sent: Sent[] = [];
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const path = new URL(String(input)).pathname.slice(1);
    const raw = init?.body;
    const entries = raw instanceof URLSearchParams ? [...raw] : raw instanceof FormData ? [...raw].map(([k, v]) => [k, typeof v === 'string' ? v : 'arquivo']) : [];
    sent.push({ path, auth: new Headers(init?.headers).get('authorization') ?? '', body: Object.fromEntries(entries) as Record<string, string> });
    const answer = answers[path] ?? { error: { message: 'caminho inesperado' } };
    return new Response(JSON.stringify(answer));
  });
  return sent;
}

async function scheduled(canal: CreatePostInput['canal']): Promise<{ client: ClientRow; id: string }> {
  const { client } = await createUserWithClient(t.db);
  await connectClient(t, client);
  const post = await createPost(ctxFor(t.db, client), draft(canal));
  return { client, id: post.id };
}

const instagram = {
  '17840000000001/media': { id: 'c1' },
  c1: { status_code: 'FINISHED' },
  '17840000000001/media_publish': { id: 'm1' },
  m1: { permalink: 'https://www.instagram.com/p/abc/' },
};

describe('conexão com a Meta', () => {
  it('confere o token, guarda cifrado e nunca o devolve', async () => {
    const { client } = await createUserWithClient(t.db);
    const sent = fakeGraph({ '100200300': { name: 'Padaria', instagram_business_account: { id: '9', username: 'padaria' } } });
    const account = await connect(t.db, t.env, client, { pageId: '100200300', token: TOKEN }, NOW);
    expect(account).toEqual({ pageId: '100200300', pageName: 'Padaria', igUserId: '9', igUsername: 'padaria' });
    expect(sent[0]?.auth).toBe(`Bearer ${TOKEN}`);
    const row = await t.db.select().from(connections).where(eq(connections.clientId, client.id)).get();
    expect(row?.tokenSealed).not.toContain('token');
    expect((await loadConnection(t.db, t.env, client.id))?.token).toBe(TOKEN);
    expect(await loadConnection(t.db, { ...t.env, CHANNEL_SECRET: 'outro-segredo-qualquer-de-32-chars' }, client.id)).toBeNull();
  });

  it('token recusado vira erro com o motivo e nada é salvo', async () => {
    const { client } = await createUserWithClient(t.db);
    fakeGraph({ '100200300': { error: { code: 190, message: 'expired' } } });
    await expect(connect(t.db, t.env, client, { pageId: '100200300', token: TOKEN }, NOW)).rejects.toMatchObject({ code: 'conexao_recusada' });
    expect(await loadConnection(t.db, t.env, client.id)).toBeNull();
  });

  it('sem provedor ou segredo configurado, falha visível', () => {
    expect(() => channelFor({ ...t.env, CHANNEL_PROVIDER: '' })).toThrowError('canal_nao_configurado');
    expect(() => channelFor({ ...t.env, CHANNEL_SECRET: 'curto' })).toThrowError('canal_nao_configurado');
  });
});

describe('publicação real pelo canal', () => {
  it('Instagram: cria o contêiner com link assinado, espera, publica e guarda o endereço', async () => {
    const { client, id } = await scheduled('ig-feed');
    const sent = fakeGraph(instagram);
    expect((await publishDue(t.db, t.env, client, LATER)).publicados).toEqual([id]);
    expect(sent.map((s) => s.path)).toEqual(['17840000000001/media', 'c1', '17840000000001/media_publish', 'm1']);
    expect(sent[0]?.body.caption).toBe('Pão novo saindo.\n\n#padaria');
    expect(sent[0]?.body.image_url).toContain(`/midia/${id}?exp=`);
    expect((await listPosts(t.db, client.id))[0]).toMatchObject({ status: 'publicado', link: 'https://www.instagram.com/p/abc/' });
  });

  it('stories vai sem legenda; Página do Facebook recebe o arquivo', async () => {
    const stories = await scheduled('ig-stories');
    const first = fakeGraph(instagram);
    await publishDue(t.db, t.env, stories.client, LATER);
    expect(first[0]?.body).toMatchObject({ media_type: 'STORIES' });
    expect(first[0]?.body.caption).toBeUndefined();
    vi.restoreAllMocks();
    const ctx = ctxFor(t.db, stories.client);
    await createPost(ctx, { ...draft('fb'), quando: { tipo: 'agenda', dia: '2026-12-11', hora: '17:30' } });
    const second = fakeGraph({ '100200300/photos': { id: '1', post_id: '100200300_1' } });
    await publishDue(t.db, t.env, stories.client, Date.parse('2026-12-11T17:31:00-03:00'));
    expect(second[0]?.body).toMatchObject({ source: 'arquivo', caption: 'Pão novo saindo.\n\n#padaria' });
  });

  it('recusa da Meta vira "falhou" com o motivo', async () => {
    const { client } = await scheduled('fb');
    fakeGraph({ '100200300/photos': { error: { message: 'Permissão ausente' } } });
    await publishDue(t.db, t.env, client, LATER);
    expect((await listPosts(t.db, client.id))[0]).toMatchObject({ status: 'falha', erro: 'A Meta recusou o envio: Permissão ausente' });
  });

  it('duas execuções ao mesmo tempo publicam uma vez só, e o post em envio não pode ser mexido', async () => {
    const { client, id } = await scheduled('fb');
    const sent = fakeGraph({ '100200300/photos': { id: '1' } });
    await Promise.all([publishAllDue(t.db, t.env, LATER), publishAllDue(t.db, t.env, LATER)]);
    expect(sent).toHaveLength(1);
    await t.db.update(posts).set({ status: 'enviando' }).where(eq(posts.id, id));
    await expect(removePost(ctxFor(t.db, client), id)).rejects.toMatchObject({ code: 'post_enviando' });
    await expect(updatePost(ctxFor(t.db, client), id, draft('fb'))).rejects.toMatchObject({ code: 'post_enviando' });
  });

  it('envio interrompido vira falha visível, sem reenviar sozinho', async () => {
    const { client, id } = await scheduled('fb');
    await t.db.update(posts).set({ status: 'enviando', updatedAt: NOW }).where(eq(posts.id, id));
    const sent = fakeGraph({});
    await publishAllDue(t.db, t.env, NOW + 11 * 60_000);
    expect(sent).toHaveLength(0);
    expect((await listPosts(t.db, client.id))[0]?.status).toBe('falha');
  });

  it('sem conta conectada nada entra na grade', async () => {
    const { client } = await createUserWithClient(t.db);
    await expect(createPost(ctxFor(t.db, client), draft('fb'))).rejects.toMatchObject({ code: 'canal_nao_conectado' });
  });
});

describe('link público da imagem', () => {
  const get = (url: string) => app.fetch(new Request(url), t.env);

  it('só abre com assinatura válida e dentro do prazo', async () => {
    const { id } = await scheduled('fb');
    const url = await mediaUrl(t.env, id, NOW);
    const ok = await get(url);
    expect(ok.status).toBe(200);
    expect(ok.headers.get('content-type')).toBe('image/jpeg');
    expect((await get(url.replace(/sig=.{4}/, 'sig=0000'))).status).toBe(403);
    expect((await get(await mediaUrl(t.env, id, NOW - 2 * 3_600_000))).status).toBe(403);
    expect((await get(url.replace(id, 'outro-post'))).status).toBe(403);
  });
});
