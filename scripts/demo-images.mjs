/* Desenha as imagens da demonstração (ilustrações próprias, sem foto de terceiros) e grava src/services/demo-images.ts. */
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const LADO = 240;
const tinta = '#1d1b12';
const traco = `stroke="${tinta}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"`;
const fundo = (cor, mesa) => `<rect width="240" height="240" fill="${cor}"/><path d="M0 176h240v64H0z" fill="${mesa}"/>`;
const pao = (x, y, escala = 1) =>
  `<g transform="translate(${x} ${y}) scale(${escala})" ${traco}><path d="M0 34C0 8 34 0 62 0s62 8 62 34c0 14-8 22-20 22H20C8 56 0 48 0 34z" fill="#d98a32"/><path d="M30 12l14 20M58 8l14 22M86 12l12 18" fill="none" stroke="#fbe3b0" stroke-width="7"/></g>`;
const bola = (x, y, r, cor) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${cor}" ${traco}/>`;

const DESENHOS = {
  bolo: `${fundo('#f6d9a8', '#8f4e2b')}<g ${traco}><path d="M44 112l112-44 44 44v66H44z" fill="#f2b441"/><path d="M44 112h156" fill="none"/><path d="M44 112l112-44 44 44z" fill="#a65a22"/><path d="M62 140h8M96 156h8M138 134h8M168 158h8" stroke="#fff3cc" stroke-width="9"/></g>`,
  promo: `${fundo('#f3c669', '#6b3f22')}${pao(18, 124)}${pao(112, 132, 0.9)}${pao(58, 80, 1.05)}`,
  panetone: `${fundo('#cfe3d6', '#7a2e22')}<g ${traco}><path d="M62 110h116l-10 84H72z" fill="#a8432c"/><path d="M52 114C44 66 86 40 120 40s76 26 68 74c-20 12-116 12-136 0z" fill="#d6923b"/></g>${bola(92, 82, 7, '#7a2e22')}${bola(132, 66, 7, '#2f7d4f')}${bola(156, 94, 7, '#7a2e22')}${bola(112, 100, 7, '#2f7d4f')}`,
  torta: `${fundo('#bfe0dc', '#31525b')}<g ${traco}><path d="M36 136h168l-16 52H52z" fill="#c9853a"/><path d="M36 136c4-24 20-20 28-34 12 12 20 6 28-14 12 18 20 20 28 0 10 22 20 22 30 8 4 20 38 14 54 40z" fill="#fff7e0"/></g>${bola(70, 74, 22, '#a9cf3a')}<path d="M70 56v36M52 74h36M58 62l24 24M82 62L58 86" stroke="#f4f9d8" stroke-width="3"/>`,
  turma: `${fundo('#e9d8f0', '#6a4c7d')}<g ${traco}><path d="M20 190h200l-12 22H32z" fill="#6fb6a8"/>${bola(120, 62, 22, '#c98a64')}<path d="M120 92v58M120 102L66 74M120 102l54-28M120 150l-62 34h46M120 150l62 34h-46" fill="none" stroke-width="16"/></g>`,
  experimental: `${fundo('#d7e8f2', '#3f6b78')}<g ${traco}>${bola(116, 116, 74, '#e9785a')}<path d="M62 66c40 22 52 70 38 118M52 142c46-20 96-16 134 6" fill="none"/></g>${bola(188, 176, 30, '#f3e566')}<path d="M188 160v18h14" fill="none" ${traco}/>`,
  vestido: `${fundo('#f4d5c8', '#8c5a48')}<g ${traco}><path d="M96 40c6 14 42 14 48 0l22 10-14 42-10-4 36 124H62L98 88l-10 4-14-42z" fill="#2f7d86"/></g>${bola(104, 128, 7, '#f3e566')}${bola(140, 150, 7, '#f6a58a')}${bola(96, 178, 7, '#f6a58a')}${bola(134, 190, 7, '#f3e566')}${bola(126, 112, 7, '#f6a58a')}`,
  jaqueta: `${fundo('#f0e2b6', '#6b5230')}<g ${traco}><path d="M86 44l34 14 34-14 46 28 14 118-34 6-10-82v90H70v-90l-10 82-34-6 14-118z" fill="#5b86b5"/><path d="M86 44l34 46 34-46M120 90v114" fill="none"/><path d="M84 120h22v24H84zM134 120h22v24h-22z" fill="#436a96"/></g>`,
  arara: `${fundo('#dfeac4', '#566b34')}<g ${traco}><path d="M24 52h192M38 52v152M202 52v152" fill="none" stroke-width="8"/><path d="M68 52v20l-22 18 8 14 10-8v66h30V96l10 8 6-14-24-18" fill="#e9785a"/><path d="M124 52v20l-18 18v90h46V90l-20-18" fill="#f2b441"/><path d="M180 52v20l-18 18 4 78h28l4-78-16-18" fill="#6a4c7d"/></g>`,
};

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: LADO, height: LADO } });
const linhas = [];
for (const [nome, corpo] of Object.entries(DESENHOS)) {
  await page.setContent(`<style>body{margin:0}svg{display:block}</style><svg xmlns="http://www.w3.org/2000/svg" width="${LADO}" height="${LADO}" viewBox="0 0 240 240">${corpo}</svg>`);
  linhas.push(`  ${nome}: '${(await page.screenshot()).toString('base64')}',`);
}
await browser.close();

const cabecalho = '/** Ilustrações fictícias da demonstração (PNG 240x240). Gerado por scripts/demo-images.mjs; não edite à mão. */';
writeFileSync('src/services/demo-images.ts', `${cabecalho}\nexport const DEMO_IMAGES: Record<string, string> = {\n${linhas.join('\n')}\n};\n`);
