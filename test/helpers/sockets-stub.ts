/** `cloudflare:sockets` só existe no runtime do Worker; nos testes de Node o envio de e-mail é injetado. */
export function connect(): never {
  throw new Error('cloudflare:sockets indisponível nos testes de Node');
}
