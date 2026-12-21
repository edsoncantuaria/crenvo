import { z } from 'zod';
import { CHANNEL_IDS, RULES, cleanTags } from './rules';

/** Imagem enviada pela tela: já reduzida no navegador, mas o servidor confere tipo, assinatura e tamanho. */
export const imageInput = z.object({
  nome: z.string().trim().min(1).max(120),
  dataUrl: z.string().max(Math.ceil(RULES.imagemMaxBytes * 1.4) + 64),
});

export const contentFields = {
  titulo: z.string().trim().min(1, 'Dê um título curto ao post.').max(RULES.tituloMax),
  texto: z.string().trim().min(1, 'Escreva o texto antes de salvar.').max(RULES.limite, `O texto passa de ${RULES.limite} caracteres.`),
  tags: z.array(z.string().max(40)).max(40).transform(cleanTags),
  canal: z.enum(CHANNEL_IDS),
  /** Ausente: mantém. `null`: remove. Objeto: substitui. */
  imagem: imageInput.nullable().optional(),
};

/** Para onde o post vai: rascunho, um horário da agenda ou o próximo horário livre de hoje (nova tentativa). */
export const whenInput = z.discriminatedUnion('tipo', [
  z.object({ tipo: z.literal('rascunho') }),
  z.object({ tipo: z.literal('agenda'), dia: z.string(), hora: z.string() }),
  z.object({ tipo: z.literal('proximo-livre') }),
]);

export const createPostInput = z.object({ ...contentFields, quando: whenInput.optional() });
export const updatePostInput = z.object({ ...contentFields, quando: whenInput.optional() });

export type CreatePostInput = z.infer<typeof createPostInput>;
export type UpdatePostInput = z.infer<typeof updatePostInput>;
export type WhenInput = z.infer<typeof whenInput>;
