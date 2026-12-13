import { expect, test } from '@playwright/test';
import { SEGUNDO_CLIENTE } from './dados.mjs';
import { BASE, PUBLICADOS, criarConta, trocarCliente, vigiar } from './helpers';
import { PAGINA, dispararCron } from './seed.mjs';

test.describe('uso: brief, edição, grade, agulha, mural e histórico', () => {
  test('brief gera texto e hashtags, vai para a grade com horário editável e aparece na escaleta', async ({ page }) => {
    const request = page.request;
    await criarConta(request, { negocio: 'Doceria Fluxo' });
    const vigia = vigiar(page);
    await page.goto('/escaleta.html');
    await expect(page.getByText('Falta conectar a Página.')).toBeVisible();
    await page.getByRole('link', { name: 'Conectar' }).click();
    await page.getByLabel('ID da Página').fill(PAGINA.pageId);
    await page.getByLabel('Token de acesso da Página').fill('token-recusado-pela-meta-000000');
    const vigiaRecusa = page.waitForResponse((r) => r.url().endsWith('/canal') && r.status() === 422);
    await page.getByRole('button', { name: 'Conectar', exact: true }).click();
    await vigiaRecusa;
    await expect(page.locator('#canal-erro')).toContainText('expirou');
    await page.getByLabel('Token de acesso da Página').fill(PAGINA.token);
    await page.getByRole('button', { name: 'Conectar', exact: true }).click();
    await expect(page.locator('#d-instagram')).toHaveText('@trigoebrasa');
    vigia.erros.length = 0; // o 422 da recusa aparece no console do navegador
    await page.goto('/brief.html');
    await page.getByRole('button', { name: 'Gerar texto e hashtags' }).click();
    await expect(page.getByText('Conte um pouco mais')).toBeVisible();

    await page.locator('#brief').fill('Promoção de brigadeiro gourmet, 6 por R$ 15, só hoje até as 18h');
    await page.getByRole('button', { name: 'Gerar texto e hashtags' }).click();
    await expect(page.getByRole('heading', { name: 'Revise e escolha o horário' })).toBeVisible({ timeout: 15_000 });
    await expect(page.locator('#br-texto')).not.toHaveValue('');
    await expect(page.locator('#br-dia')).toBeVisible();
    await expect(page.locator('#br-canal')).toBeVisible();

    await page.locator('#br-titulo').fill('Brigadeiro 6 por R$ 15');
    await page.locator('#br-nova').fill('doce');
    await page.getByRole('button', { name: 'Adicionar' }).click();
    await expect(page.locator('.chip', { hasText: '#doce' })).toBeVisible();

    await expect(page.getByRole('button', { name: 'Colocar na grade' })).toBeDisabled();
    await expect(page.getByText('O Instagram exige uma imagem.')).toBeVisible();
    await page.locator('#br-canal').click();
    await page.locator('[data-selecao-lista] [role=option][data-valor="fb"]').click();
    await page.getByRole('button', { name: 'Colocar na grade' }).click();
    await expect(page.locator('.sucesso .status--grade')).toBeVisible();

    await page.goto('/escaleta.html');
    const faixa = page.locator('.faixa', { hasText: 'Brigadeiro 6 por R$ 15' });
    await expect(faixa).toBeVisible();
    await expect(faixa.locator('.trecho')).not.toBeEmpty();
    expect(vigia.erros).toEqual([]);
    expect(vigia.externas).toEqual([]);
  });

  test('validação do editor: texto vazio, acima de 500 caracteres e horário com menos de 60 min do vizinho', async ({ page }) => {
    const request = page.request;
    await criarConta(request, { semear: true });
    await page.goto('/escaleta.html');
    await page.locator('.faixa__abrir', { hasText: '10 pães por R$ 12' }).click();
    await page.locator('#ed-texto').fill('');
    await page.getByRole('button', { name: 'Salvar alterações' }).click();
    await expect(page.locator('#ed-texto')).toHaveAttribute('aria-invalid', 'true');
    await page.locator('#ed-texto').fill('x'.repeat(501));
    await expect(page.locator('#ed-cont')).toHaveClass(/estouro/);
    await page.getByRole('button', { name: 'Salvar alterações' }).click();
    await expect(page.locator('#ed-texto')).toHaveAttribute('aria-invalid', 'true');
    await page.locator('#ed-texto').fill('Texto curto e válido para a vitrine.');
    await page.locator('#ed-hora').click();
    await page.locator('[data-selecao-lista] [role=option][data-valor="17:00"]').click();
    await page.getByRole('button', { name: 'Salvar alterações' }).click();
    await expect(page.getByText(/Já existe um post às 17:00/)).toBeVisible();
  });

  test('editar dia, horário e canal na gaveta e salvar; excluir pede confirmação no modal do sistema', async ({ page }) => {
    const request = page.request;
    await criarConta(request, { semear: true });
    await page.goto('/escaleta.html');
    await page.locator('.faixa__abrir', { hasText: '10 pães por R$ 12' }).click();
    await page.locator('#ed-hora').click();
    await page.locator('[data-selecao-lista] [role=option][data-valor="16:00"]').click();
    await page.locator('#ed-canal').click();
    await page.locator('[data-selecao-lista] [role=option]').nth(1).click();
    await page.getByRole('button', { name: 'Salvar alterações' }).click();
    await expect(page.locator('.slot[data-hora="16:00"] .faixa', { hasText: '10 pães' })).toBeVisible();

    await page.locator('.faixa__abrir', { hasText: '10 pães por R$ 12' }).click();
    await page.locator('#p-mais').click();
    await page.getByRole('menuitem', { name: /Excluir post/ }).click();
    const modal = page.getByRole('alertdialog');
    await expect(modal).toBeVisible();
    await modal.getByRole('button', { name: 'Cancelar' }).click();
    await expect(page.locator('.faixa', { hasText: '10 pães' })).toBeVisible();
    await page.locator('#p-mais').click();
    await page.getByRole('menuitem', { name: /Excluir post/ }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Excluir post' }).click();
    await expect(page.locator('.faixa', { hasText: '10 pães' })).toHaveCount(0);
  });

  test('no horário o post sai pela API da Meta, vira No ar na tela e vai para o mural; falha tem retentativa', async ({ page }) => {
    const request = page.request;
    await criarConta(request, { semear: true });
    await page.goto('/escaleta.html');
    await expect(page.locator('.faixa[data-status="falha"]')).toHaveCount(1);
    await page.locator('[data-retentar]').click();
    await expect(page.locator('.faixa[data-status="falha"]')).toHaveCount(0);

    await dispararCron(request, BASE, '15:30');
    // A aba relê o estado ao voltar a ficar visível (e a cada 20 s).
    await expect(async () => {
      await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
      await expect(page.locator('.slot .faixa[data-status="no-ar"]', { hasText: '10 pães' })).toBeVisible({ timeout: 1500 });
    }).toPass({ timeout: 15_000 });
    const enviados = (await (await request.get(PUBLICADOS)).json()) as Array<{ edge: string; body: string }>;
    expect(enviados.some((e) => e.edge === 'media_publish')).toBe(true);

    await page.goto('/mural.html');
    const cartao = page.locator('.folha-post', { hasText: '10 pães franceses' });
    await expect(cartao.getByRole('link', { name: 'Ver publicação' })).toHaveAttribute('href', /instagram\.com/);
    await page.locator('#q').fill('zzz-nada');
    await expect(page.getByText('Nenhum post encontrado')).toBeVisible();

    await page.goto('/conta.html');
    await expect(page.locator('#atividade li').first()).toBeVisible();
    await page.locator('#mais-canal').click();
    await page.getByRole('menuitem', { name: /Desconectar/ }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Desconectar' }).click();
    await expect(page.getByLabel('ID da Página')).toBeVisible();
  });

  test('busca, combobox de status, chips, gaveta integrada e troca de cliente', async ({ page }) => {
    const request = page.request;
    await criarConta(request, { semear: true });
    await page.goto('/escaleta.html');
    await expect(page.getByRole('link', { name: 'Novo post' })).toBeVisible();
    await trocarCliente(page, SEGUNDO_CLIENTE);
    await expect(page.getByRole('heading', { name: 'Sua escaleta está vazia' })).toBeVisible();
    await expect(page.locator('#gaveta-lista')).toHaveCount(0);
    await trocarCliente(page, 'Padaria Trigo & Brasa');

    // Gaveta integrada nasce colapsada; abre pelo toggle e o rascunho abre o drawer
    await expect(page.locator('#gaveta-toggle')).toHaveAttribute('aria-expanded', 'false');
    await page.locator('#gaveta-toggle').click();
    await page.locator('.slot--gaveta .faixa__abrir').first().click();
    await expect(page.locator('#painel')).toHaveClass(/aberto/);
    await page.keyboard.press('Escape');
    await expect(page.locator('#painel')).not.toHaveClass(/aberto/);

    // Busca com chip removível
    await page.locator('#q').fill('zzz-sem-resultado');
    await expect(page.locator('.faixa:visible')).toHaveCount(0);
    await page.locator('[data-limpar-busca]').click();
    await expect(page.locator('#q')).toHaveValue('');

    // KPI clicável de exceção filtra para Falhou e cria chip removível
    await page.locator('[data-ir-falha]').click();
    await expect(page.locator('.faixa:visible[data-status="falha"]')).toHaveCount(1);
    await expect(page.locator('.faixa:visible[data-status="grade"]')).toHaveCount(0);
    await page.locator('[data-limpar-filtro]').click();

    // Combobox próprio de status
    await page.locator('#filtro-status').click();
    await page.getByRole('menuitemradio', { name: /^No ar/ }).click();
    await expect(page.locator('.faixa:visible[data-status="grade"]')).toHaveCount(0);
    await expect(page.locator('[data-limpar-filtro]')).toContainText('No ar');
    await page.locator('[data-limpar-filtro]').click();

    await page.locator('.mast .cliente').click();
    await page.getByRole('menuitemradio', { name: /Novo cliente/ }).or(page.getByRole('menuitem', { name: /Novo cliente/ })).click();
    await page.getByRole('dialog').getByLabel('Nome do negócio').fill('Oficina do Zé com um nome bem comprido para testar o corte');
    await page.getByRole('dialog').getByRole('button', { name: 'Criar cliente' }).click();
    await expect(page.locator('.mast .cliente')).toContainText('Oficina do Zé');
  });

  test('foto do celular é reduzida no navegador e anexada ao post', async ({ page }) => {
    const request = page.request;
    await criarConta(request, { negocio: 'Loja Foto' });
    await page.goto('/brief.html');
    await page.locator('#brief').fill('Chegou coleção nova de verão, venha conferir hoje');
    await page.getByRole('button', { name: 'Gerar texto e hashtags' }).click();
    await expect(page.getByRole('heading', { name: 'Revise e escolha o horário' })).toBeVisible({ timeout: 15_000 });
    const grande = await page.evaluate(async () => {
      const c = document.createElement('canvas');
      c.width = 3000; c.height = 2000;
      const g = c.getContext('2d')!;
      for (let i = 0; i < 4000; i += 1) { g.fillStyle = `hsl(${i % 360} 80% ${20 + (i % 60)}%)`; g.fillRect((i * 37) % 3000, (i * 53) % 2000, 60, 60); }
      const blob: Blob = await new Promise((r) => c.toBlob((b) => r(b!), 'image/png'));
      return Array.from(new Uint8Array(await blob.arrayBuffer()));
    });
    await page.locator('#br-arquivo').setInputFiles({ name: 'foto.png', mimeType: 'image/png', buffer: Buffer.from(grande) });
    await expect(page.locator('.anexo__mini')).toBeVisible();
    await page.getByRole('button', { name: 'Salvar na gaveta' }).click();
    await expect(page.locator('.sucesso .status--gaveta')).toBeVisible();
    const lista = await (await request.get('/api/clientes')).json();
    const estado = await (await request.get(`/api/clientes/${lista.clientes[0].id}/estado`)).json();
    expect(estado.posts[0].imagem).toBeTruthy();
  });

  test('conta: exporta CSV e JSON e exclui a conta com confirmação', async ({ page }) => {
    const request = page.request;
    await criarConta(request, { negocio: 'Loja Conta' });
    await page.goto('/conta.html');
    const [csv] = await Promise.all([page.waitForEvent('download'), page.locator('#csv').click()]);
    expect(csv.suggestedFilename()).toBe('tavri-escaleta.csv');
    const [json] = await Promise.all([page.waitForEvent('download'), page.locator('#json').click()]);
    expect(json.suggestedFilename()).toBe('tavri-escaleta.json');

    await page.locator('#mais').click();
    await page.getByRole('menuitem', { name: /Excluir conta/ }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Cancelar' }).click();
    await page.locator('#mais').click();
    await page.getByRole('menuitem', { name: /Excluir conta/ }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Excluir conta' }).click();
    await expect(page).toHaveURL(/\/($|index)/);
    expect((await request.get('/api/clientes')).status()).toBe(401);
  });
});
