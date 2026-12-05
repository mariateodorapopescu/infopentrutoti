import { describe, expect, it } from 'vitest';
import { contactMessages } from '../src/db/schema.js';
import { makeApp } from './helpers.js';

describe('articole', () => {
  it('numără vizualizările și le întoarce în statistici', async () => {
    const { post, get } = await makeApp();
    await post('/api/articles/usb-3-1/view', {});
    const res = await post('/api/articles/usb-3-1/view', {});
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ slug: 'usb-3-1', views: 2 });
    expect(await (await get('/api/articles/usb-3-1/stats')).json()).toMatchObject({ views: 2 });
  });

  it('refuză slug-uri care nu există (nu umplem baza de date cu gunoi)', async () => {
    const { post } = await makeApp();
    const res = await post('/api/articles/inventat/view', {});
    expect(res.status).toBe(404);
  });

  it('acceptă un singur feedback per vizitator', async () => {
    const { post } = await makeApp();
    const first = await post('/api/articles/fisiere-cpp/feedback', { helpful: true });
    expect(first.status).toBe(201);
    const again = await post('/api/articles/fisiere-cpp/feedback', { helpful: false });
    expect(again.status).toBe(200);
    expect(await again.json()).toMatchObject({ helpful: 1, notHelpful: 0, accepted: false });
    const other = await post('/api/articles/fisiere-cpp/feedback', { helpful: false }, '2.2.2.2');
    expect(await other.json()).toMatchObject({ helpful: 1, notHelpful: 1, accepted: true });
  });

  it('validează corpul cererii', async () => {
    const { post } = await makeApp();
    expect((await post('/api/articles/fisiere-cpp/feedback', { helpful: 'da' })).status).toBe(400);
    expect((await post('/api/articles/fisiere-cpp/feedback', '{nu e json')).status).toBe(400);
  });

  it('ordonează cele mai citite articole', async () => {
    const { post, get } = await makeApp();
    for (let i = 0; i < 3; i++) await post('/api/articles/algoritm-cifre/view', {});
    await post('/api/articles/usb-3-1/view', {});
    const res = await get('/api/articles/popular?limit=2');
    expect(await res.json()).toEqual({ items: [{ slug: 'algoritm-cifre', views: 3 }, { slug: 'usb-3-1', views: 1 }] });
  });
});

describe('sondaje', () => {
  it('un vizitator, un vot', async () => {
    const { post, get } = await makeApp();
    const a = await post('/api/polls/android-vs-ios/vote', { option: 'android' });
    expect(a.status).toBe(201);
    const b = await post('/api/polls/android-vs-ios/vote', { option: 'ios' });
    expect(await b.json()).toMatchObject({ accepted: false, voted: 'android', total: 1 });
    await post('/api/polls/android-vs-ios/vote', { option: 'ios' }, '3.3.3.3');
    const res = await (await get('/api/polls/android-vs-ios')).json();
    expect(res).toMatchObject({ counts: { android: 1, ios: 1 }, total: 2, voted: 'android' });
  });

  it('respinge opțiuni și sondaje inexistente', async () => {
    const { post } = await makeApp();
    expect((await post('/api/polls/android-vs-ios/vote', { option: 'windows-phone' })).status).toBe(400);
    expect((await post('/api/polls/nu-exista/vote', { option: 'x' })).status).toBe(404);
  });
});

describe('contact', () => {
  const valid = { name: 'Ana', email: 'ana@example.com', message: 'Salut! Mi-a plăcut articolul despre BIOS.' };

  it('salvează mesajele valide', async () => {
    const { post, db } = await makeApp();
    expect((await post('/api/contact', valid)).status).toBe(201);
    expect(await db.select().from(contactMessages)).toHaveLength(1);
  });

  it('ignoră în tăcere roboții prinși de honeypot', async () => {
    const { post, db } = await makeApp();
    const res = await post('/api/contact', { ...valid, website: 'http://spam.example' });
    expect(res.status).toBe(202);
    expect(await db.select().from(contactMessages)).toHaveLength(0);
  });

  it('explică ce e greșit', async () => {
    const { post } = await makeApp();
    const res = await post('/api/contact', { ...valid, email: 'nu-e-email' });
    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(/e-mail/);
  });

  it('limitează numărul de mesaje pe oră', async () => {
    const { post } = await makeApp({ contactPerHour: 2 });
    await post('/api/contact', valid);
    await post('/api/contact', valid);
    const res = await post('/api/contact', valid);
    expect(res.status).toBe(429);
    expect(res.headers.get('retry-after')).toBeTruthy();
  });
});

describe('securitate și infrastructură', () => {
  it('trimite antete de securitate', async () => {
    const { get } = await makeApp();
    const res = await get('/health');
    expect(res.status).toBe(200);
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
  });

  it('CORS: doar site-urile din listă primesc acces', async () => {
    const { app } = await makeApp();
    const ok = await app.request('/api/articles/popular', { headers: { origin: 'https://site.test' } });
    expect(ok.headers.get('access-control-allow-origin')).toBe('https://site.test');
    const bad = await app.request('/api/articles/popular', { headers: { origin: 'https://rau.test' } });
    expect(bad.headers.get('access-control-allow-origin')).toBeNull();
  });

  it('respinge cererile prea mari', async () => {
    const { post } = await makeApp();
    const res = await post('/api/contact', { name: 'A', email: 'a@b.ro', message: 'x'.repeat(20_000) });
    expect(res.status).toBe(413);
  });

  it('limitează scrierile pe minut', async () => {
    const { post } = await makeApp({ writesPerMinute: 3 });
    for (let i = 0; i < 3; i++) expect((await post('/api/articles/usb-3-1/view', {})).status).toBe(200);
    expect((await post('/api/articles/usb-3-1/view', {})).status).toBe(429);
    // alt IP are propriul contor
    expect((await post('/api/articles/usb-3-1/view', {}, '9.9.9.9')).status).toBe(200);
  });

  it('rute necunoscute întorc 404 în JSON', async () => {
    const { get } = await makeApp();
    const res = await get('/nu-exista');
    expect(res.status).toBe(404);
    expect(await res.json()).toHaveProperty('error');
  });
});

describe('articole din baza de date', () => {
  it('listează cele 19 articole publicate, în ordinea categoriilor', async () => {
    const { get } = await makeApp();
    const { items } = await (await get('/api/articles')).json();
    expect(items).toHaveLength(19);
    expect(items[0].category).toBe('diverse');
    expect(items.at(-1).category).toBe('facultate');
    expect(items.at(-1).subject).toBe('uso');
    const tic = await (await get('/api/articles?category=tic')).json();
    expect(tic.items.every((a: { category: string }) => a.category === 'tic')).toBe(true);
  });

  it('întoarce articolul cu HTML, cuprins și vecini', async () => {
    const { get } = await makeApp();
    const a = await (await get('/api/articles/notiuni-algoritm')).json();
    expect(a.bodyHtml).toContain('<h2 id="ce-este-un-algoritm">');
    expect(a.toc[0]).toEqual({ slug: 'ce-este-un-algoritm', text: 'Ce este un algoritm?' });
    expect(a).not.toHaveProperty('bodyMd');
    expect(a.prev ?? a.next).toBeTruthy();
    const w = await (await get('/api/articles/instalare-windows-10')).json();
    expect(w.coverUrl).toBe('/uploads/soo2.png');
    expect(w.steps).toHaveLength(17);
  });

  it('laboratoarele de facultate au materie și vecini doar din aceeași materie', async () => {
    const { get } = await makeApp();
    const lab8 = await (await get('/api/articles/uso-lab-08-git-github')).json();
    expect(lab8.subject).toBe('uso');
    expect(lab8.prev).toBeNull();
    expect(lab8.next.slug).toBe('uso-lab-09-utilizatori-permisiuni');
    const lab9 = await (await get('/api/articles/uso-lab-09-utilizatori-permisiuni')).json();
    expect(lab9.lab).toBe('chmod');
    expect(lab9.next).toBeNull();
    // pipe-ul scăpat din tabel ajunge în pagină fără backslash
    expect(lab9.bodyHtml).toContain('| sudo tee -a /etc/f');
    expect(lab9.bodyHtml).not.toContain('\\|');
    const last = (await (await get('/api/articles?category=probleme')).json()).items.at(-1);
    expect((await (await get(`/api/articles/${last.slug}`)).json()).next).toBeNull();
  });

  it('colorează codul C++ cu Shiki', async () => {
    const { get } = await makeApp();
    const a = await (await get('/api/articles/fisiere-cpp')).json();
    expect(a.bodyHtml).toMatch(/<pre class="shiki vesper"/);
    expect(a.bodyHtml).toMatch(/style="color:#[0-9A-F]+/i);
  });

  it('caută fără să conteze diacriticele', async () => {
    const { get } = await makeApp();
    const r1 = await (await get('/api/search?q=functii')).json();
    const r2 = await (await get('/api/search?q=funcții')).json();
    expect(r1.items.length).toBeGreaterThan(0);
    expect(r1.items.map((i: { slug: string }) => i.slug)).toEqual(r2.items.map((i: { slug: string }) => i.slug));
    expect((await (await get('/api/search?q=%25%25')).json()).items).toEqual([]);
  });

  it('servește imaginile încărcate, dar nu și căi ciudate', async () => {
    const { get } = await makeApp();
    const img = await get('/uploads/so1.jpg');
    expect(img.status).toBe(200);
    expect(img.headers.get('content-type')).toBe('image/jpeg');
    expect((await get('/uploads/..%2F..%2Fetc%2Fpasswd')).status).toBe(404);
    expect((await get('/uploads/nu-exista.jpg')).status).toBe(404);
  });
});

describe('CSRF', () => {
  it('refuză scrierile venite de pe alt site', async () => {
    const { post } = await makeApp();
    expect((await post('/api/articles/usb-3-1/view', {}, { origin: 'https://rau.test' })).status).toBe(403);
    expect((await post('/api/auth/login', { email: 'a@b.ro', password: 'x' }, { origin: 'https://rau.test' })).status).toBe(403);
  });
});
