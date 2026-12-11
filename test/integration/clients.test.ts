import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createClient, deleteClient, listClients, renameClient } from '../../src/services/clients';
import { listPosts } from '../../src/services/posts';
import { NOW, createTestDb, type TestDb } from '../helpers/db';
import { connectClient, createUserWithClient } from '../helpers/fixtures';

let t: TestDb;
beforeEach(async () => {
  t = await createTestDb();
});
afterEach(async () => {
  await t.close();
});

describe('clientes da conta', () => {
  it('cria, apaga com a escaleta e a conexão, e não deixa apagar o último', async () => {
    const { userId, client } = await createUserWithClient(t.db);
    const outro = await createClient(t.db, userId, 'Brechó Novo', NOW);
    await connectClient(t, outro);
    await deleteClient(t.db, userId, outro);
    expect(await listClients(t.db, userId)).toHaveLength(1);
    expect(await listPosts(t.db, outro.id)).toHaveLength(0);
    expect((await t.d1.prepare('SELECT count(*) AS n FROM connections').first<{ n: number }>())?.n).toBe(0);
    await expect(deleteClient(t.db, userId, client)).rejects.toMatchObject({ code: 'ultimo_cliente' });
  });

  it('recusa duas marcas com o mesmo nome', async () => {
    const { userId, client } = await createUserWithClient(t.db);
    await createClient(t.db, userId, 'Studio Lume', NOW);
    await expect(createClient(t.db, userId, 'studio lume', NOW)).rejects.toMatchObject({ code: 'nome_repetido' });
    await expect(renameClient(t.db, client, 'Studio Lume', NOW)).rejects.toMatchObject({ code: 'nome_repetido' });
  });
});
