import { readdirSync, readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';

const PUBLIC = new URL('../../public/', import.meta.url);
const ler = (caminho: string): string => readFileSync(new URL(caminho, PUBLIC), 'utf8');

const contexto = { window: { Crenvo: {} as { IDIOMAS?: Record<string, Record<string, string>> } } };
for (const lingua of ['en', 'pt', 'es']) runInNewContext(ler(`js/idiomas/${lingua}.js`), { window: contexto.window, Crenvo: contexto.window.Crenvo });
const idiomas = contexto.window.Crenvo.IDIOMAS ?? {};
const en = idiomas.en ?? {};

const paginas = readdirSync(PUBLIC).filter((n) => n.endsWith('.html'));
const scripts = readdirSync(new URL('js/', PUBLIC)).filter((n) => n.endsWith('.js'));
const estilos = readdirSync(new URL('css/', PUBLIC)).filter((n) => n.endsWith('.css'));
const variaveis = (texto: string): string[] => (texto.match(/\{\w+\}/g) ?? []).sort();

describe('dicionários', () => {
  it('têm as mesmas chaves e as mesmas variáveis nos três idiomas', () => {
    expect(Object.keys(en).length).toBeGreaterThan(400);
    for (const lingua of ['pt', 'es']) {
      const outro = idiomas[lingua] ?? {};
      expect(Object.keys(outro).sort()).toEqual(Object.keys(en).sort());
      for (const chave of Object.keys(en)) expect(variaveis(outro[chave] ?? ''), `${lingua}:${chave}`).toEqual(variaveis(en[chave] ?? ''));
    }
  });

  it('cobrem toda chave citada nas páginas e nos scripts', () => {
    const citadas = [
      ...paginas.flatMap((n) => [...ler(n).matchAll(/data-t="([^"]+)"/g)].map((m) => m[1] ?? '')),
      ...paginas.flatMap((n) => [...ler(n).matchAll(/data-t-attr="([^"]+)"/g)].flatMap((m) => (m[1] ?? '').split(';').map((par) => par.split(':')[1] ?? ''))),
      ...scripts.flatMap((n) => [...ler(`js/${n}`).matchAll(/\bt\("([\w.]+)"/g)].map((m) => m[1] ?? '')),
    ];
    expect(citadas.length).toBeGreaterThan(200);
    expect(citadas.filter((c) => !(c in en) && !(`${c}.other` in en))).toEqual([]);
  });

  it('o texto padrão do HTML é o inglês do dicionário', () => {
    for (const n of paginas) {
      for (const m of ler(n).matchAll(/<(\w+)[^<>]*\sdata-t="([^"]+)"[^<>]*>([^<]*)<\/\1>/g)) {
        const texto = (m[3] ?? '').replaceAll('&amp;', '&').replaceAll('&lt;', '<').replaceAll('&gt;', '>');
        expect(texto, `${n}:${m[2]}`).toBe(en[m[2] ?? '']);
      }
    }
  });
});

describe('identidade e movimento', () => {
  const fontes = [...paginas, ...estilos.map((n) => `css/${n}`), ...scripts.map((n) => `js/${n}`), 'manifest.webmanifest', 'favicon.svg'];

  it('não sobra nada do visual anterior', () => {
    for (const n of fontes) expect(ler(n), n).not.toMatch(/#223026|#9A5608|#F2F5F1|onest|lucide|transition:\s*all|gradient\(/i);
  });

  it('transições e quadros-chave só animam opacity e transform', () => {
    for (const n of estilos) {
      const css = ler(`css/${n}`);
      for (const m of css.matchAll(/(?<![\w-])transition:\s*([^;}]+)/g)) expect(m[1], n).toMatch(/^(opacity|transform)\b/);
      for (const bloco of css.matchAll(/@keyframes[^{]+\{((?:[^{}]*\{[^{}]*\})+)\s*\}/g)) {
        for (const prop of (bloco[1] ?? '').matchAll(/([\w-]+)\s*:/g)) expect(['opacity', 'transform'], n).toContain(prop[1]);
      }
    }
  });

  it('a licença dos ícones acompanha o produto', () => {
    expect(ler('licenses/boxicons-MIT.txt')).toMatch(/MIT/i);
  });
});
