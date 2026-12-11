import type { posts } from '../db/schema';
import type { Status } from '../domain/rules';

type PostRow = typeof posts.$inferSelect;
export type PostListRow = Omit<PostRow, 'imageData'>;

export interface PostDto {
  id: string;
  status: Status;
  dia: string;
  hora: string;
  titulo: string;
  texto: string;
  tags: string[];
  canal: string;
  erro: string;
  link: string;
  imagem: { nome: string; url: string } | null;
}

export function toPostDto(row: PostListRow): PostDto {
  return {
    id: row.id,
    status: row.status as Status,
    dia: row.dia,
    hora: row.hora,
    titulo: row.title,
    texto: row.body,
    tags: JSON.parse(row.tagsJson) as string[],
    canal: row.channel,
    erro: row.error,
    link: row.externalUrl,
    imagem: row.imageName
      ? { nome: row.imageName, url: `/api/clientes/${row.clientId}/posts/${row.id}/imagem?v=${row.updatedAt}` }
      : null,
  };
}
