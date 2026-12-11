// Dublês locais usados só pelos testes e pelas capturas: SMTP, Graph API da Meta e API de chat do OpenRouter.
// Portas fixas: 47612 (SMTP) e 47613 (HTTP: /graph, /ai e a inspeção em /_mails e /_publicados).
import { createServer as createHttp } from 'node:http';
import { createServer as createTcp } from 'node:net';

const mails = [];
const publicados = [];
const containers = new Map();
const falhou = new Set();
let serial = 0;

createTcp((socket) => {
  let buffer = '';
  let inData = false;
  let current = { from: '', to: '', data: '' };
  const say = (line) => socket.write(`${line}\r\n`);
  say('220 stub ESMTP');
  socket.on('data', (chunk) => {
    buffer += chunk.toString('utf8');
    for (;;) {
      if (inData) {
        const end = buffer.indexOf('\r\n.\r\n');
        if (end < 0) return;
        current.data = buffer.slice(0, end);
        buffer = buffer.slice(end + 5);
        mails.push(current);
        current = { from: '', to: '', data: '' };
        inData = false;
        say('250 ok');
        continue;
      }
      const end = buffer.indexOf('\r\n');
      if (end < 0) return;
      const line = buffer.slice(0, end);
      buffer = buffer.slice(end + 2);
      if (line.startsWith('EHLO')) { socket.write('250-stub\r\n250 AUTH PLAIN\r\n'); continue; }
      if (line.startsWith('AUTH')) { say('235 ok'); continue; }
      if (line.startsWith('MAIL FROM')) { current.from = line.slice(10); say('250 ok'); continue; }
      if (line.startsWith('RCPT TO')) { current.to = line.slice(8); say('250 ok'); continue; }
      if (line === 'DATA') { inData = true; say('354 go'); continue; }
      if (line === 'QUIT') { say('221 bye'); socket.end(); return; }
      say('500 ?');
    }
  });
  socket.on('error', () => undefined);
}).listen(47612, '127.0.0.1');

const readBody = (req) =>
  new Promise((ok) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => ok(Buffer.concat(chunks).toString('utf8')));
  });

function mailList() {
  return mails.map((m) => {
    const body = m.data.split('\r\n\r\n').slice(1).join('\r\n\r\n').replace(/\r\n/g, '');
    return { to: m.to, text: Buffer.from(body, 'base64').toString('utf8') };
  });
}

/** Graph API: o suficiente para conectar uma Página e publicar no Facebook e no Instagram. */
async function graph(req, path, send) {
  const token = (req.headers.authorization ?? '').replace('Bearer ', '');
  if (token.includes('recusado')) return send({ error: { code: 190, message: 'Invalid OAuth access token' } }, 400);
  const [node, edge] = path.split('/');
  if (req.method === 'GET') {
    if (containers.has(node)) return send({ status_code: 'FINISHED', permalink: `https://www.instagram.com/p/${node}/` });
    return send({ name: 'Padaria Trigo & Brasa', instagram_business_account: { id: '17840000000001', username: 'trigoebrasa' } });
  }
  const body = await readBody(req);
  const text = decodeURIComponent(body.replace(/\+/g, ' '));
  // A primeira tentativa deste post falha, para exercitar a nova tentativa.
  if (text.includes('Pão de queijo recheado') && !falhou.has('recheado')) {
    falhou.add('recheado');
    return send({ error: { message: 'Serviço indisponível no momento' } }, 500);
  }
  const id = `90000${(serial += 1)}`;
  containers.set(id, true);
  if (edge === 'media') {
    // Como a Meta: baixa a imagem pelo link público antes de aceitar.
    const url = new URLSearchParams(body).get('image_url') ?? '';
    const image = await fetch(url);
    if (!image.ok) return send({ error: { message: `imagem inacessível (${image.status})` } }, 400);
    return send({ id });
  }
  publicados.push({ target: node, edge, body: text.slice(0, 2000) });
  return send({ id });
}

/** Chat do modelo: resposta fixa a partir do conteúdo de <brief>. */
async function chat(req, send) {
  const { messages } = JSON.parse(await readBody(req));
  const prompt = messages.at(-1).content;
  const brief = /<brief>([\s\S]*)<\/brief>/.exec(prompt)?.[1] ?? '';
  const rewrite = prompt.startsWith('Reescreva');
  const texto = /pão de queijo/i.test(brief) && !rewrite
    ? 'Fornada saindo: 6 pães de queijo por R$ 9, só hoje, até as 18h. Passa no balcão e leva ainda quentinho.'
    : rewrite
      ? `Anota aí: ${brief.split(/(?<=[.!?])\s/)[0]}`
      : `${brief.replace(/[.!?\s]+$/, '')}. A gente espera você.`;
  const content = JSON.stringify({ texto, hashtags: ['pãodequeijo', 'fornada'] });
  return send({ choices: [{ message: { content } }] });
}

createHttp((req, res) => {
  const send = (data, status = 200) => {
    res.writeHead(status, { 'content-type': 'application/json' });
    res.end(JSON.stringify(data));
  };
  const { pathname } = new URL(req.url, 'http://stub');
  if (pathname === '/_health') return send('ok');
  if (pathname === '/_mails') return send(mailList());
  if (pathname === '/_publicados') return send(publicados);
  const fail = (error) => send({ error: { message: String(error) } }, 500);
  if (pathname.startsWith('/graph/')) return void graph(req, pathname.slice('/graph/'.length), send).catch(fail);
  if (pathname === '/ai/chat/completions') return void chat(req, send).catch(fail);
  return send({}, 404);
}).listen(47613, '127.0.0.1');
