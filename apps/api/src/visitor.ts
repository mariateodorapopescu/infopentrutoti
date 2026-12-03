/**
 * „Amprenta” anonimă a unui vizitator: SHA-256(sare + IP + browser).
 * Ne ajută să oprim votul dublu fără să salvăm date personale: din hash nu poți
 * reconstrui IP-ul, iar fără „sare” (HASH_SALT, secretă) nici nu poți ghici prin încercări.
 */
import { createHash } from 'node:crypto';

export const visitorHash = (salt: string, ip: string, userAgent: string) =>
  createHash('sha256').update(`${salt}|${ip}|${userAgent}`).digest('hex');
