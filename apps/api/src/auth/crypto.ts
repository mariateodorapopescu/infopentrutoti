/**
 * Criptografia pentru conturi, doar cu modulul `node:crypto` (fără dependențe externe).
 *
 * PAROLE → scrypt. E un algoritm „lent intenționat” și care cere multă memorie: verificarea
 * unei parole durează ~0,2 s, ceea ce nu deranjează un om, dar face ca ghicirea a miliarde de
 * parole (atac cu plăci video) să fie nepractică. Parametrii urmează recomandarea OWASP
 * (N = 2^17, r = 8, p = 1). Fiecare parolă are propria „sare” aleatoare, deci două parole
 * identice dau hash-uri diferite.
 *
 * TOKEN-URI (sesiune, resetare) → 32 de octeți aleatori (256 de biți: imposibil de ghicit).
 * În baza de date păstrăm doar SHA-256 al lor. Aici un hash rapid e suficient, pentru că
 * token-ul e deja complet aleator (nu are ce „ghici” un atacator, spre deosebire de o parolă).
 */
import { createHash, randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from 'node:crypto';

export interface ScryptParams { N: number; r: number; p: number }
export const OWASP_SCRYPT: ScryptParams = { N: 2 ** 17, r: 8, p: 1 };
const KEYLEN = 64;

function scryptAsync(password: string, salt: Buffer, params: ScryptParams): Promise<Buffer> {
  const opts: ScryptOptions = { ...params, maxmem: 128 * params.N * params.r * 2 };
  return new Promise((resolve, reject) =>
    scrypt(password.normalize('NFKC'), salt, KEYLEN, opts, (err, key) => (err ? reject(err) : resolve(key))),
  );
}

/** Format salvat: scrypt$N$r$p$sare$hash (parametrii stau lângă hash, ca să-i putem crește pe viitor). */
export async function hashPassword(password: string, params: ScryptParams = OWASP_SCRYPT): Promise<string> {
  const salt = randomBytes(16);
  const key = await scryptAsync(password, salt, params);
  return ['scrypt', params.N, params.r, params.p, salt.toString('base64url'), key.toString('base64url')].join('$');
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [alg, N, r, p, salt, hash] = stored.split('$');
  if (alg !== 'scrypt' || !salt || !hash) return false;
  const expected = Buffer.from(hash, 'base64url');
  const actual = await scryptAsync(password, Buffer.from(salt, 'base64url'), { N: Number(N), r: Number(r), p: Number(p) });
  // comparație în timp constant: nu lasă să se „cronometreze” câte caractere se potrivesc
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export const newToken = () => randomBytes(32).toString('base64url');
export const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');
