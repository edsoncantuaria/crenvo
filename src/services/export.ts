import { channelLabel, type Language, type Status } from '../domain/rules';
import type { PostDto } from './post-dto';

const BOM = String.fromCharCode(0xfeff);

/** Célula que começa com =, +, - ou @ vira texto, para a planilha não executar fórmula. */
export const csvCell = (value: string): string => `"${value.replace(/^([=+\-@\t\r])/, "'$1").replace(/"/g, '""')}"`;

/** Cabeçalhos e rótulos de status no idioma da interface; o conteúdo dos posts sai como foi salvo. */
const CSV_LABELS: Record<Language, { header: string[]; status: Record<Status, string> }> = {
  en: {
    header: ['date', 'time', 'status', 'channel', 'title', 'text', 'hashtags'],
    status: { rascunho: 'Draft', agendado: 'Scheduled', enviando: 'Sending', publicado: 'Published', falha: 'Failed' },
  },
  pt: {
    header: ['dia', 'hora', 'status', 'canal', 'titulo', 'texto', 'hashtags'],
    status: { rascunho: 'Rascunho', agendado: 'Agendado', enviando: 'Enviando', publicado: 'Publicado', falha: 'Falhou' },
  },
  es: {
    header: ['fecha', 'hora', 'estado', 'canal', 'título', 'texto', 'hashtags'],
    status: { rascunho: 'Borrador', agendado: 'Programado', enviando: 'Enviando', publicado: 'Publicado', falha: 'Falló' },
  },
};

export function postsToCsv(posts: PostDto[], language: Language = 'en'): string {
  const labels = CSV_LABELS[language];
  const rows = [labels.header].concat(
    posts.map((p) => [p.dia, p.hora, labels.status[p.status], channelLabel(p.canal), p.titulo, p.texto, p.tags.join(' ')]),
  );
  return `${BOM}${rows.map((r) => r.map(csvCell).join(',')).join('\r\n')}`;
}

export const postsToJson = (negocio: string, posts: PostDto[]): string =>
  JSON.stringify({ negocio, posts: posts.map((p) => ({ dia: p.dia, hora: p.hora, status: p.status, canal: p.canal, titulo: p.titulo, texto: p.texto, tags: p.tags })) }, null, 2);
