import { expect, test } from '@playwright/test';
import { LARGURAS, criarConta, semOverflow, vigiar } from './helpers';

const PUBLICAS = ['/', '/login.html', '/registro.html', '/recuperar.html', '/nova-senha.html', '/privacidade.html'];
const DO_APP = ['/agenda.html', '/brief.html', '/publicados.html', '/conta.html'];

test.describe('landing, barra superior e camadas', () => {
  test('landing segue a ordem: hero, passos, teste, revisão, perguntas e rodapé; a prévia avança', async ({ page }) => {
    await page.goto('/');
    const ordem = await page.evaluate(() => [...document.querySelectorAll('main > section, body > footer')].map((e) => e.id || e.className));
    expect(ordem).toEqual(['hero', 'fluxo', 'experimentar', 'limites', 'perguntas', 'rodape-site']);
    await expect(page.locator('.post-previa')).toBeVisible();
    await expect(page.locator('.linha-dia__item')).toHaveCount(3);
    await expect(page.locator('#demo-status')).toHaveText('Rascunho');
    await page.locator('#demo-avancar').click();
    await expect(page.locator('#demo-status')).toHaveText('Agendado');
    await page.locator('#demo-avancar').click();
    await expect(page.locator('#demo-status')).toHaveText('Publicado');
  });

  test('destinos na barra superior, Conta só no menu do avatar, sem sidebar nem barra inferior', async ({ page }) => {
    await criarConta(page.request, { semear: true });
    for (const largura of [390, 1280]) {
      await page.setViewportSize({ width: largura, height: 844 });
      await page.goto('/agenda.html');
      await expect(page.locator('.cab__nav a')).toHaveText(['Agenda', 'Novo post', 'Publicados']);
      await expect(page.locator('aside, .sidebar, .nav-mobile')).toHaveCount(0);
      expect((await page.locator('#cabecalho').boundingBox())?.y).toBe(0);
    }
    await page.getByRole('button', { name: 'Menu da conta' }).click();
    await page.getByRole('menuitem', { name: 'Conta e uso' }).click();
    await expect(page).toHaveURL(/\/conta/);
  });

  test('drawer e modal travam o body, rolam num só lugar e devolvem o foco', async ({ page }) => {
    await criarConta(page.request, { semear: true });
    await page.goto('/agenda.html');
    const gatilho = page.locator('.bloco__abrir', { hasText: '10 pães' });
    await gatilho.click();
    await expect(page.locator('body')).toHaveClass(/travado/);
    expect(await page.locator('body').evaluate((b) => getComputedStyle(b).overflow)).toBe('hidden');
    const rolagens = await page.locator('#painel').evaluate((painel) => [...painel.querySelectorAll('*')].filter((e) => getComputedStyle(e).overflowY === 'auto' && e.scrollHeight > e.clientHeight).map((e) => e.className));
    expect(rolagens).toEqual(['painel__corpo']);
    await page.locator('#p-fechar').click();
    await expect(page.locator('body')).not.toHaveClass(/travado/);
    await expect(gatilho).toBeFocused();
  });

  test('sem cliente, a tela oferece o cadastro', async ({ page }) => {
    await criarConta(page.request);
    await page.route('**/api/clientes', async (rota) => {
      const resposta = await rota.fetch();
      await rota.fulfill({ response: resposta, json: { ...(await resposta.json()), clientes: [] } });
    });
    await page.goto('/agenda.html');
    await page.getByRole('button', { name: 'Novo cliente' }).click();
    await expect(page.getByRole('dialog').getByLabel('Nome do negócio')).toBeFocused();
  });

  test('falha de rede mantém a sessão e oferece Tentar novamente', async ({ page }) => {
    await criarConta(page.request);
    await page.route('**/estado', (rota) => rota.abort());
    await page.goto('/agenda.html');
    await expect(page.getByRole('button', { name: 'Tentar novamente' })).toBeVisible();
    await expect(page).toHaveURL(/\/agenda/);
    await page.unroute('**/estado');
    await page.getByRole('button', { name: 'Tentar novamente' }).click();
    await expect(page.locator('.inicio-guia')).toBeVisible();
  });

  test('conta em três abas: canal por padrão, teclado e link do canal', async ({ page }) => {
    await criarConta(page.request, { semear: true });
    await page.goto('/conta.html#canal');
    const abas = page.getByRole('tab');
    await expect(abas).toHaveText(['Canal e uso', 'Marca e clientes', 'Atividade e preferências']);
    await expect(abas.nth(0)).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByRole('tabpanel')).toHaveCount(1);
    await abas.nth(0).press('ArrowRight');
    await expect(abas.nth(1)).toBeFocused();
    await expect(page.locator('#clientes')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Novo cliente' })).toBeVisible();
    await page.locator('.cab__canal').click();
    await expect(page.locator('#canal')).toBeVisible();
  });

  test('idioma do post segue a interface e pode ser trocado; o servidor recusa outros', async ({ page }) => {
    await criarConta(page.request, { semear: true });
    await page.goto('/brief.html');
    await expect(page.getByRole('radio', { name: 'Português (Brasil)' })).toBeChecked();
    await page.getByRole('radio', { name: 'Español' }).check();
    await page.locator('#brief').fill('Pão francês quente no balcão hoje à tarde');
    const pedido = page.waitForRequest('**/gerar');
    await page.locator('#gerar').click();
    expect((await pedido).postDataJSON().idioma).toBe('es');
    const { clientes } = await (await page.request.get('/api/clientes')).json();
    const recusa = await page.request.post(`/api/clientes/${clientes[0].id}/gerar`, { data: { brief: 'um brief qualquer bem longo', idioma: 'fr' } });
    expect(recusa.status()).toBe(400);
  });

  test('em inglês, motivo aninhado e CSV saem traduzidos', async ({ page, context }) => {
    await context.addCookies([{ name: 'crenvo_lang', value: 'en', domain: '127.0.0.1', path: '/' }]);
    await criarConta(page.request, { semear: true });
    await page.goto('/agenda.html');
    await expect(page.locator('.motivo')).toHaveText('Meta refused the upload: Service temporarily unavailable');
    const { clientes } = await (await page.request.get('/api/clientes')).json();
    const csv = await (await page.request.get(`/api/clientes/${clientes[0].id}/exportar.csv`)).text();
    expect(csv).toContain('"date","time","status"');
    expect(csv).toContain('"Failed"');
    expect(csv).toContain('Pão de queijo recheado');
  });

  test('agenda, editor e landing no celular', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' }); // mede sem a escala da entrada do drawer
    await page.setViewportSize({ width: 390, height: 844 });
    for (const lingua of ['en', 'pt', 'es']) {
      await page.context().addCookies([{ name: 'crenvo_lang', value: lingua, domain: '127.0.0.1', path: '/' }]);
      await page.goto('/');
      const topos = await page.evaluate(() => ['.brand', '.idioma', '.topo-site__nav .link:not(.so-largo)', '.topo-site__nav .btn'].map((s) => {
        const r = document.querySelector(`.topo-site ${s}`)!.getBoundingClientRect();
        return { meio: Math.round(r.top + r.height / 2), direita: r.right };
      }));
      expect(new Set(topos.map((t) => t.meio)).size, `navbar em uma linha (${lingua})`).toBe(1);
      expect(Math.max(...topos.map((t) => t.direita))).toBeLessThanOrEqual(390);
    }
    await page.context().addCookies([{ name: 'crenvo_lang', value: 'pt', domain: '127.0.0.1', path: '/' }]);
    await criarConta(page.request, { semear: true });
    await page.goto('/agenda.html');
    const falhou = page.locator('.bloco[data-status="falha"]');
    const texto = (await falhou.locator('.bloco__abrir').boundingBox())!;
    const acao = (await falhou.locator('.bloco__acao').boundingBox())!;
    expect(acao.y).toBeGreaterThanOrEqual(texto.y + texto.height);
    expect(acao.height).toBeGreaterThanOrEqual(40);
    await page.locator('.bloco__abrir', { hasText: '10 pães' }).click();
    await expect(page.locator('.anexo__mini')).toBeVisible();
    const anexo = await page.locator('.anexo > :visible').evaluateAll((els) => els.filter((e) => !e.classList.contains('visually-hidden')).map((e) => {
      const r = e.getBoundingClientRect();
      return { meio: Math.round(r.top + r.height / 2), w: r.width, h: r.height, botao: e.tagName === 'BUTTON' };
    }));
    expect(anexo).toHaveLength(4);
    for (const item of anexo) expect(Math.abs(item.meio - anexo[0]!.meio)).toBeLessThanOrEqual(1);
    for (const botao of anexo.filter((a) => a.botao)) expect(Math.min(botao.w, botao.h)).toBeGreaterThanOrEqual(44);
    for (const id of ['#ed-dia', '#ed-hora']) expect((await page.locator(id).boundingBox())!.height).toBeLessThanOrEqual(46);
  });

  test('hashtags da prévia no tema escuro têm contraste de 4,5:1', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto('/');
    const razao = await page.locator('#demo-tags').evaluate((tags) => {
      const luz = (cor: string) => {
        const [r, g, b] = cor.match(/[\d.]+/g)!.slice(0, 3).map((v) => Number(v) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
        return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
      };
      const [a, b] = [luz(getComputedStyle(tags).color), luz(getComputedStyle(tags.closest('.post-previa')!).backgroundColor)];
      return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    });
    expect(razao).toBeGreaterThanOrEqual(4.5);
  });

  test('movimento reduzido: o estado final aparece na hora', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await page.locator('#demo-avancar').click();
    const duracao = await page.locator('#demo-slot').evaluate((e) => parseFloat(getComputedStyle(e).animationDuration));
    expect(duracao).toBeLessThan(0.001);
  });
});

test.describe('três idiomas', () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test('sem preferência a interface abre em inglês e a escolha persiste', async ({ page }) => {
    await page.goto('/login.html');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
    await page.locator('.idioma').click();
    await page.getByRole('menuitemradio', { name: 'Español' }).click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'es');
    await page.goto('/registro.html');
    await expect(page.locator('html')).toHaveAttribute('lang', 'es');
    await page.locator('.idioma').click();
    await page.getByRole('menuitemradio', { name: 'Português' }).click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'pt-BR');
    await expect(page.getByRole('heading', { name: 'Criar conta' })).toBeVisible();
  });

  for (const lingua of ['en', 'pt', 'es']) {
    test(`sem rolagem lateral em ${lingua} nas cinco larguras`, async ({ page, context }) => {
      test.setTimeout(120_000);
      await context.addCookies([{ name: 'crenvo_lang', value: lingua, domain: '127.0.0.1', path: '/' }]);
      await criarConta(page.request, { semear: true });
      const vigia = vigiar(page);
      for (const largura of LARGURAS) {
        await page.setViewportSize({ width: largura, height: 844 });
        for (const url of [...PUBLICAS, ...DO_APP]) {
          await page.goto(url);
          await page.waitForLoadState('networkidle');
          expect(await semOverflow(page), `${lingua} ${largura} ${url}`).toBe(true);
        }
      }
      expect(vigia.erros).toEqual([]);
    });
  }
});
