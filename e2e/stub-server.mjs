// Dublê local de um servidor SMTP para os testes e2e: aceita a conversa, guarda as mensagens e as expõe em HTTP (/_mails).
// Não é usado fora dos testes.
import { createServer as createHttp } from 'node:http';
import { createServer as createTcp } from 'node:net';

const mails = [];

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
}).listen(28792, '127.0.0.1');

createHttp((req, res) => {
  if (req.url === '/_health') { res.writeHead(200); return res.end('ok'); }
  if (req.url === '/_mails') {
    const out = mails.map((m) => {
      const body = m.data.split('\r\n\r\n').slice(1).join('\r\n\r\n').replace(/\r\n/g, '');
      return { to: m.to, text: Buffer.from(body, 'base64').toString('utf8') };
    });
    res.writeHead(200, { 'content-type': 'application/json' });
    return res.end(JSON.stringify(out));
  }
  res.writeHead(404);
  return res.end();
}).listen(28793, '127.0.0.1');
