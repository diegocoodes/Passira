import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { CardapioWebError } from './errors';

export const hashOpaque = (value: string) => createHash('sha256').update(value).digest('hex');
export const opaque = () => randomBytes(32).toString('base64url');
export function createPkce() {
  const verifier = opaque();
  return { verifier, challenge: createHash('sha256').update(verifier).digest('base64url') };
}
export function encrypt(value: string, key: Buffer, context: string) {
  const nonce = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, nonce);
  cipher.setAAD(Buffer.from(context));
  const ciphertext = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
  return ['v1', nonce.toString('base64url'), cipher.getAuthTag().toString('base64url'), ciphertext.toString('base64url')].join('.');
}
export function decrypt(value: string, key: Buffer, context: string) {
  try {
    const [version, nonce, tag, ciphertext, extra] = value.split('.');
    if (version !== 'v1' || extra || !nonce || !tag || !ciphertext) throw new Error();
    const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(nonce, 'base64url'));
    decipher.setAAD(Buffer.from(context));
    decipher.setAuthTag(Buffer.from(tag, 'base64url'));
    return Buffer.concat([decipher.update(Buffer.from(ciphertext, 'base64url')), decipher.final()]).toString('utf8');
  } catch { throw new CardapioWebError('CARDAPIO_WEB_DECRYPTION_FAILED', 503, 'Não foi possível ler as credenciais protegidas. Revise a chave no servidor ou reconecte a integração.'); }
}
