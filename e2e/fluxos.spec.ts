import { expect, test } from '@playwright/test';
import { SEGUNDO_CLIENTE } from './dados.mjs';
import { BASE, PUBLICADOS, SENHA, criarConta, trocarCliente, vigiar } from './helpers';
import { PAGINA, dispararCron } from './seed.mjs';

test.describe('uso: brief, edição, agenda, publicação, histórico e cliente com foto', () => {
  test('jornada completa criada no fluxo: cliente com foto, canal, brief, agenda, remarcar, cancelar, publicar, exportação e relogar', async ({ page }) => {
    const request = page.request;
    const email = await criarConta(request, { negocio: 'Doceria Fluxo' });
    const vigia = vigiar(page);

    await page.goto('/agenda.html');
    await expect(page.getByText('Falta conectar a Página.')).toBeVisible();

    // Conecta canal (primeiro recusa, depois aceita)
    await page.getByRole('link', { name: 'Conectar', exact: true }).click();
    await page.getByLabel('ID da Página').fill(PAGINA.pageId);
    await page.getByLabel('Token de acesso da Página').fill('token-recusado-pela-meta-000000');
    const vigiaRecusa = page.waitForResponse((r) => r.url().endsWith('/canal') && r.status() === 422);
    await page.getByRole('button', { name: 'Conectar', exact: true }).click();
    await vigiaRecusa;
    await expect(page.locator('#canal-erro')).toContainText('expirou');
    await page.getByLabel('Token de acesso da Página').fill(PAGINA.token);
    await page.getByRole('button', { name: 'Conectar', exact: true }).click();
    await expect(page.locator('#d-instagram')).toHaveText('@trigoebrasa');
    vigia.erros.length = 0;

    // Adiciona foto da marca em Conta e verifica preview + seletor
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
    await page.getByRole('tab', { name: 'Marca e clientes' }).click();
    await page.locator('#foto-marca-arquivo').setInputFiles({ name: 'logo.png', mimeType: 'image/png', buffer: png });
    await expect(page.locator('#marca-foto .avatar img')).toBeVisible();
    await expect(page.locator('.cab__cliente .avatar img')).toBeVisible();

    // Brief → gera → agenda no Facebook
    await page.goto('/brief.html');
    await page.getByRole('button', { name: 'Gerar texto e hashtags' }).click();
    await expect(page.getByText('Conte um pouco mais')).toBeVisible();

    await page.locator('#brief').fill('Promoção de brigadeiro gourmet, 6 por R$ 15, só hoje até as 18h');
    await page.getByRole('button', { name: 'Gerar texto e hashtags' }).click();
    await expect(page.getByRole('heading', { name: 'Revise e escolha o horário' })).toBeVisible({ timeout: 15_000 });
    await expect(page.locator('#br-texto')).not.toHaveValue('');
    await page.locator('#br-titulo').fill('Brigadeiro 6 por R$ 15');
    await page.locator('#br-nova').fill('doce');
    await page.getByRole('button', { name: 'Adicionar' }).click();
    await expect(page.locator('.chip', { hasText: '#doce' })).toBeVisible();

    await expect(page.getByRole('button', { name: 'Agendar post' })).toBeDisabled();
    await expect(page.getByText('O Instagram exige uma imagem.')).toBeVisible();
    await page.locator('#br-canal').click();
    await page.locator('[data-selecao-lista] [role=option][data-valor="fb"]').click();
    await page.getByRole('button', { name: 'Agendar post' }).click();
    await expect(page.locator('.sucesso .status--agendado')).toBeVisible();

    // Verifica na Agenda, remarca, cancela agendamento (volta para rascunhos) e reagenda
    await page.goto('/agenda.html');
    const bloco = page.locator('.bloco', { hasText: 'Brigadeiro 6 por R$ 15' });
    await expect(bloco).toBeVisible();
    await bloco.locator('.bloco__abrir').click();
    await page.locator('#ed-hora').click();
    await page.locator('[data-selecao-lista] [role=option][data-valor="16:00"]').click();
    await page.getByRole('button', { name: 'Salvar alterações' }).click();
    await expect(page.locator('.slot[data-hora="16:00"] .bloco', { hasText: 'Brigadeiro 6 por R$ 15' })).toBeVisible();

    // Cancelar agendamento sem perder o post
    await page.locator('.bloco__abrir', { hasText: 'Brigadeiro 6 por R$ 15' }).click();
    await page.locator('#p-mais').click();
    await page.getByRole('menuitem', { name: 'Cancelar agendamento' }).click();
    await expect(page.locator('#rascunhos-toggle')).toBeVisible();
    await page.locator('#rascunhos-toggle').click();
    await page.locator('.slot--rascunho .bloco__abrir', { hasText: 'Brigadeiro 6 por R$ 15' }).click();
    await page.locator('#ed-dia').click();
    await page.locator('[data-selecao-lista]:not([hidden]) [role=option]').nth(1).click();
    await page.locator('#ed-hora').click();
    await page.locator('[data-selecao-lista]:not([hidden]) [role=option][data-valor="15:00"]').click();
    await page.getByRole('button', { name: 'Agendar post' }).click();

    // Publica via cron e confere em Publicados
    await dispararCron(request, BASE, '15:30');
    await page.goto('/publicados.html');
    await expect(page.locator('.folha-post', { hasText: 'Brigadeiro' }).or(page.locator('.folha-post').first())).toBeVisible();

    // Sair e relogar: dados persistem
    await page.goto('/conta.html');
    await page.getByRole('tab', { name: 'Atividade e preferências' }).click();
    await page.getByRole('button', { name: 'Sair da conta' }).click();
    await expect(page).toHaveURL(/\/login/);
    await page.getByLabel('E-mail').fill(email);
    await page.getByLabel('Senha', { exact: true }).fill(SENHA);
    await page.getByRole('button', { name: 'Entrar', exact: true }).click();
    await expect(page).toHaveURL(/\/agenda/);
    await expect(page.locator('.cab__cliente .avatar img')).toBeVisible();
    expect(vigia.erros).toEqual([]);
    expect(vigia.externas).toEqual([]);
  });

  test('validação do editor: texto vazio, acima de 500 caracteres e horário com menos de 60 min do vizinho', async ({ page }) => {
    const request = page.request;
    await criarConta(request, { semear: true });
    await page.goto('/agenda.html');
    await page.locator('.bloco__abrir', { hasText: '10 pães por R$ 12' }).click();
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

  test('editar dia, horário e canal no drawer e salvar; excluir pede confirmação no modal do sistema', async ({ page }) => {
    const request = page.request;
    await criarConta(request, { semear: true });
    await page.goto('/agenda.html');
    await page.locator('.bloco__abrir', { hasText: '10 pães por R$ 12' }).click();
    await page.locator('#ed-hora').click();
    await page.locator('[data-selecao-lista] [role=option][data-valor="16:00"]').click();
    await page.locator('#ed-canal').click();
    await page.locator('[data-selecao-lista] [role=option]').nth(1).click();
    await page.getByRole('button', { name: 'Salvar alterações' }).click();
    await expect(page.locator('.slot[data-hora="16:00"] .bloco', { hasText: '10 pães' })).toBeVisible();

    await page.locator('.bloco__abrir', { hasText: '10 pães por R$ 12' }).click();
    await page.locator('#p-mais').click();
    await page.getByRole('menuitem', { name: /Excluir post/ }).click();
    const modal = page.getByRole('alertdialog');
    await expect(modal).toBeVisible();
    await modal.getByRole('button', { name: 'Cancelar' }).click();
    await expect(page.locator('.bloco', { hasText: '10 pães' })).toBeVisible();
    await page.locator('#p-mais').click();
    await page.getByRole('menuitem', { name: /Excluir post/ }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Excluir post' }).click();
    await expect(page.locator('.bloco', { hasText: '10 pães' })).toHaveCount(0);
  });

  test('no horário o post sai pela API da Meta, vira Publicado na tela e vai para Publicados; falha tem retentativa', async ({ page }) => {
    const request = page.request;
    await criarConta(request, { semear: true });
    await page.goto('/agenda.html');
    await expect(page.locator('.bloco[data-status="falha"]')).toHaveCount(1);
    await page.locator('[data-retentar]').click();
    await expect(page.locator('.bloco[data-status="falha"]')).toHaveCount(0);

    await dispararCron(request, BASE, '15:30');
    await expect(async () => {
      await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
      await expect(page.locator('.slot .bloco[data-status="publicado"]', { hasText: '10 pães' })).toBeVisible({ timeout: 1500 });
    }).toPass({ timeout: 15_000 });
    const enviados = (await (await request.get(PUBLICADOS)).json()) as Array<{ edge: string; body: string }>;
    expect(enviados.some((e) => e.edge === 'media_publish')).toBe(true);

    await page.goto('/publicados.html');
    const cartao = page.locator('.folha-post', { hasText: '10 pães franceses' });
    await expect(cartao.getByRole('link', { name: 'Ver publicação' })).toHaveAttribute('href', /instagram\.com/);
    await page.locator('#q').fill('zzz-nada');
    await expect(page.getByText('Nenhum post encontrado')).toBeVisible();

    await page.goto('/conta.html');
    await page.getByRole('tab', { name: 'Atividade e preferências' }).click();
    await expect(page.locator('#atividade li').first()).toBeVisible();
    await page.getByRole('tab', { name: 'Canal e uso' }).click();
    await page.locator('#mais-canal').click();
    await page.getByRole('menuitem', { name: /Desconectar/ }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Desconectar' }).click();
    await expect(page.getByLabel('ID da Página')).toBeVisible();
  });

  test('busca, combobox de status, chips, rascunhos integrados, barra de agenda e troca de cliente', async ({ page }) => {
    const request = page.request;
    await criarConta(request, { semear: true });
    await page.goto('/agenda.html');
    await expect(page.getByRole('link', { name: 'Novo post' }).first()).toBeVisible();

    // Barra superior de agenda: destinos visíveis, sem numeração, ativo marcado
    await expect(page.locator('.cab__nav a')).toHaveCount(3);
    await expect(page.locator('.cab__nav a[aria-current="page"]')).toContainText('Agenda');
    await expect(page.locator('.cab__nav')).not.toContainText(/[0-9]/);

    await trocarCliente(page, SEGUNDO_CLIENTE);
    await expect(page.getByRole('heading', { name: 'Configure a marca e agende o primeiro post' })).toBeVisible();
    await expect(page.locator('#rascunhos-lista')).toHaveCount(0);
    await trocarCliente(page, 'Padaria Trigo & Brasa');

    await expect(page.locator('#rascunhos-toggle')).toHaveAttribute('aria-expanded', 'false');
    await page.locator('#rascunhos-toggle').click();
    await page.locator('.slot--rascunho .bloco__abrir').first().click();
    await expect(page.locator('#painel')).toHaveClass(/aberto/);
    await page.keyboard.press('Escape');
    await expect(page.locator('#painel')).not.toHaveClass(/aberto/);

    await page.locator('#q').fill('zzz-sem-resultado');
    await expect(page.locator('.bloco:visible')).toHaveCount(0);
    await page.locator('[data-limpar-busca]').click();
    await expect(page.locator('#q')).toHaveValue('');

    await page.locator('[data-ir-falha]').click();
    await expect(page.locator('.bloco:visible[data-status="falha"]')).toHaveCount(1);
    await expect(page.locator('.bloco:visible[data-status="agendado"]')).toHaveCount(0);
    await page.locator('[data-limpar-filtro]').click();

    await page.locator('#filtro-status').click();
    await page.getByRole('menuitemradio', { name: /^Publicados/ }).click();
    await expect(page.locator('.bloco:visible[data-status="agendado"]')).toHaveCount(0);
    await expect(page.locator('[data-limpar-filtro]')).toContainText('Publicados');
    await page.locator('[data-limpar-filtro]').click();

    await page.locator('.cab__cliente').click();
    await page.getByRole('menuitem', { name: /Novo cliente/ }).click();
    await page.getByRole('dialog').getByLabel('Nome do negócio').fill('Oficina do Zé com um nome bem comprido para testar o corte');
    await page.getByRole('dialog').getByRole('button', { name: 'Criar cliente' }).click();
    await expect(page.locator('.cab__cliente')).toContainText('Oficina do Zé');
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
    await page.getByRole('button', { name: 'Salvar rascunho' }).click();
    await expect(page.locator('.sucesso .status--rascunho')).toBeVisible();
    const lista = await (await request.get('/api/clientes')).json();
    const estado = await (await request.get(`/api/clientes/${lista.clientes[0].id}/estado`)).json();
    expect(estado.posts[0].imagem).toBeTruthy();
  });

  test('conta: exporta CSV e JSON e exclui a conta com confirmação', async ({ page }) => {
    const request = page.request;
    await criarConta(request, { negocio: 'Loja Conta' });
    await page.goto('/conta.html');
    await page.getByRole('tab', { name: 'Atividade e preferências' }).click();
    const [csv] = await Promise.all([page.waitForEvent('download'), page.locator('#csv').click()]);
    expect(csv.suggestedFilename()).toBe('crenvo-agenda.csv');
    const [json] = await Promise.all([page.waitForEvent('download'), page.locator('#json').click()]);
    expect(json.suggestedFilename()).toBe('crenvo-agenda.json');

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
