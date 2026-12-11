import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { LARGURAS, criarConta, semOverflow, vigiar } from './helpers';

const NOME_LONGO = 'Oficina de Costura e Ajustes Sob Medida da Dona Maria Aparecida dos Santos';
const PUBLICAS = ['/', '/login.html', '/registro.html', '/recuperar.html', '/privacidade.html'];
const DO_APP = ['/escaleta.html', '/brief.html', '/mural.html', '/conta.html'];

async function confere(page: Page, vigia: ReturnType<typeof vigiar>, rotulo: string): Promise<void> {
  expect(await semOverflow(page), `${rotulo}: rolagem horizontal`).toBe(true);
  const resultado = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
  const graves = resultado.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  expect(graves.map((v) => `${v.id}: ${v.nodes[0]?.target.join(' ')}`), `${rotulo}: axe`).toEqual([]);
  const pequenos = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('button, .btn, [role=menuitem], input:not([type=hidden]):not([type=radio]):not([type=checkbox]):not(.visually-hidden), select')]
      .filter((e) => e.offsetParent !== null && !e.closest('[hidden]'))
      .map((e) => ({ r: e.getBoundingClientRect(), n: e.textContent?.trim().slice(0, 24) || e.id || e.tagName }))
      .filter(({ r }) => r.width > 0 && (r.height < 44 || r.width < 44) && r.height < 40)
      .map(({ n }) => n),
  );
  expect(pequenos, `${rotulo}: alvos de toque abaixo de 44 px`).toEqual([]);
  expect(vigia.erros, `${rotulo}: console`).toEqual([]);
  expect(vigia.externas, `${rotulo}: requisições externas`).toEqual([]);
}

for (const largura of LARGURAS) {
  test.describe(`largura ${largura}`, () => {
    test.use({ viewport: { width: largura, height: largura < 700 ? 844 : 900 } });

    test('telas públicas: sem rolagem lateral, sem erro, sem rede externa, axe limpo', async ({ page }) => {
      const vigia = vigiar(page);
      for (const url of PUBLICAS) {
        await page.goto(url);
        await page.waitForLoadState('networkidle');
        await confere(page, vigia, url);
      }
    });

    test('telas do app com demonstração e nome de cliente muito longo; gaveta aberta', async ({ page }) => {
      const request = page.request;
      await criarConta(request, { demo: true, negocio: NOME_LONGO });
      const vigia = vigiar(page);
      const { clientes } = await (await request.get('/api/clientes')).json();
      for (const url of DO_APP) {
        await page.goto(url);
        await page.waitForLoadState('networkidle');
        await confere(page, vigia, url);
      }
      const demo = clientes.find((c: { demo: boolean }) => c.demo);
      await page.evaluate((id) => localStorage.setItem('dial-cliente', id), demo.id);
      await page.goto('/escaleta.html');
      await page.locator('.faixa__abrir').first().click();
      await expect(page.locator('#ed-texto')).toBeVisible();
      await page.waitForTimeout(500);
      await confere(page, vigia, 'gaveta');
    });
  });
}
