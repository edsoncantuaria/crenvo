import { connect } from 'cloudflare:sockets';
import type { OpenSocket } from './mail';

/** Soquete TCP do Workers. Fica separado de `mail.ts` porque o módulo `cloudflare:sockets` só existe no runtime do Worker. */
export const openSocket: OpenSocket = (host, port, tls) =>
  connect({ hostname: host, port }, { secureTransport: tls, allowHalfOpen: false }) as unknown as ReturnType<OpenSocket>;
