import { describe, expect, it } from 'vitest';
import { makeApp } from './helpers.js';

describe('articole', () => {
  it('numără vizualizările și le întoarce în statistici', async () => {
    const { post, get } = makeApp();
    await post('/api/articles/usb-3-1/view', {});
    const res = await post('/api/articles/usb-3-1/view', {});
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ slug: 'usb-3-1', views: 2 });
    expect(await (await get('/api/articles/usb-3-1/stats')).json()).toMatchObject({ views: 2 });
  });

  it('refuză slug-uri care nu există (nu umplem baza de date cu gunoi)', async () => {
    const { post } = makeApp();
    const res = await post('/api/articles/inventat/view', {});
    expect(res.status).toBe(404);
  });

  it('acceptă un singur feedback per vizitator', async () => {
    const { post } = makeApp();
    const first = await post('/api/articles/fisiere-cpp/feedback', { helpful: true });
    expect(first.status).toBe(201);
    const again = await post('/api/articles/fisiere-cpp/feedback', { helpful: false });
    expect(again.status).toBe(200);
    expect(await again.json()).toMatchObject({ helpful: 1, notHelpful: 0, accepted: false });
    const other = await post('/api/articles/fisiere-cpp/feedback', { helpful: false }, '2.2.2.2');
    expect(await other.json()).toMatchObject({ helpful: 1, notHelpful: 1, accepted: true });
  });

  it('validează corpul cererii', async () => {
    const { post } = makeApp();
    expect((await post('/api/articles/fisiere-cpp/feedback', { helpful: 'da' })).status).toBe(400);
    expect((await post('/api/articles/fisiere-cpp/feedback', '{nu e json')).status).toBe(400);
  });

  it('ordonează cele mai citite articole', async () => {
    const { post, get } = makeApp();
    for (let i = 0; i < 3; i++) await post('/api/articles/algoritm-cifre/view', {});
    await post('/api/articles/usb-3-1/view', {});
    const res = await get('/api/articles/popular?limit=2');
    expect(await res.json()).toEqual({ items: [{ slug: 'algoritm-cifre', views: 3 }, { slug: 'usb-3-1', views: 1 }] });
  });
});

describe('sondaje', () => {
  it('un vizitator, un vot', async () => {
    const { post, get } = makeApp();
    const a = await post('/api/polls/android-vs-ios/vote', { option: 'android' });
    expect(a.status).toBe(201);
    const b = await post('/api/polls/android-vs-ios/vote', { option: 'ios' });
    expect(await b.json()).toMatchObject({ accepted: false, voted: 'android', total: 1 });
    await post('/api/polls/android-vs-ios/vote', { option: 'ios' }, '3.3.3.3');
    const res = await (await get('/api/polls/android-vs-ios')).json();
    expect(res).toMatchObject({ counts: { android: 1, ios: 1 }, total: 2, voted: 'android' });
  });

  it('respinge opțiuni și sondaje inexistente', async () => {
    const { post } = makeApp();
    expect((await post('/api/polls/android-vs-ios/vote', { option: 'windows-phone' })).status).toBe(400);
    expect((await post('/api/polls/nu-exista/vote', { option: 'x' })).status).toBe(404);
  });
});

describe('contact', () => {
  const valid = { name: 'Ana', email: 'ana@example.com', message: 'Salut! Mi-a plăcut articolul despre BIOS.' };

  it('salvează mesajele valide', async () => {
    const { post, store } = makeApp();
    expect((await post('/api/contact', valid)).status).toBe(201);
    expect(store.contacts).toHaveLength(1);
  });

  it('ignoră în tăcere roboții prinși de honeypot', async () => {
    const { post, store } = makeApp();
    const res = await post('/api/contact', { ...valid, website: 'http://spam.example' });
    expect(res.status).toBe(202);
    expect(store.contacts).toHaveLength(0);
  });

  it('explică ce e greșit', async () => {
    const { post } = makeApp();
    const res = await post('/api/contact', { ...valid, email: 'nu-e-email' });
    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(/e-mail/);
  });

  it('limitează numărul de mesaje pe oră', async () => {
    const { post } = makeApp({ contactPerHour: 2 });
    await post('/api/contact', valid);
    await post('/api/contact', valid);
    const res = await post('/api/contact', valid);
    expect(res.status).toBe(429);
    expect(res.headers.get('retry-after')).toBeTruthy();
  });
});

describe('securitate și infrastructură', () => {
  it('trimite antete de securitate', async () => {
    const { get } = makeApp();
    const res = await get('/health');
    expect(res.status).toBe(200);
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
  });

  it('CORS: doar site-urile din listă primesc acces', async () => {
    const { app } = makeApp();
    const ok = await app.request('/api/articles/popular', { headers: { origin: 'https://site.test' } });
    expect(ok.headers.get('access-control-allow-origin')).toBe('https://site.test');
    const bad = await app.request('/api/articles/popular', { headers: { origin: 'https://rau.test' } });
    expect(bad.headers.get('access-control-allow-origin')).toBeNull();
  });

  it('respinge cererile prea mari', async () => {
    const { post } = makeApp();
    const res = await post('/api/contact', { name: 'A', email: 'a@b.ro', message: 'x'.repeat(20_000) });
    expect(res.status).toBe(413);
  });

  it('limitează scrierile pe minut', async () => {
    const { post } = makeApp({ writesPerMinute: 3 });
    for (let i = 0; i < 3; i++) expect((await post('/api/articles/usb-3-1/view', {})).status).toBe(200);
    expect((await post('/api/articles/usb-3-1/view', {})).status).toBe(429);
    // alt IP are propriul contor
    expect((await post('/api/articles/usb-3-1/view', {}, '9.9.9.9')).status).toBe(200);
  });

  it('rute necunoscute întorc 404 în JSON', async () => {
    const { get } = makeApp();
    const res = await get('/nu-exista');
    expect(res.status).toBe(404);
    expect(await res.json()).toHaveProperty('error');
  });
});
