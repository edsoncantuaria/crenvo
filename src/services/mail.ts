import type { Env } from '../env';

/** Soquete mínimo do que o SMTP precisa; `cloudflare:sockets` e os testes implementam. */
export interface MailSocket {
  readable: ReadableStream<Uint8Array>;
  writable: WritableStream<Uint8Array>;
  startTls?: () => MailSocket;
  close: () => Promise<void>;
}
export type OpenSocket = (host: string, port: number, tls: 'on' | 'off' | 'starttls') => MailSocket;
export interface Mail {
  to: string;
  subject: string;
  text: string;
}

const enc = new TextEncoder();
const dec = new TextDecoder();
const b64 = (s: string): string => btoa(String.fromCharCode(...enc.encode(s)));
const oneLine = (s: string): string => s.replace(/[\r\n]+/g, ' ').trim();

/** Mensagem MIME em UTF-8, com corpo em base64 (sem risco de linha com "." sozinho ou caractere de controle). */
export function buildMessage(from: string, mail: Mail): string {
  const body = (b64(mail.text).match(/.{1,76}/g) ?? []).join('\r\n');
  return [
    `From: ${oneLine(from)}`,
    `To: ${oneLine(mail.to)}`,
    `Subject: =?UTF-8?B?${b64(oneLine(mail.subject))}?=`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=utf-8',
    'Content-Transfer-Encoding: base64',
    '',
    body,
  ].join('\r\n');
}

class Session {
  private buffer = '';
  private reader: ReadableStreamDefaultReader<Uint8Array>;
  private writer: WritableStreamDefaultWriter<Uint8Array>;
  constructor(public socket: MailSocket) {
    this.reader = socket.readable.getReader();
    this.writer = socket.writable.getWriter();
  }
  /** Lê uma resposta SMTP completa (linhas "250-..." terminam na linha "250 ..."). */
  async reply(): Promise<{ code: number; text: string }> {
    for (;;) {
      const lines = this.buffer.split('\r\n');
      const last = lines.length - 2;
      if (last >= 0 && /^\d{3} /.test(lines[last] ?? '')) {
        const text = lines.slice(0, last + 1).join('\n');
        this.buffer = '';
        return { code: Number(text.slice(0, 3)), text };
      }
      const { value, done } = await this.reader.read();
      if (done) throw new Error('smtp: conexão encerrada');
      this.buffer += dec.decode(value);
    }
  }
  async send(line: string, expect: number): Promise<void> {
    await this.writer.write(enc.encode(`${line}\r\n`));
    const r = await this.reply();
    if (r.code !== expect) throw new Error(`smtp: esperava ${expect} e veio ${r.code}`);
  }
  upgrade(): void {
    this.reader.releaseLock();
    this.writer.releaseLock();
    const secure = this.socket.startTls?.();
    if (!secure) throw new Error('smtp: STARTTLS indisponível');
    this.socket = secure;
    this.reader = secure.readable.getReader();
    this.writer = secure.writable.getWriter();
    this.buffer = '';
  }
}

/** Envia um e-mail por SMTP (variáveis SMTP_*). `false` quando não está configurado ou o envio falha. */
export async function sendMail(env: Env, mail: Mail, open: OpenSocket): Promise<boolean> {
  if (!env.SMTP_HOST || !env.MAIL_FROM) return false;
  const tls = env.SMTP_TLS === 'implicit' ? 'on' : env.SMTP_TLS === 'none' ? 'off' : 'starttls';
  const port = Number(env.SMTP_PORT ?? (tls === 'on' ? 465 : 587));
  let session: Session | null = null;
  try {
    session = new Session(open(env.SMTP_HOST, port, tls));
    if ((await session.reply()).code !== 220) throw new Error('smtp: saudação inválida');
    await session.send('EHLO crenvo', 250);
    if (tls === 'starttls') {
      await session.send('STARTTLS', 220);
      session.upgrade();
      await session.send('EHLO crenvo', 250);
    }
    if (env.SMTP_USER) await session.send(`AUTH PLAIN ${b64(`\0${env.SMTP_USER}\0${env.SMTP_PASS ?? ''}`)}`, 235);
    await session.send(`MAIL FROM:<${oneLine(env.MAIL_FROM)}>`, 250);
    await session.send(`RCPT TO:<${oneLine(mail.to)}>`, 250);
    await session.send('DATA', 354);
    await session.send(`${buildMessage(env.MAIL_FROM, mail)}\r\n.`, 250);
    await session.send('QUIT', 221).catch(() => undefined);
    return true;
  } catch (error) {
    console.warn('envio de e-mail falhou', error instanceof Error ? error.message : 'erro');
    return false;
  } finally {
    await session?.socket.close().catch(() => undefined);
  }
}
