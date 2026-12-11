import { expect, test } from '@playwright/test';
import { MAILS, SENHA, novoEmail } from './helpers';

test.describe('entrada, cadastro e recuperação de senha', () => {
  test('cria a conta pela tela, entra na escaleta vazia e sai; telas do app exigem sessão', async ({ page }) => {
    await page.goto('/escaleta.html');
    await expect(page).toHaveURL(/\/login\?proximo=/);

    await page.goto('/registro.html');
    await page.getByLabel('Nome do negócio').fill('Doceria Bela Vista');
    await page.getByLabel('E-mail').fill(novoEmail());
    await page.getByLabel('Senha', { exact: true }).fill(SENHA);
    await page.getByRole('checkbox').check();
    await page.getByRole('button', { name: 'Criar minha escaleta' }).click();
    await expect(page).toHaveURL(/\/escaleta/);
    await expect(page.getByRole('heading', { name: 'Sua escaleta está vazia' })).toBeVisible();
    await expect(page.locator('.mast .cliente')).toContainText('Doceria Bela Vista');

    await page.goto('/conta.html');
    await page.getByRole('button', { name: 'Sair da conta' }).click();
    await expect(page).toHaveURL(/\/login/);
    await page.goto('/mural.html');
    await expect(page).toHaveURL(/\/login\?proximo=/);
  });

  test('valida no cliente e no servidor: senha curta, e-mail repetido, senha errada', async ({ page, request }) => {
    const email = novoEmail();
    await request.post('/api/auth/registrar', { data: { negocio: 'Loja Repetida', email, senha: SENHA } });
    await page.goto('/registro.html');
    await page.getByRole('button', { name: 'Criar minha escaleta' }).click();
    await expect(page.getByText('Diga o nome do negócio.')).toBeVisible();
    await expect(page.getByText('Use pelo menos 8 caracteres.')).toBeVisible();
    await page.getByLabel('Nome do negócio').fill('Loja Repetida');
    await page.getByLabel('E-mail').fill(email);
    await page.getByLabel('Senha', { exact: true }).fill(SENHA);
    await page.getByRole('checkbox').check();
    await page.getByRole('button', { name: 'Criar minha escaleta' }).click();
    await expect(page.getByText('Já existe uma conta com esse e-mail.')).toBeVisible();

    await page.goto('/login.html');
    await page.getByLabel('E-mail').fill(email);
    await page.getByLabel('Senha', { exact: true }).fill('senha-errada-1');
    await page.getByRole('button', { name: 'Abrir minha escaleta' }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'E-mail ou senha não conferem' })).toBeVisible();
  });

  test('recuperação: o e-mail chega por SMTP, o link vale uma vez e a senha nova entra', async ({ page, request }) => {
    const email = novoEmail();
    await request.post('/api/auth/registrar', { data: { negocio: 'Loja da Senha', email, senha: SENHA } });
    await page.goto('/recuperar.html');
    await page.getByLabel('E-mail da conta').fill(email);
    await page.getByRole('button', { name: 'Enviar link' }).click();
    await expect(page.getByText('Se houver uma conta com esse e-mail')).toBeVisible();

    const mails = (await (await request.get(MAILS)).json()) as Array<{ to: string; text: string }>;
    const mail = mails.filter((m) => m.to.includes(email)).at(-1);
    const link = /http:\/\/[^\s]+nova-senha\.html\?token=[\w-]+/.exec(mail?.text ?? '')?.[0];
    expect(link).toBeTruthy();

    await page.goto(link ?? '');
    await page.getByLabel('Nova senha').fill('outra-senha-9876');
    await page.getByLabel('Repita a senha').fill('outra-senha-9876');
    await page.getByRole('button', { name: 'Salvar senha' }).click();
    await expect(page.getByText('Senha atualizada.')).toBeVisible();

    await page.goto(link ?? '');
    await page.getByLabel('Nova senha').fill('mais-uma-senha-1');
    await page.getByLabel('Repita a senha').fill('mais-uma-senha-1');
    await page.getByRole('button', { name: 'Salvar senha' }).click();
    await expect(page.getByText('Este link expirou ou já foi usado.')).toBeVisible();

    await page.goto('/login.html');
    await page.getByLabel('E-mail').fill(email);
    await page.getByLabel('Senha', { exact: true }).fill('outra-senha-9876');
    await page.getByRole('button', { name: 'Abrir minha escaleta' }).click();
    await expect(page).toHaveURL(/\/escaleta/);
  });
});
