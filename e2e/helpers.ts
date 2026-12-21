import { expect, type APIRequestContext, type Page } from '@playwright/test';
import { NEGOCIO } from './dados.mjs';
import { seed } from './seed.mjs';

export const BASE = 'http://127.0.0.1:47611';
export const PERSIST = '.wrangler/e2e';
export const PUBLICADOS = 'http://127.0.0.1:47613/_publicados';

export const MAILS = 'http://127.0.0.1:47613/_mails';
export const SENHA = 'senha-e2e-1234';
export const LARGURAS = [390, 768, 1366, 1440] as const;

let contador = 0;
export const novoEmail = (): string => `e2e-${Date.now()}-${(contador += 1)}@exemplo.test`;

/** Cria a conta pela API (o `request` guarda o cookie) e, se pedido, já com canal conectado e agenda cheia. */
export async function criarConta(request: APIRequestContext, opcoes: { semear?: boolean; negocio?: string } = {}): Promise<string> {
  const email = novoEmail();
  const negocio = opcoes.negocio ?? (opcoes.semear ? NEGOCIO : 'Loja E2E');
  const res = await request.post('/api/auth/registrar', { data: { negocio, email, senha: SENHA } });
  expect(res.status()).toBe(201);
  if (opcoes.semear) await seed(request, BASE, PERSIST);
  return email;
}

/** Escolhe um cliente pelo nome (menu da barra lateral ou topo mobile) e espera a agenda dele. */
export async function trocarCliente(page: Page, nome: string): Promise<void> {
  const seletor = page.locator('.sb-cliente:visible').first();
  await seletor.click();
  await page.getByRole('menuitemradio', { name: nome }).click();
  await expect(page.locator('.sb-cliente:visible').first()).toContainText(nome);
}

export const semOverflow = async (page: Page): Promise<boolean> =>
  page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);

/** Junta erros de console e requisições a outros hosts durante o teste. */
export function vigiar(page: Page): { erros: string[]; externas: string[] } {
  const saida = { erros: [] as string[], externas: [] as string[] };
  page.on('console', (m) => { if (m.type() === 'error') saida.erros.push(m.text()); });
  page.on('pageerror', (e) => saida.erros.push(e.message));
  page.on('request', (r) => { const u = new URL(r.url()); if (!['127.0.0.1', 'localhost'].includes(u.hostname) && u.protocol.startsWith('http')) saida.externas.push(r.url()); });
  return saida;
}
