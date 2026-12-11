/** Cifra AES-GCM para segredos guardados no banco (tokens das contas conectadas). */
const keyOf = async (secret: string): Promise<CryptoKey> =>
  crypto.subtle.importKey('raw', await crypto.subtle.digest('SHA-256', new TextEncoder().encode(secret)), 'AES-GCM', false, [
    'encrypt',
    'decrypt',
  ]);

const toB64 = (bytes: Uint8Array): string => btoa(String.fromCharCode(...bytes));
const fromB64 = (value: string): Uint8Array<ArrayBuffer> => Uint8Array.from(atob(value), (c) => c.charCodeAt(0));

export async function seal(secret: string, plain: string): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await keyOf(secret), new TextEncoder().encode(plain));
  return `${toB64(iv)}.${toB64(new Uint8Array(cipher))}`;
}

/** Falha (lança) se o segredo mudou ou o valor foi alterado. */
export async function unseal(secret: string, sealed: string): Promise<string> {
  const [iv = '', cipher = ''] = sealed.split('.');
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(iv) }, await keyOf(secret), fromB64(cipher));
  return new TextDecoder().decode(plain);
}
