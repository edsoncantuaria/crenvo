import { expect, type APIRequestContext, type Page } from '@playwright/test';

export const MAILS = 'http://127.0.0.1:28793/_mails';
export const SENHA = 'senha-e2e-1234';
export const LARGURAS = [390, 768, 1366, 1440] as const;

let contador = 0;
export const novoEmail = (): string => `e2e-${Date.now()}-${(contador += 1)}@exemplo.test`;

/** Cria a conta pela API (o `request` guarda o cookie) e, se pedido, carrega os clientes de demonstração. */
export async function criarConta(request: APIRequestContext, opcoes: { demo?: boolean; negocio?: string } = {}): Promise<string> {
  const email = novoEmail();
  const res = await request.post('/api/auth/registrar', { data: { negocio: opcoes.negocio ?? 'Loja E2E', email, senha: SENHA } });
  expect(res.status()).toBe(201);
  if (opcoes.demo) expect((await request.post('/api/conta/demo')).status()).toBe(201);
  return email;
}

/** Escolhe um cliente pelo nome (menu do topo) e espera a escaleta dele. */
export async function trocarCliente(page: Page, nome: string): Promise<void> {
  await page.locator('.mast .cliente').click();
  await page.getByRole('menuitemradio', { name: nome }).click();
  await expect(page.locator('.mast .cliente')).toContainText(nome);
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
