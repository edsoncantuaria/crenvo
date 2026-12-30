import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { login, logout, register, requestReset, resetPassword, sessionUser, SESSION_TTL } from '../../src/auth/service';
import type { Mail } from '../../src/services/mail';
import { createTestDb, NOW, type TestDb } from '../helpers/db';
import { input } from '../helpers/fixtures';

let t: TestDb;
beforeEach(async () => {
  t = await createTestDb();
});
afterEach(async () => {
  await t.close();
});

describe('cadastro e sessão', () => {
  it('cria usuário, o primeiro cliente e a sessão; e-mail repetido é recusado', async () => {
    const created = await register(t.db, input, NOW);
    expect('token' in created).toBe(true);
    const user = 'token' in created ? await sessionUser(t.db, created.token, NOW) : null;
    expect(user?.email).toBe(input.email);
    expect(await register(t.db, input, NOW)).toEqual({ error: 'email_em_uso' });
  });

  it('a sessão expira e o logout a encerra', async () => {
    const created = await register(t.db, input, NOW);
    if (!('token' in created)) throw new Error('cadastro falhou');
    expect(await sessionUser(t.db, created.token, NOW + SESSION_TTL + 1)).toBeNull();
    await logout(t.db, created.token);
    expect(await sessionUser(t.db, created.token, NOW)).toBeNull();
  });
});

describe('login', () => {
  it('aceita a senha certa e recusa a errada sem revelar qual campo falhou', async () => {
    await register(t.db, input, NOW);
    expect('token' in (await login(t.db, { email: input.email, senha: input.senha }, '1.1.1.1', NOW))).toBe(true);
    expect(await login(t.db, { email: input.email, senha: 'errada' }, '1.1.1.1', NOW)).toEqual({ error: 'credenciais_invalidas' });
    expect(await login(t.db, { email: 'outro@exemplo.test', senha: 'x' }, '1.1.1.1', NOW)).toEqual({ error: 'credenciais_invalidas' });
  });

  it('bloqueia depois de 5 falhas, inclusive com a senha certa, e libera após a janela', async () => {
    await register(t.db, input, NOW);
    for (let i = 0; i < 5; i += 1) await login(t.db, { email: input.email, senha: 'errada' }, '2.2.2.2', NOW + i);
    expect(await login(t.db, { email: input.email, senha: input.senha }, '2.2.2.2', NOW + 10)).toEqual({ error: 'muitas_tentativas' });
    expect('token' in (await login(t.db, { email: input.email, senha: input.senha }, '3.3.3.3', NOW + 10))).toBe(true);
    expect('token' in (await login(t.db, { email: input.email, senha: input.senha }, '2.2.2.2', NOW + 16 * 60_000))).toBe(true);
  });
});

describe('redefinição de senha', () => {
  it('envia o link por e-mail e o token vale uma única vez, derrubando as sessões antigas', async () => {
    const created = await register(t.db, input, NOW);
    if (!('token' in created)) throw new Error('cadastro falhou');
    const sent: Mail[] = [];
    expect(await requestReset(t.db, t.env, input.email, NOW, async (m) => (sent.push(m), true))).toBe(true);
    expect(sent[0]?.to).toBe(input.email);
    const token = /token=([\w-]+)/.exec(sent[0]?.text ?? '')?.[1] ?? '';
    expect(token.length).toBeGreaterThan(20);

    expect(await resetPassword(t.db, { token, senha: 'nova-senha-123' }, NOW + 1000)).toBe('ok');
    expect(await resetPassword(t.db, { token, senha: 'outra-senha-123' }, NOW + 2000)).toBe('token_invalido');
    expect(await sessionUser(t.db, created.token, NOW + 3000)).toBeNull();
    expect('token' in (await login(t.db, { email: input.email, senha: 'nova-senha-123' }, '4.4.4.4', NOW + 4000))).toBe(true);
  });

  it('o e-mail sai no idioma escolhido e, sem escolha, em inglês', async () => {
    await register(t.db, input, NOW);
    const sent: Mail[] = [];
    for (const lingua of [undefined, 'pt', 'es']) await requestReset(t.db, t.env, input.email, NOW, async (m) => (sent.push(m), true), lingua);
    expect(sent.map((m) => m.subject)).toEqual(['Reset your Crenvo password', 'Redefinir sua senha do Crenvo', 'Restablece tu contraseña de Crenvo']);
  });

  it('o token expira em 1 hora e e-mail desconhecido não gera envio nem erro', async () => {
    await register(t.db, input, NOW);
    const sent: Mail[] = [];
    expect(await requestReset(t.db, t.env, 'ninguem@exemplo.test', NOW, async (m) => (sent.push(m), true))).toBe(true);
    expect(sent).toHaveLength(0);
    await requestReset(t.db, t.env, input.email, NOW, async (m) => (sent.push(m), true));
    const token = /token=([\w-]+)/.exec(sent[0]?.text ?? '')?.[1] ?? '';
    expect(await resetPassword(t.db, { token, senha: 'nova-senha-123' }, NOW + 61 * 60_000)).toBe('token_invalido');
  });
});
