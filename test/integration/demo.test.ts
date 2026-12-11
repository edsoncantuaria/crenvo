import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { listActivity } from '../../src/services/activity';
import { createClient, deleteClient, listClients, renameClient } from '../../src/services/clients';
import { advanceClock, loadDemo } from '../../src/services/demo';
import { listPosts } from '../../src/services/posts';
import { buildState } from '../../src/services/state';
import { NOW, createTestDb, type TestDb } from '../helpers/db';
import { createUserWithClient } from '../helpers/fixtures';

let t: TestDb;
beforeEach(async () => {
  t = await createTestDb();
});
afterEach(async () => {
  await t.close();
});

describe('clientes de demonstração', () => {
  it('carrega três clientes com relógio simulado em 14:20 e a escaleta do dia', async () => {
    const { userId } = await createUserWithClient(t.db);
    await loadDemo(t.db, userId, t.env);
    const todos = await listClients(t.db, userId);
    expect(todos.filter((c) => c.demo).map((c) => c.name)).toEqual(['Padaria Trigo & Brasa', 'Studio Lume Pilates', 'Brechó Fio & Linha']);
    const trigo = todos.find((c) => c.name.startsWith('Padaria Trigo'));
    if (!trigo) throw new Error('sem cliente');
    const estado = await buildState(t.db, t.env, trigo);
    expect(estado).toMatchObject({ hoje: '2026-12-11', relogio: '14:20' });
    expect(estado.posts.filter((p) => p.status === 'rascunho')).toHaveLength(2);
    expect(estado.posts.filter((p) => p.dia === '2026-12-11' && p.status === 'falha')).toHaveLength(1);
    expect(estado.uso).toEqual({ geracoes: 15, geracoesHoje: 4 });
  });

  it('restaurar substitui a demonstração e não toca no cliente real', async () => {
    const { userId, client } = await createUserWithClient(t.db);
    await loadDemo(t.db, userId, t.env);
    await loadDemo(t.db, userId, t.env);
    const todos = await listClients(t.db, userId);
    expect(todos).toHaveLength(4);
    expect(todos.some((c) => c.id === client.id)).toBe(true);
  });

  it('cliente real com o nome de um exemplo não gera duas linhas iguais, e nome repetido é recusado', async () => {
    const { userId, client } = await createUserWithClient(t.db);
    await createClient(t.db, userId, 'Padaria Trigo & Brasa', NOW);
    await loadDemo(t.db, userId, t.env);
    const nomes = (await listClients(t.db, userId)).map((c) => c.name);
    expect(nomes).toContain('Padaria Trigo & Brasa (exemplo)');
    expect(new Set(nomes).size).toBe(nomes.length);
    await expect(createClient(t.db, userId, 'studio lume pilates', NOW)).rejects.toMatchObject({ code: 'nome_repetido' });
    await expect(renameClient(t.db, client, 'Brechó Fio & Linha', NOW)).rejects.toMatchObject({ code: 'nome_repetido' });
  });

  it('"avançar" move o relógio, publica o que venceu e recusa voltar no tempo', async () => {
    const { userId } = await createUserWithClient(t.db);
    await loadDemo(t.db, userId, t.env);
    const trigo = (await listClients(t.db, userId)).find((c) => c.name.startsWith('Padaria Trigo'));
    if (!trigo) throw new Error('sem cliente');
    const out = await advanceClock(t.db, t.env, trigo, '15:40');
    expect(out.relogio).toBe('15:40');
    expect(out.publicados).toHaveLength(1);
    const atualizado = (await listClients(t.db, userId)).find((c) => c.id === trigo.id);
    if (!atualizado) throw new Error('sem cliente');
    expect((await buildState(t.db, t.env, atualizado)).relogio).toBe('15:40');
    expect((await listActivity(t.db, trigo.id))[0]?.texto).toBe('Publicado na demo: 10 pães por R$ 12 até as 18h');
    await expect(advanceClock(t.db, t.env, atualizado, '15:00')).rejects.toMatchObject({ code: 'horario_invalido' });
    await expect(advanceClock(t.db, t.env, atualizado, '23:00')).rejects.toMatchObject({ code: 'horario_invalido' });
  });

  it('cliente real não tem relógio simulado', async () => {
    const { client } = await createUserWithClient(t.db);
    await expect(advanceClock(t.db, t.env, client, '15:00')).rejects.toMatchObject({ code: 'relogio_real' });
    expect(NOW).toBeGreaterThan(0);
  });
});

describe('clientes da conta', () => {
  it('cria, apaga com a escaleta e não deixa apagar o último', async () => {
    const { userId, client } = await createUserWithClient(t.db);
    const outro = await createClient(t.db, userId, 'Brechó Novo', NOW);
    await deleteClient(t.db, userId, outro);
    expect(await listClients(t.db, userId)).toHaveLength(1);
    expect(await listPosts(t.db, outro.id)).toHaveLength(0);
    await expect(deleteClient(t.db, userId, client)).rejects.toMatchObject({ code: 'ultimo_cliente' });
  });
});
