import { channelLabel, statusLabel } from '../domain/rules';
import type { PostDto } from './post-dto';

const BOM = String.fromCharCode(0xfeff);

/** Célula que começa com =, +, - ou @ vira texto, para a planilha não executar fórmula. */
export const csvCell = (value: string): string => `"${value.replace(/^([=+\-@\t\r])/, "'$1").replace(/"/g, '""')}"`;

export function postsToCsv(posts: PostDto[]): string {
  const rows = [['dia', 'hora', 'status', 'canal', 'titulo', 'texto', 'hashtags']].concat(
    posts.map((p) => [p.dia, p.hora, statusLabel(p.status), channelLabel(p.canal), p.titulo, p.texto, p.tags.join(' ')]),
  );
  return `${BOM}${rows.map((r) => r.map(csvCell).join(',')).join('\r\n')}`;
}

export const postsToJson = (negocio: string, posts: PostDto[]): string =>
  JSON.stringify({ negocio, posts: posts.map((p) => ({ dia: p.dia, hora: p.hora, status: p.status, canal: p.canal, titulo: p.titulo, texto: p.texto, tags: p.tags })) }, null, 2);
