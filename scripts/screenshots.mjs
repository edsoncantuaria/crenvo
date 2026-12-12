/* Gera capturas/<tela>-<largura>.png nas quatro larguras, com servidor local próprio, dublês de provedores e relógio fixo.
   Também gera public/img/editor.png (1200x750), editor-390.png (390x760) e og.png (1200x630) a partir do app renomeado. */
import { spawn, execSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { NEGOCIO } from '../e2e/dados.mjs';
import { seed } from '../e2e/seed.mjs';
import { serverVars } from '../e2e/server-vars.mjs';

const PORT = 47611;
const BASE = `http://127.0.0.1:${PORT}`;
const LARGURAS = [390, 768, 1366, 1440];
const ALTURAS = { 390: 844, 768: 1024, 1366: 800, 1440: 900 };
const PERSIST = '.wrangler/shots';

execSync(`rm -rf ${PERSIST} && npx wrangler d1 migrations apply tavri-db --local --persist-to ${PERSIST}`, { stdio: 'ignore' });
const vars = serverVars(BASE).flatMap((v) => ['--var', v]);
const dubles = spawn('node', ['e2e/stub-server.mjs'], { stdio: 'ignore' });
const servidor = spawn('npx', ['wrangler', 'dev', '--local', '--port', String(PORT), '--persist-to', PERSIST, ...vars], { stdio: 'ignore', detached: true });

async function esperarServidor() {
  for (let i = 0; i < 120; i += 1) {
    try { if ((await fetch(`${BASE}/login.html`)).ok) return; } catch { /* ainda subindo */ }
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new Error('servidor não subiu');
}

async function esperarStub() {
  for (let i = 0; i < 60; i += 1) {
    try { if ((await fetch('http://127.0.0.1:47613/_health')).ok) return; } catch { /* ainda subindo */ }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error('stub não subiu');
}

async function capturar(page, nome, largura, opcoes = {}) {
  await page.waitForTimeout(1000);
  await page.screenshot({ path: `capturas/${nome}-${largura}.png`, fullPage: opcoes.fullPage ?? false });
}

/** Captura o editor aberto na escaleta em viewport específica. */
async function capturarEditor(page, largura, altura, caminho) {
  await page.goto(`${BASE}/escaleta.html`);
  await page.locator('.faixa').first().waitFor();
  await page.locator('.faixa__abrir', { hasText: '10 pães' }).click();
  await page.waitForTimeout(800);
  await page.setViewportSize({ width: largura, height: altura });
  await page.waitForTimeout(500);
  await page.screenshot({ path: caminho });
}

/** Captura o hero da landing para og.png (1200x630). */
async function capturarOg(page, caminho) {
  await page.goto(`${BASE}/`);
  await page.waitForTimeout(500);
  await page.setViewportSize({ width: 1200, height: 630 });
  await page.waitForTimeout(300);
  await page.screenshot({ path: caminho, clip: { x: 0, y: 0, width: 1200, height: 630 } });
}

async function publicas(browser, largura) {
  const ctx = await browser.newContext({ viewport: { width: largura, height: ALTURAS[largura] }, locale: 'pt-BR' });
  const page = await ctx.newPage();
  for (const [nome, url] of [['landing', '/'], ['login', '/login.html'], ['registro', '/registro.html'], ['recuperar', '/recuperar.html']]) {
    await page.goto(BASE + url);
    await capturar(page, nome, largura, { fullPage: nome === 'landing' });
    if (nome === 'landing') await capturar(page, 'inicio', largura);
  }
  await ctx.close();
}

async function app(browser, largura) {
  const ctx = await browser.newContext({ viewport: { width: largura, height: ALTURAS[largura] }, locale: 'pt-BR' });
  const email = `capturas-${largura}-${Date.now()}@exemplo.test`;
  const reg = await ctx.request.post(`${BASE}/api/auth/registrar`, { data: { negocio: NEGOCIO, email, senha: 'senha-capturas-1' } });
  if (reg.status() !== 201) throw new Error(`registro: ${reg.status()} ${await reg.text()}`);
  await seed(ctx.request, BASE, PERSIST);
  const page = await ctx.newPage();
  await page.goto(`${BASE}/escaleta.html`);
  await page.locator('.faixa').first().waitFor();
  await capturar(page, 'escaleta', largura);
  await page.locator('.faixa__abrir', { hasText: '10 pães' }).click();
  await page.waitForTimeout(600);
  await capturar(page, 'gaveta', largura);
  await page.keyboard.press('Escape');
  await page.goto(`${BASE}/brief.html`);
  await page.locator('#brief').fill('Promoção de pão de queijo: 6 por R$ 9, só hoje até as 18h, no balcão');
  await page.getByRole('button', { name: 'Gerar texto e hashtags' }).click();
  await page.locator('#br-texto').waitFor();
  await capturar(page, 'rascunho', largura);
  for (const tela of ['brief', 'mural', 'conta']) {
    await page.goto(`${BASE}/${tela}.html`);
    await capturar(page, tela, largura, { fullPage: tela === 'conta' });
  }
  await ctx.close();
}

mkdirSync('capturas', { recursive: true });
let falhou = false;
try {
  await esperarServidor();
  await esperarStub();
  const browser = await chromium.launch();

  // Cria contexto logado e semeia dados uma vez para usar nas capturas do editor
  const ctxSeed = await browser.newContext({ viewport: { width: 1200, height: 750 }, locale: 'pt-BR' });
  const email = `capturas-seed-${Date.now()}@exemplo.test`;
  const reg = await ctxSeed.request.post(`${BASE}/api/auth/registrar`, { data: { negocio: NEGOCIO, email, senha: 'senha-capturas-1' } });
  if (reg.status() !== 201) throw new Error(`registro seed: ${reg.status()} ${await reg.text()}`);
  await seed(ctxSeed.request, BASE, PERSIST);

  // Captura editor desktop (1200x750)
  const pageEditor = await ctxSeed.newPage();
  await capturarEditor(pageEditor, 1200, 750, 'public/img/editor.png');
  await pageEditor.close();

  // Captura editor mobile (390x760)
  const pageEditorMobile = await ctxSeed.newPage({ viewport: { width: 390, height: 760 } });
  await capturarEditor(pageEditorMobile, 390, 760, 'public/img/editor-390.png');
  await pageEditorMobile.close();

  await ctxSeed.close();

  // Captura og.png (não precisa de login)
  const pageOg = await browser.newPage({ viewport: { width: 1200, height: 630 }, locale: 'pt-BR' });
  await capturarOg(pageOg, 'public/img/og.png');
  await pageOg.close();

  for (const largura of LARGURAS) {
    await publicas(browser, largura);
    await app(browser, largura);
  }
  await browser.close();
  console.warn(`capturas/ pronto: ${LARGURAS.length} larguras + public/img/editor.png + public/img/editor-390.png + public/img/og.png`);
} catch (erro) {
  falhou = true;
  console.error(erro);
} finally {
  try { process.kill(-servidor.pid, 'SIGTERM'); } catch { /* já encerrou */ }
  dubles.kill('SIGTERM');
}
process.exit(falhou ? 1 : 0);
