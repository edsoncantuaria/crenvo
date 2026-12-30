/* Gera capturas/<tela>-<largura>.png nas quatro larguras, capturas-depois/ (1440/390),
   public/img/editor.png, editor-390.png, og.png, icon-192.png, icon-512.png e docs/assets/*.png. */
import { spawn, execSync } from 'node:child_process';
import { copyFileSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { NEGOCIO } from '../e2e/dados.mjs';
import { EM_PORTUGUES } from '../e2e/idioma.mjs';
import { seed } from '../e2e/seed.mjs';
import { serverVars } from '../e2e/server-vars.mjs';

const PORT = 47611;
const BASE = `http://127.0.0.1:${PORT}`;
const LARGURAS = [390, 768, 1366, 1440];
const ALTURAS = { 390: 844, 768: 1024, 1366: 800, 1440: 900 };
const PERSIST = '.wrangler/shots';

execSync(`rm -rf ${PERSIST} && npx wrangler d1 migrations apply crenvo-db --local --persist-to ${PERSIST}`, { stdio: 'ignore' });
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
  await page.waitForTimeout(700);
  await page.screenshot({ path: `capturas/${nome}-${largura}.png`, fullPage: opcoes.fullPage ?? false });
}

async function gerarIconesPng(browser) {
  const svg = readFileSync('public/favicon.svg', 'utf8');
  for (const size of [192, 512]) {
    const page = await browser.newPage({ viewport: { width: size, height: size } });
    await page.setContent(`<!doctype html><html><body style="margin:0;width:${size}px;height:${size}px;overflow:hidden">${svg.replace('<svg ', `<svg width="${size}" height="${size}" `)}</body></html>`);
    await page.screenshot({ path: `public/img/icon-${size}.png`, omitBackground: true });
    await page.close();
  }
}

async function capturarEditor(page, largura, altura, caminho) {
  await page.goto(`${BASE}/agenda.html`);
  await page.locator('.bloco').first().waitFor();
  await page.locator('.bloco__abrir', { hasText: '10 pães' }).click();
  await page.waitForTimeout(600);
  await page.setViewportSize({ width: largura, height: altura });
  await page.waitForTimeout(400);
  await page.screenshot({ path: caminho });
}

/** Imagem de compartilhamento: o selo da marca centralizado no fundo claro. */
async function capturarOg(page, caminho) {
  const svg = readFileSync('public/favicon.svg', 'utf8').replace('<svg ', '<svg width="320" height="320" ');
  await page.setContent(`<!doctype html><body style="margin:0;height:630px;display:grid;place-items:center;background:#F7F6F9">${svg}</body>`);
  await page.screenshot({ path: caminho });
}

async function publicas(browser, largura) {
  const ctx = await browser.newContext({ viewport: { width: largura, height: ALTURAS[largura] }, locale: 'pt-BR', storageState: EM_PORTUGUES });
  const page = await ctx.newPage();
  for (const [nome, url] of [['landing', '/'], ['login', '/login.html'], ['registro', '/registro.html'], ['recuperar', '/recuperar.html']]) {
    await page.goto(BASE + url);
    if (nome === 'landing') await capturar(page, 'inicio', largura);
    await capturar(page, nome, largura, { fullPage: nome === 'landing' });
  }
  await ctx.close();
}

async function app(browser, largura) {
  const ctx = await browser.newContext({ viewport: { width: largura, height: ALTURAS[largura] }, locale: 'pt-BR', storageState: EM_PORTUGUES });
  const email = `capturas-${largura}-${Date.now()}@exemplo.test`;
  const reg = await ctx.request.post(`${BASE}/api/auth/registrar`, { data: { negocio: NEGOCIO, email, senha: 'senha-capturas-1' } });
  if (reg.status() !== 201) throw new Error(`registro: ${reg.status()} ${await reg.text()}`);
  await seed(ctx.request, BASE, PERSIST);
  const page = await ctx.newPage();
  await page.goto(`${BASE}/agenda.html`);
  await page.locator('.bloco').first().waitFor();
  await capturar(page, 'agenda', largura);
  await page.locator('.bloco__abrir', { hasText: '10 pães' }).click();
  await page.waitForTimeout(500);
  await capturar(page, 'editor', largura);
  await page.keyboard.press('Escape');
  await page.goto(`${BASE}/brief.html`);
  await page.locator('#brief').fill('Promoção de pão de queijo: 6 por R$ 9, só hoje até as 18h, no balcão');
  await page.locator('#gerar').click();
  await page.locator('#br-texto').waitFor();
  await capturar(page, 'rascunho', largura);
  for (const tela of ['brief', 'publicados', 'conta']) {
    await page.goto(`${BASE}/${tela}.html`);
    await capturar(page, tela, largura, { fullPage: tela === 'conta' });
  }
  await ctx.close();
}

rmSync('capturas', { recursive: true, force: true });
mkdirSync('capturas', { recursive: true });
mkdirSync('capturas-depois', { recursive: true });
mkdirSync('docs/assets', { recursive: true });

let falhou = false;
try {
  await esperarServidor();
  await esperarStub();
  const browser = await chromium.launch();

  await gerarIconesPng(browser);

  const ctxSeed = await browser.newContext({ viewport: { width: 1200, height: 750 }, locale: 'pt-BR', storageState: EM_PORTUGUES });
  const email = `capturas-seed-${Date.now()}@exemplo.test`;
  const reg = await ctxSeed.request.post(`${BASE}/api/auth/registrar`, { data: { negocio: NEGOCIO, email, senha: 'senha-capturas-1' } });
  if (reg.status() !== 201) throw new Error(`registro seed: ${reg.status()} ${await reg.text()}`);
  await seed(ctxSeed.request, BASE, PERSIST);

  const pageEditor = await ctxSeed.newPage();
  await capturarEditor(pageEditor, 1200, 750, 'public/img/editor.png');
  await pageEditor.close();

  const pageEditorMobile = await ctxSeed.newPage({ viewport: { width: 390, height: 760 } });
  await capturarEditor(pageEditorMobile, 390, 760, 'public/img/editor-390.png');
  await pageEditorMobile.close();
  await ctxSeed.close();

  const pageOg = await browser.newPage({ viewport: { width: 1200, height: 630 }, locale: 'pt-BR' });
  await capturarOg(pageOg, 'public/img/og.png');
  await pageOg.close();

  for (const largura of LARGURAS) {
    await publicas(browser, largura);
    await app(browser, largura);
  }
  await browser.close();

  // Copiar prints principais para capturas-depois/ e docs/assets/
  const copiasDepois = [
    ['capturas/inicio-1440.png', 'capturas-depois/landing-inicial-1440.png'],
    ['capturas/landing-1440.png', 'capturas-depois/landing-1440.png'],
    ['capturas/landing-390.png', 'capturas-depois/landing-390.png'],
    ['capturas/agenda-1440.png', 'capturas-depois/sistema-1440.png'],
    ['capturas/agenda-1440.png', 'capturas-depois/agenda-1440.png'],
    ['capturas/agenda-390.png', 'capturas-depois/agenda-390.png'],
    ['capturas/editor-1440.png', 'capturas-depois/editor-1440.png'],
    ['capturas/brief-1440.png', 'capturas-depois/brief-1440.png'],
    ['capturas/publicados-1440.png', 'capturas-depois/publicados-1440.png'],
    ['capturas/conta-1440.png', 'capturas-depois/conta-1440.png'],
    ['capturas/login-1440.png', 'capturas-depois/login-1440.png'],
  ];
  for (const [src, dst] of copiasDepois) copyFileSync(src, dst);

  const copiasDocs = [
    ['capturas/agenda-1440.png', 'docs/assets/agenda.png'],
    ['capturas/brief-1440.png', 'docs/assets/brief.png'],
    ['capturas/publicados-1440.png', 'docs/assets/publicados.png'],
    ['capturas/agenda-390.png', 'docs/assets/agenda-mobile.png'],
  ];
  for (const [src, dst] of copiasDocs) copyFileSync(src, dst);

  console.warn('capturas/ e capturas-depois/ prontos');
} catch (erro) {
  falhou = true;
  console.error(erro);
} finally {
  try { process.kill(-servidor.pid, 'SIGTERM'); } catch { /* já encerrou */ }
  dubles.kill('SIGTERM');
}
process.exit(falhou ? 1 : 0);
