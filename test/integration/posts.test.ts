import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CreatePostInput } from '../../src/domain/post-input';
import { publishAllDue, publishDue } from '../../src/scheduler';
import type { Channel } from '../../src/services/channel';
import { AppError } from '../../src/lib/errors';
import { createPost, duplicatePost, listPosts, postImage, removePost, retryPost, updatePost } from '../../src/services/posts';
import { listActivity } from '../../src/services/activity';
import { createTestDb, NOW, type TestDb } from '../helpers/db';
import { connectClient, createUserWithClient, ctxFor } from '../helpers/fixtures';

const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
const base: CreatePostInput = { titulo: 'Pão novo', texto: 'Pão novo saindo às 17h.', tags: ['padaria'], canal: 'fb' };
const agendado = (hora: string, dia = '2026-12-11') => ({ ...base, quando: { tipo: 'agenda' as const, dia, hora } });

let t: TestDb;
const ok: Channel = {
  verify: async () => ({ pageId: '1', pageName: 'P', igUserId: '', igUsername: '' }),
  publish: async () => ({ ok: true, url: 'https://www.facebook.com/1' }),
};
/** Cliente com a Página conectada, pronto para agendar. */
async function ready() {
  const created = await createUserWithClient(t.db);
  await connectClient(t, created.client);
  return created;
}

beforeEach(async () => {
  t = await createTestDb();
});
afterEach(async () => {
  vi.restoreAllMocks();
  await t.close();
});

const codeOf = async (p: Promise<unknown>): Promise<string> => {
  try {
    await p;
  } catch (error) {
    if (error instanceof AppError) return error.code;
    throw error;
  }
  return 'sem_erro';
};

describe('criar, agendar e editar', () => {
  it('rascunho fica sem dia e agendado entra na agenda', async () => {
    const { client } = await ready();
    const ctx = ctxFor(t.db, client);
    const rascunho = await createPost(ctx, base);
    expect(rascunho).toMatchObject({ status: 'rascunho', dia: '', hora: '' });
    const post = await createPost(ctx, agendado('16:00'));
    expect(post).toMatchObject({ status: 'agendado', dia: '2026-12-11', hora: '16:00' });
    expect((await listActivity(t.db, client.id)).map((a) => a.texto)).toEqual(['Agendado: Pão novo', 'Rascunho salvo: Pão novo']);
  });

  it('recusa horário passado, fora da grade, no mesmo intervalo e dia fora da janela', async () => {
    const { client } = await ready();
    const ctx = ctxFor(t.db, client);
    await createPost(ctx, agendado('16:00'));
    expect(await codeOf(createPost(ctx, agendado('14:00')))).toBe('horario_passado');
    expect(await codeOf(createPost(ctx, agendado('16:10')))).toBe('horario_invalido');
    expect(await codeOf(createPost(ctx, agendado('16:30')))).toBe('conflito_de_horario');
    expect(await codeOf(createPost(ctx, agendado('16:00', '2027-06-01')))).toBe('dia_invalido');
  });

  it('agendar o rascunho, editar e cancelar agendamento voltando para rascunhos', async () => {
    const { client } = await ready();
    const ctx = ctxFor(t.db, client);
    const post = await createPost(ctx, base);
    const naAgenda = await updatePost(ctx, post.id, { ...base, quando: { tipo: 'agenda', dia: '2026-12-12', hora: '09:00' } });
    expect(naAgenda.status).toBe('agendado');
    const editado = await updatePost(ctx, post.id, { ...base, titulo: 'Outro título', tags: ['a', 'b'] });
    expect(editado).toMatchObject({ titulo: 'Outro título', dia: '2026-12-12', hora: '09:00', tags: ['a', 'b'] });
    const volta = await updatePost(ctx, post.id, { ...base, quando: { tipo: 'rascunho' } });
    expect(volta).toMatchObject({ status: 'rascunho', dia: '', hora: '' });
  });

  it('o próprio horário não conflita ao salvar de novo', async () => {
    const { client } = await ready();
    const ctx = ctxFor(t.db, client);
    const post = await createPost(ctx, agendado('16:00'));
    expect((await updatePost(ctx, post.id, { ...base, quando: { tipo: 'agenda', dia: '2026-12-11', hora: '16:00' } })).hora).toBe('16:00');
  });
});

describe('imagem e duplicar', () => {
  it('guarda a imagem, serve os bytes e a cópia leva a imagem para rascunhos', async () => {
    const { client } = await ready();
    const ctx = ctxFor(t.db, client);
    const post = await createPost(ctx, { ...base, imagem: { nome: 'foto.png', dataUrl: `data:image/png;base64,${PNG}` } });
    expect(post.imagem?.nome).toBe('foto.png');
    expect((await postImage(ctx, post.id))?.mime).toBe('image/png');
    const copia = await duplicatePost(ctx, post.id);
    expect(copia).toMatchObject({ status: 'rascunho', dia: '', imagem: { nome: 'foto.png' } });
    const sem = await updatePost(ctx, post.id, { ...base, imagem: null });
    expect(sem.imagem).toBeNull();
    expect(await postImage(ctx, post.id)).toBeNull();
  });

  it('recusa arquivo que não é imagem', async () => {
    const { client } = await ready();
    const ctx = ctxFor(t.db, client);
    const texto = btoa('não sou imagem');
    expect(await codeOf(createPost(ctx, { ...base, imagem: { nome: 'a.png', dataUrl: `data:image/png;base64,${texto}` } }))).toBe('imagem_invalida');
  });
});

describe('scheduler com relógio injetado', () => {
  it('publica só o que venceu, em ordem, e registra na atividade', async () => {
    const { client } = await ready();
    await createPost(ctxFor(t.db, client), agendado('16:00'));
    await createPost(ctxFor(t.db, client), agendado('18:00'));
    expect(await publishDue(t.db, t.env, client, NOW, ok)).toEqual({ publicados: [], falharam: [] });
    const out = await publishDue(t.db, t.env, client, Date.parse('2026-12-11T16:05:00-03:00'), ok);
    expect(out.publicados).toHaveLength(1);
    const posts = await listPosts(t.db, client.id);
    expect(posts.map((p) => p.status).sort()).toEqual(['agendado', 'publicado']);
    expect((await listActivity(t.db, client.id))[0]?.texto).toBe('Publicado: Pão novo');
  });

  it('post publicado é só leitura e não publica duas vezes', async () => {
    const { client } = await ready();
    const ctx = ctxFor(t.db, client);
    const post = await createPost(ctx, agendado('16:00'));
    const later = Date.parse('2026-12-11T17:00:00-03:00');
    await publishDue(t.db, t.env, client, later, ok);
    expect((await publishDue(t.db, t.env, client, later, ok)).publicados).toHaveLength(0);
    expect(await codeOf(updatePost(ctx, post.id, base))).toBe('post_publicado');
  });

  it('canal que falha deixa o post como falhou, com motivo, e a nova tentativa vai para o próximo horário livre', async () => {
    const { client } = await ready();
    const post = await createPost(ctxFor(t.db, client), agendado('15:00'));
    const out = await publishDue(t.db, t.env, client, Date.parse('2026-12-11T15:01:00-03:00'), {
      ...ok,
      publish: async () => ({ ok: false, error: 'Canal sem resposta em 10 s.' }),
    });
    expect(out.falharam).toEqual([post.id]);
    const [falhou] = await listPosts(t.db, client.id);
    expect(falhou).toMatchObject({ status: 'falha', erro: 'Canal sem resposta em 10 s.' });
    const depois = ctxFor(t.db, client, Date.parse('2026-12-11T15:01:00-03:00'));
    expect(await retryPost(depois, post.id)).toMatchObject({ status: 'agendado', hora: '15:30', erro: '' });
  });

  it('o gatilho do cron percorre os clientes e publica o que venceu', async () => {
    const { client } = await ready();
    await createPost(ctxFor(t.db, client), agendado('16:00'));
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () => new Response('{"id":"100200300_9"}'));
    const later = Date.parse('2026-12-11T16:30:00-03:00');
    expect(await publishAllDue(t.db, t.env, later)).toBe(1);
    expect(await publishAllDue(t.db, t.env, later)).toBe(0);
  });
});

describe('excluir e isolamento', () => {
  it('exclui o post e registra; outro cliente não enxerga nem mexe', async () => {
    const a = await createUserWithClient(t.db, 'a@exemplo.test');
    const b = await createUserWithClient(t.db, 'b@exemplo.test');
    const post = await createPost(ctxFor(t.db, a.client), base);
    expect(await codeOf(removePost(ctxFor(t.db, b.client), post.id))).toBe('post_nao_encontrado');
    expect(await codeOf(updatePost(ctxFor(t.db, b.client), post.id, base))).toBe('post_nao_encontrado');
    expect(await listPosts(t.db, b.client.id)).toHaveLength(0);
    await removePost(ctxFor(t.db, a.client), post.id);
    expect(await listPosts(t.db, a.client.id)).toHaveLength(0);
  });
});
