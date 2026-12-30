import { describe, expect, it } from 'vitest';
import { clientIp } from '../../src/routes/http';

const pedido = (cabecalhos: Record<string, string>) => ({ req: { header: (nome: string) => cabecalhos[nome] } }) as unknown as Parameters<typeof clientIp>[0];

describe('clientIp', () => {
  it('prefere o IP informado pela Cloudflare', () => {
    expect(clientIp(pedido({ 'cf-connecting-ip': '203.0.113.7', 'x-forwarded-for': '198.51.100.1' }))).toBe('203.0.113.7');
  });
  it('sem ele, usa o último item de x-forwarded-for', () => {
    expect(clientIp(pedido({ 'x-forwarded-for': '10.0.0.1, 198.51.100.1,  192.0.2.9 ' }))).toBe('192.0.2.9');
  });
  it('sem cabeçalho nenhum, cai em local', () => {
    expect(clientIp(pedido({}))).toBe('local');
    expect(clientIp(pedido({ 'x-forwarded-for': '' }))).toBe('local');
  });
});
