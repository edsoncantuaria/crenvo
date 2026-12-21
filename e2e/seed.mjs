// Prepara uma conta para os testes e as capturas: conecta o canal (no dublê), agenda pela API e grava o passado no banco.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { AGENDA, HISTORICO, SEGUNDO_CLIENTE } from './dados.mjs';
import { NOW_ISO } from './server-vars.mjs';

export const PAGINA = { pageId: '100200300', token: 'token-da-pagina-dos-testes-000000' };

const HOJE = NOW_ISO.slice(0, 10);
const diaMais = (n) => new Date(Date.parse(`${HOJE}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const jpeg = (nome) => readFileSync(new URL(`./fixtures/${nome}.jpg`, import.meta.url)).toString('base64');
const sql = (v) => `'${String(v).replace(/'/g, "''")}'`;

async function ok(response) {
  if (!response.ok()) throw new Error(`seed ${response.url()}: ${response.status()} ${await response.text()}`);
  return response.json();
}

function historySql(clientId) {
  const now = Date.parse(NOW_ISO);
  return HISTORICO.flatMap((p, i) => {
    const dia = diaMais(p.d);
    const values = [
      `seed-${clientId}-${i}`, clientId, p.falha ? 'falha' : 'publicado', dia, p.hora, p.titulo, p.texto, JSON.stringify(p.tags), p.canal,
      p.falha ?? '', p.falha ? '' : 'https://www.facebook.com/100200300_1', p.imagem ? `${p.imagem}.jpg` : '', p.imagem ? 'image/jpeg' : '', p.imagem ? jpeg(p.imagem) : '',
    ].map(sql);
    const verbo = p.falha ? 'Falha ao publicar' : 'Publicado';
    return [
      `INSERT INTO posts (id, client_id, status, dia, hora, title, body, tags_json, channel, error, external_url, image_name, image_mime, image_data, created_at, updated_at) VALUES (${values.join(', ')}, ${now + i}, ${now + i});`,
      `INSERT INTO activity (client_id, dia, hora, text, at) VALUES (${sql(clientId)}, ${sql(dia)}, ${sql(p.hora)}, ${sql(`${verbo}: ${p.titulo}`)}, ${now - 1000 + i});`,
    ];
  }).join('\n');
}

function writeHistory(persist, clientId) {
  const dir = mkdtempSync(join(tmpdir(), 'crenvo-seed-'));
  const file = join(dir, 'historico.sql');
  writeFileSync(file, historySql(clientId));
  execFileSync('npx', ['wrangler', 'd1', 'execute', 'crenvo-db', '--local', '--persist-to', persist, '--file', file], { stdio: 'pipe' });
  rmSync(dir, { recursive: true, force: true });
}

/** `request` é o contexto HTTP do Playwright já logado; `persist` é a pasta do D1 do servidor local. */
export async function seed(request, base, persist) {
  const { clientes } = await ok(await request.get(`${base}/api/clientes`));
  const id = clientes[0].id;
  const url = `${base}/api/clientes/${id}`;
  await ok(await request.put(`${url}/canal`, { data: PAGINA }));
  await ok(await request.post(`${base}/api/clientes`, { data: { nome: SEGUNDO_CLIENTE } }));
  writeHistory(persist, id);
  for (const p of AGENDA) {
    const imagem = p.imagem ? { nome: `${p.imagem}.jpg`, dataUrl: `data:image/jpeg;base64,${jpeg(p.imagem)}` } : null;
    const quando = p.d === null ? { tipo: 'rascunho' } : { tipo: 'agenda', dia: diaMais(p.d), hora: p.hora };
    await ok(await request.post(`${url}/posts`, { data: { titulo: p.titulo, texto: p.texto, tags: p.tags, canal: p.canal, imagem, quando } }));
  }
  return id;
}

/** Dispara o cron local como se fosse o horário `hora` de hoje. */
export async function dispararCron(request, base, hora) {
  const time = Date.parse(`${HOJE}T${hora}:00-03:00`);
  const response = await request.get(`${base}/cdn-cgi/local/scheduled?cron=*+*+*+*+*&time=${time}`);
  if (!response.ok()) throw new Error(`cron: ${response.status()}`);
}
