import { eq } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { passwordResets, sessions, users } from '../src/db/schema.js';
import { makeApp, sessionCookie } from './helpers.js';

describe('înregistrare și conectare', () => {
  it('creează contul, îl conectează și nu salvează parola în clar', async () => {
    const { signUp, get, db } = await makeApp();
    const { res, cookie } = await signUp('Ana@Example.com');
    expect(res.status).toBe(201);
    const setCookie = res.headers.get('set-cookie')!;
    expect(setCookie).toMatch(/HttpOnly/i);
    expect(setCookie).toMatch(/SameSite=Lax/i);
    expect(setCookie).toMatch(/Secure/i);
    const me = await (await get('/api/auth/me', { cookie })).json();
    expect(me.user).toMatchObject({ email: 'ana@example.com', role: 'user' });
    const [row] = await db.select().from(users);
    expect(row!.passwordHash).toMatch(/^scrypt\$/);
    expect(row!.passwordHash).not.toContain('o-parola-lunga-123');
    // în baza de date stă doar hash-ul token-ului, nu token-ul din cookie
    const [s] = await db.select().from(sessions);
    expect(cookie).not.toContain(s!.idHash);
  });

  it('cere o parolă de minim 10 caractere și refuză e-mailurile duplicate', async () => {
    const { post, signUp } = await makeApp();
    const short = await post('/api/auth/register', { name: 'Ana', email: 'a@b.ro', password: 'scurta' });
    expect(short.status).toBe(400);
    expect((await short.json()).error).toMatch(/10 caractere/);
    await signUp();
    expect((await signUp('ANA@example.com')).res.status).toBe(409);
  });

  it('același mesaj pentru cont inexistent și parolă greșită', async () => {
    const { post, signUp } = await makeApp();
    await signUp();
    const wrong = await post('/api/auth/login', { email: 'ana@example.com', password: 'gresita-123456' });
    const missing = await post('/api/auth/login', { email: 'nimeni@example.com', password: 'gresita-123456' });
    expect(wrong.status).toBe(401);
    expect(missing.status).toBe(401);
    expect(await wrong.json()).toEqual(await missing.json());
  });

  it('deconectarea închide sesiunea pe server', async () => {
    const { post, get, signUp } = await makeApp();
    const { cookie } = await signUp();
    await post('/api/auth/logout', {}, { cookie });
    expect((await get('/api/auth/me', { cookie })).status).toBe(401);
  });

  it('limitează încercările de conectare', async () => {
    const { post } = await makeApp({ authPer15Min: 3 });
    for (let i = 0; i < 3; i++) await post('/api/auth/login', { email: 'x@y.ro', password: 'aaaaaaaaaaa' });
    expect((await post('/api/auth/login', { email: 'x@y.ro', password: 'aaaaaaaaaaa' })).status).toBe(429);
  });
});

describe('am uitat parola', () => {
  const linkFrom = (text: string) => /token=([\w-]+)/.exec(text)![1]!;

  it('trimite un link, schimbă parola o singură dată și închide sesiunile vechi', async () => {
    const { post, get, signUp, mails, db } = await makeApp();
    const { cookie: oldSession } = await signUp();
    const res = await post('/api/auth/forgot', { email: 'ana@example.com' });
    expect(res.status).toBe(202);
    expect(mails).toHaveLength(1);
    expect(mails[0]!.to).toBe('ana@example.com');
    expect(mails[0]!.text).toContain('https://site.test/cont/resetare-parola?token=');
    const token = linkFrom(mails[0]!.text);
    // token-ul nu e salvat în clar
    const [row] = await db.select().from(passwordResets);
    expect(row!.tokenHash).not.toBe(token);

    expect((await post('/api/auth/reset', { token, password: 'parola-noua-9876' })).status).toBe(200);
    expect((await post('/api/auth/reset', { token, password: 'alta-parola-9876' })).status).toBe(400);
    expect((await get('/api/auth/me', { cookie: oldSession })).status).toBe(401);
    expect((await post('/api/auth/login', { email: 'ana@example.com', password: 'o-parola-lunga-123' })).status).toBe(401);
    expect((await post('/api/auth/login', { email: 'ana@example.com', password: 'parola-noua-9876' })).status).toBe(200);
  });

  it('nu dezvăluie dacă adresa are cont', async () => {
    const { post, mails } = await makeApp();
    const res = await post('/api/auth/forgot', { email: 'nimeni@example.com' });
    expect(res.status).toBe(202);
    expect(mails).toHaveLength(0);
  });

  it('linkul expiră după o oră', async () => {
    const { post, signUp, mails, db } = await makeApp();
    await signUp();
    await post('/api/auth/forgot', { email: 'ana@example.com' });
    await db.update(passwordResets).set({ expiresAt: new Date(Date.now() - 1000) });
    const res = await post('/api/auth/reset', { token: linkFrom(mails[0]!.text), password: 'parola-noua-9876' });
    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(/nu mai este valabil/);
  });

  it('o cerere nouă anulează linkul vechi', async () => {
    const { post, signUp, mails } = await makeApp();
    await signUp();
    await post('/api/auth/forgot', { email: 'ana@example.com' });
    await post('/api/auth/forgot', { email: 'ana@example.com' });
    expect((await post('/api/auth/reset', { token: linkFrom(mails[0]!.text), password: 'parola-noua-9876' })).status).toBe(400);
    expect((await post('/api/auth/reset', { token: linkFrom(mails[1]!.text), password: 'parola-noua-9876' })).status).toBe(200);
  });
});

describe('contul meu', () => {
  it('schimbă parola și păstrează sesiunea curentă', async () => {
    const { post, get, signUp } = await makeApp();
    const { cookie } = await signUp();
    const other = sessionCookie(await post('/api/auth/login', { email: 'ana@example.com', password: 'o-parola-lunga-123' }));
    expect((await post('/api/account/password', { current: 'gresita-1234', next: 'parola-noua-9876' }, { cookie })).status).toBe(400);
    expect((await post('/api/account/password', { current: 'o-parola-lunga-123', next: 'parola-noua-9876' }, { cookie })).status).toBe(200);
    expect((await get('/api/auth/me', { cookie })).status).toBe(200);
    expect((await get('/api/auth/me', { cookie: other })).status).toBe(401);
  });

  it('șterge contul doar cu parola corectă', async () => {
    const { del, signUp, db } = await makeApp();
    const { cookie } = await signUp();
    expect((await del('/api/account', { password: 'gresita' }, { cookie })).status).toBe(400);
    expect((await del('/api/account', { password: 'o-parola-lunga-123' }, { cookie })).status).toBe(200);
    expect(await db.select().from(users).where(eq(users.email, 'ana@example.com'))).toHaveLength(0);
  });
});
