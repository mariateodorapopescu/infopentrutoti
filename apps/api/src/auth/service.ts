/**
 * Conturi și sesiuni: înregistrare, conectare, deconectare, resetarea parolei.
 *
 * Cum funcționează o sesiune:
 *  1. La conectare generăm un token aleator și îl trimitem browserului într-un cookie HttpOnly
 *     (JavaScript-ul din pagină nu-l poate citi, deci un eventual XSS nu-l poate fura).
 *  2. În baza de date salvăm doar SHA-256(token) + data expirării.
 *  3. La fiecare cerere, hash-uim cookie-ul primit și căutăm sesiunea. Deconectarea șterge rândul.
 */
import { and, eq, gt, isNull, lt, sql } from 'drizzle-orm';
import type { Db } from '../db/client.js';
import { passwordResets, sessions, users } from '../db/schema.js';
import { hashPassword, newToken, sha256, verifyPassword, type ScryptParams } from './crypto.js';

export const SESSION_DAYS = 14;
export const RESET_MINUTES = 60;

export interface PublicUser { id: number; email: string; name: string; role: 'user' | 'admin'; createdAt: Date }
const publicCols = { id: users.id, email: users.email, name: users.name, role: users.role, createdAt: users.createdAt };
const asUser = (u: { role: string } & Omit<PublicUser, 'role'>) => u as PublicUser;
export const normEmail = (e: string) => e.trim().toLowerCase();

export function createAuth(db: Db, scrypt?: ScryptParams) {
  // hash „de umplutură”, folosit când e-mailul nu există, ca răspunsul să dureze la fel
  // (altfel, după timpul de răspuns s-ar putea afla ce adrese au cont)
  let dummy: Promise<string> | null = null;
  const dummyHash = () => (dummy ??= hashPassword('parola-care-nu-exista', scrypt));

  async function startSession(userId: number) {
    const token = newToken();
    const expiresAt = new Date(Date.now() + SESSION_DAYS * 86_400_000);
    await db.insert(sessions).values({ idHash: sha256(token), userId, expiresAt });
    await db.update(users).set({ lastLoginAt: new Date() }).where(eq(users.id, userId));
    return { token, expiresAt };
  }

  return {
    async register(input: { name: string; email: string; password: string }, role: 'user' | 'admin' = 'user') {
      const passwordHash = await hashPassword(input.password, scrypt);
      const [user] = await db
        .insert(users)
        .values({ name: input.name.trim(), email: normEmail(input.email), passwordHash, role })
        .onConflictDoNothing()
        .returning(publicCols);
      return user ? asUser(user) : null;
    },

    async login(email: string, password: string) {
      const [u] = await db.select().from(users).where(eq(users.email, normEmail(email)));
      if (!u) {
        await verifyPassword(password, await dummyHash());
        return null;
      }
      if (!(await verifyPassword(password, u.passwordHash))) return null;
      return { user: asUser({ id: u.id, email: u.email, name: u.name, role: u.role, createdAt: u.createdAt }), ...(await startSession(u.id)) };
    },

    startSession,

    /** Verifică parola unui cont, fără să deschidă o sesiune (ex: confirmare la ștergerea contului). */
    async checkPassword(userId: number, password: string) {
      const [u] = await db.select({ h: users.passwordHash }).from(users).where(eq(users.id, userId));
      return Boolean(u && (await verifyPassword(password, u.h)));
    },

    async userFromToken(token: string | undefined): Promise<PublicUser | null> {
      if (!token || token.length > 100) return null;
      const [row] = await db
        .select(publicCols)
        .from(sessions)
        .innerJoin(users, eq(users.id, sessions.userId))
        .where(and(eq(sessions.idHash, sha256(token)), gt(sessions.expiresAt, new Date())));
      return row ? asUser(row) : null;
    },

    async logout(token: string | undefined) {
      if (token) await db.delete(sessions).where(eq(sessions.idHash, sha256(token)));
    },

    /** Creează un token de resetare. Întoarce null dacă adresa nu are cont (apelantul NU spune asta clientului). */
    async createReset(email: string) {
      const [u] = await db.select({ id: users.id, name: users.name, email: users.email }).from(users).where(eq(users.email, normEmail(email)));
      if (!u) return null;
      // un singur link valabil o dată: cererile vechi, nefolosite, se anulează
      await db.delete(passwordResets).where(and(eq(passwordResets.userId, u.id), isNull(passwordResets.usedAt)));
      const token = newToken();
      await db.insert(passwordResets).values({
        tokenHash: sha256(token),
        userId: u.id,
        expiresAt: new Date(Date.now() + RESET_MINUTES * 60_000),
      });
      return { token, user: u };
    },

    /**
     * Folosește token-ul: îl marchează „folosit” ATOMIC (UPDATE ... WHERE used_at IS NULL), deci
     * două cereri simultane cu același link nu pot reuși amândouă. Apoi schimbă parola și închide
     * toate sesiunile vechi (dacă cineva îți furase sesiunea, a pierdut-o acum).
     */
    async resetPassword(token: string, newPassword: string) {
      const passwordHash = await hashPassword(newPassword, scrypt);
      return db.transaction(async (tx) => {
        const [used] = await tx
          .update(passwordResets)
          .set({ usedAt: new Date() })
          .where(and(eq(passwordResets.tokenHash, sha256(token)), isNull(passwordResets.usedAt), gt(passwordResets.expiresAt, new Date())))
          .returning({ userId: passwordResets.userId });
        if (!used) return false;
        await tx.update(users).set({ passwordHash }).where(eq(users.id, used.userId));
        await tx.delete(sessions).where(eq(sessions.userId, used.userId));
        return true;
      });
    },

    async changePassword(userId: number, current: string, next: string, keepToken?: string) {
      const [u] = await db.select({ h: users.passwordHash }).from(users).where(eq(users.id, userId));
      if (!u || !(await verifyPassword(current, u.h))) return false;
      await db.update(users).set({ passwordHash: await hashPassword(next, scrypt) }).where(eq(users.id, userId));
      // celelalte dispozitive sunt deconectate; cel curent rămâne conectat
      await db
        .delete(sessions)
        .where(and(eq(sessions.userId, userId), keepToken ? sql`${sessions.idHash} <> ${sha256(keepToken)}` : undefined));
      return true;
    },

    async deleteUser(userId: number) {
      await db.delete(users).where(eq(users.id, userId));
    },

    /** Curățenie periodică: sesiuni și linkuri de resetare expirate. */
    async purgeExpired() {
      const now = new Date();
      await db.delete(sessions).where(lt(sessions.expiresAt, now));
      await db.delete(passwordResets).where(lt(passwordResets.expiresAt, now));
    },

    /** Contul de administrator din variabilele de mediu ADMIN_EMAIL / ADMIN_PASSWORD (dacă nu există deja). */
    async ensureAdmin(email: string, password: string, log = console.log) {
      const [u] = await db.select({ id: users.id, role: users.role }).from(users).where(eq(users.email, normEmail(email)));
      if (u) {
        if (u.role !== 'admin') await db.update(users).set({ role: 'admin' }).where(eq(users.id, u.id));
        return;
      }
      await this.register({ name: 'Administrator', email, password }, 'admin');
      log(`Am creat contul de administrator ${normEmail(email)}.`);
    },
  };
}
export type Auth = ReturnType<typeof createAuth>;
