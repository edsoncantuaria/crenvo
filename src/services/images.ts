import { RULES } from '../domain/rules';
import { AppError } from '../lib/errors';

export interface StoredImage {
  name: string;
  mime: string;
  data: string;
}

const SIGNATURES: Array<{ mime: string; check: (b: Uint8Array) => boolean }> = [
  { mime: 'image/png', check: (b) => [0x89, 0x50, 0x4e, 0x47].every((v, i) => b[i] === v) },
  { mime: 'image/jpeg', check: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  {
    mime: 'image/webp',
    check: (b) => [0x52, 0x49, 0x46, 0x46].every((v, i) => b[i] === v) && [0x57, 0x45, 0x42, 0x50].every((v, i) => b[8 + i] === v),
  },
];

const decode = (base64: string): Uint8Array<ArrayBuffer> => Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));

/** Aceita só PNG, JPEG ou WebP pela assinatura dos bytes (o tipo declarado não vale) e limita o tamanho. */
export function parseImage(input: { nome: string; dataUrl: string }): StoredImage {
  const match = /^data:image\/(?:png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(input.dataUrl);
  if (!match?.[1]) throw new AppError('imagem_invalida', 400);
  let bytes: Uint8Array<ArrayBuffer>;
  try {
    bytes = decode(match[1]);
  } catch {
    throw new AppError('imagem_invalida', 400);
  }
  if (bytes.length > RULES.imagemMaxBytes) throw new AppError('imagem_grande', 413, { limiteKb: RULES.imagemMaxBytes / 1024 });
  const kind = SIGNATURES.find((s) => s.check(bytes));
  if (!kind) throw new AppError('imagem_invalida', 400);
  return { name: input.nome.replace(/[\r\n]/g, ' ').slice(0, 120), mime: kind.mime, data: match[1] };
}

export const imageBytes = (data: string): Uint8Array<ArrayBuffer> => decode(data);
