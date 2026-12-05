import { describe, expect, it } from 'vitest';
import { makeApp } from './helpers.js';

const draft = {
  slug: 'instalare-windows-11',
  title: 'Instalarea Windows 11',
  description: 'Pașii pentru instalarea Windows 11 de pe un stick USB.',
  category: 'tic',
  bodyMd: '## Pregătirea\n\nAi nevoie de un stick de **8 GB**.\n\n<script>alert(1)</script>\n\n[rău](javascript:alert(1))',
};

describe('acces', () => {
  it('vizitatorii și utilizatorii obișnuiți nu intră în /api/admin', async () => {
    const { get, signUp } = await makeApp();
    expect((await get('/api/admin/stats')).status).toBe(401);
    const { cookie } = await signUp();
    expect((await get('/api/admin/stats', { cookie })).status).toBe(403);
  });
});

describe('articole', () => {
  it('ciornă → publicat → retras → șters', async () => {
    const { post, put, del, get, adminCookie } = await makeApp();
    const cookie = await adminCookie();
    expect((await post('/api/admin/articles', draft, { cookie })).status).toBe(201);
    // ciorna nu apare public
    expect((await get('/api/articles/instalare-windows-11')).status).toBe(404);
    expect((await get('/api/admin/articles/instalare-windows-11', { cookie })).status).toBe(200);

    expect((await post('/api/admin/articles/instalare-windows-11/publish', {}, { cookie })).status).toBe(200);
    const pub = await (await get('/api/articles/instalare-windows-11')).json();
    expect(pub.title).toBe('Instalarea Windows 11');
    // HTML-ul e curățat: fără <script>, fără link javascript:
    expect(pub.bodyHtml).not.toContain('<script');
    expect(pub.bodyHtml).not.toContain('href="javascript');
    expect(pub.bodyHtml).toContain('<strong>8 GB</strong>');

    const { slug: _s, ...rest } = draft;
    expect((await put('/api/admin/articles/instalare-windows-11', { ...rest, title: 'Windows 11, pas cu pas' }, { cookie })).status).toBe(200);
    expect((await (await get('/api/articles/instalare-windows-11')).json()).title).toBe('Windows 11, pas cu pas');

    await post('/api/articles/instalare-windows-11/view', {});
    expect((await post('/api/admin/articles/instalare-windows-11/unpublish', {}, { cookie })).status).toBe(200);
    expect((await get('/api/articles/instalare-windows-11')).status).toBe(404);
    expect((await post('/api/articles/instalare-windows-11/view', {})).status).toBe(404);

    expect((await del('/api/admin/articles/instalare-windows-11', undefined, { cookie })).status).toBe(200);
    expect((await get('/api/admin/articles/instalare-windows-11', { cookie })).status).toBe(404);
  });

  it('validează datele și refuză adrese duplicate', async () => {
    const { post, adminCookie } = await makeApp();
    const cookie = await adminCookie();
    const bad = await post('/api/admin/articles', { ...draft, slug: 'Cu Spatii', category: 'nu-exista' }, { cookie });
    expect(bad.status).toBe(400);
    expect((await post('/api/admin/articles', { ...draft, slug: 'usb-3-1' }, { cookie })).status).toBe(409);
    const evil = await post('/api/admin/articles', { ...draft, slug: 'img-rea', coverUrl: 'javascript:alert(1)' }, { cookie });
    expect(evil.status).toBe(400);
  });
});

describe('facultate', () => {
  const lab = { ...draft, slug: 'mps-lab-01-echipa', title: 'Laboratorul 1 MPS', category: 'facultate' };

  it('cere materia la facultate și o refuză în rest', async () => {
    const { post, adminCookie } = await makeApp();
    const cookie = await adminCookie();
    const missing = await post('/api/admin/articles', lab, { cookie });
    expect(missing.status).toBe(400);
    expect(JSON.stringify(await missing.json())).toContain('Alege materia');
    expect((await post('/api/admin/articles', { ...draft, slug: 'tic-cu-materie', subject: 'uso' }, { cookie })).status).toBe(400);
    expect((await post('/api/admin/articles', { ...lab, subject: 'nu-exista' }, { cookie })).status).toBe(400);
    expect((await post('/api/admin/articles', { ...lab, subject: 'mps' }, { cookie })).status).toBe(201);
  });

  it('baza de date respinge și ea o materie fără categoria facultate', async () => {
    const { db } = await makeApp();
    const { sql } = await import('drizzle-orm');
    await expect(db.execute(sql`update articles set subject = 'uso' where slug = 'usb-3-1'`)).rejects.toThrow();
  });
});

describe('importul din seed/', () => {
  it('adaugă o singură dată articolele noi și nu învie ce a șters adminul', async () => {
    const { db, del, get, adminCookie } = await makeApp();
    const { seedContent } = await import('../src/content/seed.js');
    const { mkdtempSync } = await import('node:fs');
    const { tmpdir } = await import('node:os');
    const { join } = await import('node:path');
    const { sql } = await import('drizzle-orm');
    const dir = mkdtempSync(join(tmpdir(), 'ipt-seed-'));
    // totul e deja importat: a doua rulare nu face nimic
    expect(await seedContent(db, dir, () => {})).toBe(0);

    // adminul șterge un laborator: la repornire nu reapare
    const cookie = await adminCookie();
    expect((await del('/api/admin/articles/uso-lab-08-git-github', undefined, { cookie })).status).toBe(200);
    expect(await seedContent(db, dir, () => {})).toBe(0);
    expect((await get('/api/articles/uso-lab-08-git-github')).status).toBe(404);

    // o bază veche, din care lipsește înregistrarea laboratorului 9, îl primește la pornire
    await db.execute(sql`delete from articles where slug = 'uso-lab-09-utilizatori-permisiuni'`);
    await db.execute(sql`delete from content_seed where slug = 'uso-lab-09-utilizatori-permisiuni'`);
    expect(await seedContent(db, dir, () => {})).toBe(1);
    expect((await get('/api/articles/uso-lab-09-utilizatori-permisiuni')).status).toBe(200);
  });
});

describe('imagini', () => {
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);

  it('acceptă imagini adevărate și le dă un nume aleator', async () => {
    const { upload, get, del, adminCookie } = await makeApp();
    const cookie = await adminCookie();
    const res = await upload(new File([png], 'poza mea.png', { type: 'image/png' }), { cookie });
    expect(res.status).toBe(201);
    const up = await res.json();
    expect(up.url).toMatch(/^\/uploads\/[0-9a-f-]{36}\.png$/);
    expect((await get(up.url)).status).toBe(200);
    expect((await del(`/api/admin/uploads/${up.id}`, undefined, { cookie })).status).toBe(200);
    expect((await get(up.url)).status).toBe(404);
  });

  it('refuză fișiere care doar pretind că sunt imagini', async () => {
    const { upload, adminCookie } = await makeApp();
    const cookie = await adminCookie();
    const fake = new File(['<svg onload="alert(1)"/>'], 'poza.png', { type: 'image/png' });
    expect((await upload(fake, { cookie })).status).toBe(400);
  });
});

describe('statistici, mesaje și utilizatori', () => {
  it('numără vizualizările pe zile și arată topul', async () => {
    const { post, get, adminCookie } = await makeApp();
    const cookie = await adminCookie();
    for (let i = 0; i < 3; i++) await post('/api/articles/usb-3-1/view', {});
    await post('/api/articles/fisiere-cpp/view', {});
    await post('/api/articles/fisiere-cpp/feedback', { helpful: true });
    const s = await (await get('/api/admin/stats?days=7', { cookie })).json();
    expect(s.series).toHaveLength(7);
    expect(s.series.at(-1).views).toBe(4);
    expect(s.top[0]).toMatchObject({ slug: 'usb-3-1', views: 3 });
    expect(s.articles).toEqual({ published: 19, drafts: 0 });
    expect(s.feedback).toEqual({ helpful: 1, total: 1 });
    expect(s.polls[0].pollId).toBe('android-vs-ios');
  });

  it('mesajele de contact se pot marca citite și șterge', async () => {
    const { post, get, del, adminCookie } = await makeApp();
    const cookie = await adminCookie();
    await post('/api/contact', { name: 'Ana', email: 'ana@example.com', message: 'Salut, am o întrebare.' });
    const { items } = await (await get('/api/admin/messages', { cookie })).json();
    expect(items).toHaveLength(1);
    await post(`/api/admin/messages/${items[0].id}/read`, {}, { cookie });
    expect((await (await get('/api/admin/stats', { cookie })).json()).unreadMessages).toBe(0);
    expect((await del(`/api/admin/messages/${items[0].id}`, undefined, { cookie })).status).toBe(200);
  });

  it('adminul poate numi alți administratori, dar nu își schimbă singur rolul', async () => {
    const { put, get, signUp, adminCookie } = await makeApp();
    const cookie = await adminCookie();
    await signUp();
    const { items } = await (await get('/api/admin/users', { cookie })).json();
    const ana = items.find((u: { email: string }) => u.email === 'ana@example.com');
    const me = items.find((u: { email: string }) => u.email === 'admin@site.test');
    expect(ana).not.toHaveProperty('passwordHash');
    expect((await put(`/api/admin/users/${ana.id}/role`, { role: 'admin' }, { cookie })).status).toBe(200);
    expect((await put(`/api/admin/users/${me.id}/role`, { role: 'user' }, { cookie })).status).toBe(400);
  });
});
