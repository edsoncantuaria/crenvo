import { describe, expect, it } from 'vitest';
import type { Env } from '../../src/env';
import { buildMessage, sendMail, type MailSocket } from '../../src/services/mail';

const enc = new TextEncoder();
const dec = new TextDecoder();

/** Servidor SMTP de mentira: responde às linhas que o cliente manda e guarda tudo o que recebeu. */
function fakeServer(script: Record<string, string>, greeting = '220 smtp.teste ESMTP\r\n') {
  const received: string[] = [];
  let push: (s: string) => void = () => undefined;
  const readable = new ReadableStream<Uint8Array>({ start: (ctrl) => { push = (s) => ctrl.enqueue(enc.encode(s)); push(greeting); } });
  let buffer = '';
  let inData = false;
  const writable = new WritableStream<Uint8Array>({
    write(chunk) {
      buffer += dec.decode(chunk);
      for (;;) {
        if (inData) {
          if (!buffer.includes('\r\n.\r\n')) return;
          received.push(buffer.slice(0, buffer.indexOf('\r\n.\r\n')));
          buffer = '';
          inData = false;
          push('250 ok\r\n');
          continue;
        }
        const end = buffer.indexOf('\r\n');
        if (end < 0) return;
        const line = buffer.slice(0, end);
        buffer = buffer.slice(end + 2);
        received.push(line);
        if (line === 'DATA') { inData = true; push('354 va\r\n'); continue; }
        const key = Object.keys(script).find((k) => line.startsWith(k));
        push(key ? (script[key] ?? '') : '500 comando desconhecido\r\n');
      }
    },
  });
  const socket: MailSocket = { readable, writable, close: async () => undefined };
  return { socket, received };
}

const env = { SMTP_HOST: 'smtp.teste', SMTP_PORT: '2525', SMTP_TLS: 'none', SMTP_USER: 'u', SMTP_PASS: 'p', MAIL_FROM: 'crenvo@exemplo.test' } as Env;
const ok = { EHLO: '250-smtp.teste\r\n250 AUTH PLAIN\r\n', AUTH: '235 ok\r\n', 'MAIL FROM': '250 ok\r\n', 'RCPT TO': '250 ok\r\n', QUIT: '221 tchau\r\n' };

describe('SMTP', () => {
  it('conversa completa: EHLO, AUTH, remetente, destinatário e corpo em UTF-8', async () => {
    const server = fakeServer(ok);
    const sent = await sendMail(env, { to: 'carla@exemplo.test', subject: 'Redefinir sua senha', text: 'Olá, ação!\n.\nlinha' }, () => server.socket);
    expect(sent).toBe(true);
    expect(server.received).toContain('MAIL FROM:<crenvo@exemplo.test>');
    expect(server.received).toContain('RCPT TO:<carla@exemplo.test>');
    const message = server.received.find((l) => l.startsWith('From:')) ?? '';
    expect(message).toContain('Subject: =?UTF-8?B?');
    expect(message).not.toContain('\r\n.\r\n');
  });

  it('devolve false quando o servidor recusa, sem lançar', async () => {
    const server = fakeServer({ ...ok, AUTH: '535 senha errada\r\n' });
    expect(await sendMail(env, { to: 'a@b.test', subject: 's', text: 't' }, () => server.socket)).toBe(false);
  });

  it('devolve false sem configuração de SMTP', async () => {
    expect(await sendMail({ ...env, SMTP_HOST: undefined } as Env, { to: 'a@b.test', subject: 's', text: 't' }, () => fakeServer(ok).socket)).toBe(false);
  });

  it('não deixa quebra de linha no cabeçalho (injeção de cabeçalho)', () => {
    const msg = buildMessage('crenvo@exemplo.test', { to: 'a@b.test\r\nBcc: x@y.test', subject: 'oi\r\nBcc: z@y.test', text: 't' });
    expect(msg.split('\r\n').filter((l) => l.startsWith('Bcc:'))).toHaveLength(0);
  });
});
