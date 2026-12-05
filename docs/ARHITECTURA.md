# Arhitectura, pe înțeles

Documentul explică **de ce** arată proiectul așa. Fiecare alegere are o alternativă rezonabilă;
scriu și care e, ca să poți judeca singură.

## 1. Imaginea de ansamblu

```
                       ┌──────────────────────── Docker ────────────────────────┐
 Browser ──► :8090 ──► │ nginx ─┬─► web  (Astro pe Node, :4321) ──┐             │
                       │        │                                 │ (fetch)     │
                       │        ├─► api  (Express, :8787) ◄──────────┘             │
                       │        │     ├─► PostgreSQL 17 (db)                    │
                       │        │     └─► SMTP (Mailpit local / Brevo în prod.) │
                       │        └─► /uploads → api (imaginile încărcate)        │
                       └────────────────────────────────────────────────────────┘
```

**nginx** e singura „ușă” a aplicației. El decide unde merge fiecare cerere:
`/api/*`, `/uploads/*` și `/health` ajung la API, restul la site. Pentru browser totul vine de pe aceeași
adresă (aceeași „origine”), ceea ce simplifică mult securitatea cookie-urilor: nu mai avem nevoie de CORS.

În versiunea anterioară site-ul era **static** (HTML generat o dată, la build). Odată cu conturile și panoul
de administrare, articolele au trecut în baza de date, iar site-ul a devenit **randat pe server** (SSR):
la fiecare cerere, Astro cere datele de la API și construiește HTML-ul. Vizitatorul primește tot HTML gata făcut
(bun pentru viteză și Google), doar că acum e mereu la zi: un articol publicat din `/admin` apare imediat.

Paginile fără date (Despre, Contact, 404) rămân pre-generate. Paginile de articol trimit
`Cache-Control: max-age=60, stale-while-revalidate=600`, ca un CDN pus în față să le poată păstra un minut.

## 2. Frontend: `apps/web`

| Alegere | De ce | Alternativa |
| --- | --- | --- |
| **Astro** (mod `server`, adaptor Node) | Trimite HTML și JavaScript doar unde e nevoie („insule”). Poate amesteca pagini pre-generate cu pagini randate la cerere. | Next.js (mai mult JS trimis în browser) |
| **Svelte 5** pentru componente interactive | Compilează în JavaScript foarte mic; sintaxa e aproape HTML/CSS/JS simplu. Formularele de cont și editorul de articole sunt componente Svelte. | React |
| **GSAP + ScrollTrigger**, **Lenis** | Standardul industriei pentru animații legate de scroll și scroll fluid. | CSS scroll-driven animations |

### Cine are voie unde: `src/middleware.ts`

Middleware-ul rulează înaintea fiecărei pagini. Pentru `/cont` și `/admin` întreabă API-ul „cine e acest cookie?”
(`GET /api/auth/me`):
- fără cont → redirect la `/cont/autentificare?next=...` (după conectare te întoarce unde voiai);
- cont obișnuit pe `/admin` → pagina 404, ca să nu dezvăluim că panoul există;
- paginile private primesc `Cache-Control: no-store`, ca browserul sau un proxy să nu le păstreze.

Verificarea din middleware e pentru **experiența** utilizatorului. **Siguranța** reală e în API: fiecare rută
`/api/admin/*` verifică din nou sesiunea și rolul. Regula de aur: nu te baza niciodată doar pe interfață.

### Animațiile și accesibilitatea

- Toate efectele trec prin `onMotion()` (`src/scripts/motion.ts`), care folosește `gsap.matchMedia()`.
  Cu **mișcare redusă** (`prefers-reduced-motion`) efectele nu pornesc deloc; tot atunci se opresc și
  tranzițiile dintre pagini (View Transitions).
- Butonul **Arată / Ascunde** de lângă parolă e un `<button>` adevărat, cu `aria-pressed` și `aria-controls`,
  și are text vizibil, nu doar o iconiță. Schimbă `type="password"` în `type="text"` și înapoi.
- Formularele anunță erorile printr-o zonă `aria-live`, deci și cititoarele de ecran le citesc.

### Designul

Fundal închis, o singură culoare puternică (verde „volt”) și câte o culoare pentru fiecare categorie.
Am evitat intenționat clișeele șabloanelor generate: fără gradienți decorativi, fără efect de sticlă,
fără emoji pe post de iconițe. Panoul admin folosește aceeași tipografie (Unbounded, Manrope, JetBrains Mono),
dar e mai dens: tabele, cifre mari, un singur grafic cu bare (o singură culoare, tabel cu datele sub el).

## 3. Backend: `apps/api`

| Alegere | De ce | Alternativa |
| --- | --- | --- |
| **Express 5** | Cel mai folosit framework web pentru Node.js: rute + middleware-uri `(req, res, next)`. Versiunea 5 prinde singură erorile din funcțiile `async`. Securitatea vine din pachete mici și cunoscute: `helmet` (antete), `cors`, `cookie-parser`, `multer` (încărcări). | Hono, Fastify, Flask/FastAPI dacă preferi Python |
| **PostgreSQL** | Tranzacții, constrângeri, `jsonb` pentru pașii articolelor și sondaje. | MySQL; MongoDB |
| **PGlite** (doar dezvoltare și teste) | PostgreSQL compilat în WebAssembly, rulează în procesul Node. Același SQL, aceleași migrații, zero instalare. Fiecare test primește o bază nouă (o clonă, ~0,2 s). | Docker cu Postgres pentru fiecare test (lent); SQLite (alt dialect SQL, deci alte bug-uri) |
| **Drizzle ORM** | Schema în TypeScript, interogări verificate la compilare, migrații SQL citibile. | Prisma |
| **Zod** | Validează corpul cererilor și variabilele de mediu, cu mesaje clare. | `if`-uri de mână |
| **nodemailer** | Trimite e-mailuri prin orice server SMTP (Mailpit local, Brevo/Resend în producție). | SDK-ul unui furnizor anume |
| **markdown-it + Shiki + sanitize-html** | Markdown → HTML cu cod colorat, apoi curățat de orice e periculos. | MDX (prea puternic pentru conținut scris în browser) |

### Straturile API-ului

```
server.ts            pornește totul: conexiune, migrații, import inițial, cont admin, oprire curată
  └─ app.ts          rutele HTTP + securitate (rate limit, CSRF, antete, limite de mărime, validare)
       ├─ auth/      parole (scrypt), sesiuni, resetarea parolei
       ├─ content/   articole: CRUD, publicare, căutare, Markdown → HTML
       ├─ stats.ts   vizualizări, feedback, sondaje, mesaje, cifrele din panou
       ├─ uploads.ts imagini încărcate
       └─ users.ts   lista și rolurile utilizatorilor
```

### Endpoint-uri

| Metodă | Rută | Ce face |
| --- | --- | --- |
| GET | `/health` | Starea serverului și a bazei de date |
| GET | `/api/articles`, `/api/articles/:slug` | Articolele publicate (ciornele dau 404) |
| GET | `/api/search?q=` | Căutare în titlu, descriere și text (fără diacritice, fără majuscule) |
| POST | `/api/articles/:slug/view`, `/feedback` | Vizualizări și „Ți-a fost util?” |
| GET/POST | `/api/polls/:id`, `/api/polls/:id/vote` | Sondaje, un vot per vizitator |
| POST | `/api/contact` | Mesaj din formularul de contact |
| POST | `/api/auth/register`, `/login`, `/logout` | Cont nou, conectare, deconectare |
| GET | `/api/auth/me` | Cine e conectat |
| POST | `/api/auth/forgot`, `/api/auth/reset` | „Ai uitat parola?” și setarea parolei noi |
| POST / DELETE | `/api/account/password`, `/api/account` | Schimbarea parolei, ștergerea contului |
| * | `/api/admin/...` | Doar pentru admin: statistici, articole (CRUD, publish, unpublish, preview), imagini, mesaje, utilizatori |
| GET | `/uploads/:nume` | Imaginile încărcate |

### Conturi și parole

- **Parolele** se salvează doar ca hash **scrypt** (parametrii recomandați de OWASP: N=2¹⁷, r=8, p=1), cu „sare”
  aleatorie pentru fiecare. scrypt e făcut intenționat lent și să consume memorie, ca un atacator care fură baza
  să nu poată încerca miliarde de parole pe secundă. Compararea se face în timp constant (`timingSafeEqual`).
- La conectare, mesajul de eroare e același pentru „nu există contul” și „parolă greșită”, iar pentru un e-mail
  inexistent calculăm totuși un hash fals, ca timpul de răspuns să nu trădeze ce conturi există.
- **Sesiunea** e un cookie `HttpOnly` (JavaScript-ul paginii nu îl poate citi, deci un script injectat nu îl poate fura),
  `SameSite=Lax` și `Secure` pe HTTPS. În baza de date păstrăm doar hash-ul SHA-256 al tokenului: cine citește
  tabela `sessions` nu se poate conecta în locul nimănui.

### Resetarea parolei, pas cu pas

1. Scrii adresa în „Ai uitat parola?”. Răspunsul e **mereu** „dacă există un cont, ți-am trimis un e-mail”,
   ca formularul să nu poată fi folosit pentru a afla cine are cont.
2. Dacă există contul, generăm un token aleatoriu de 32 de octeți, salvăm **doar hash-ul** lui, cu expirare peste
   **o oră**, și trimitem pe e-mail linkul `/cont/resetare-parola?token=...`. O cerere nouă anulează linkurile vechi.
3. Pe pagina din link alegi parola nouă. API-ul marchează tokenul ca folosit printr-un singur
   `UPDATE ... WHERE used_at IS NULL AND expires_at > now()`. Dacă două cereri sosesc simultan, doar una reușește:
   linkul merge **o singură dată**.
4. După schimbare, **toate sesiunile** contului sunt șterse (te deconectează de pe toate dispozitivele),
   pentru cazul în care cineva îți știa parola veche.

Pagina de resetare trimite `Referrer-Policy: no-referrer`, ca tokenul din adresă să nu ajungă la alte site-uri.

### Securitate în general

- **CSRF**: cererile care modifică ceva (POST, PUT, DELETE) sunt refuzate dacă vin de pe alt site
  (verificăm antetele `Origin` și `Sec-Fetch-Site`). Astro face aceeași verificare pentru formularele lui.
- **Rate limiting** pe două niveluri: nginx (10 cereri pe minut pentru conectare/înregistrare/resetare, per IP)
  și API (10 încercări de conectare la 15 minute, 5 cereri de resetare pe oră, 60 de scrieri pe minut, 5 mesaje de contact pe oră).
- **Imagini încărcate**: tipul se verifică după primii octeți ai fișierului (nu după extensie), SVG-ul e refuzat
  (poate conține JavaScript), numele de pe disc e un UUID aleatoriu, iar fișierele se servesc cu
  `Content-Security-Policy: default-src 'none'`.
- **Markdown → HTML**: HTML-ul scris direct în Markdown e dezactivat, iar rezultatul trece printr-o listă albă
  de etichete și atribute (`sanitize-html`). Chiar și un admin compromis nu poate strecura un `<script>`.
- **Validare peste tot** (Zod) + constrângeri `CHECK` și chei străine în baza de date.
- **Limite de mărime**: 16 KB pentru cereri obișnuite, 512 KB pentru articole, ~5 MB pentru imagini.
- **Ultimul admin** nu se poate șterge și nu își poate lua singur rolul, ca să nu rămâi blocată afară.
- **Container fără root** pentru API și site.

### Corectitudine la concurență

- vizualizările se incrementează **în baza de date** (`views = views + 1`), într-o tranzacție care
  actualizează și totalul zilei (pentru grafic);
- un vot e un rând cu cheia primară `(sondaj, vizitator)`; al doilea vot e oprit de `ON CONFLICT DO NOTHING`;
- tokenul de resetare se consumă atomic (vezi mai sus).
  Testul `postgres.test.ts` verifică toate trei pe un PostgreSQL adevărat, cu cereri trimise în paralel.

## 4. Ce ar urma la scară mare

- **Rate limiting și sesiuni distribuite**: contoarele stau în memoria procesului. Cu mai multe instanțe de API
  se mută în Redis/Valkey (sau direct în nginx).
- **Imaginile** se mută într-un spațiu de stocare compatibil S3 (Cloudflare R2, Backblaze), servit printr-un CDN.
- **E-mailurile** se trimit dintr-o coadă de joburi, cu reîncercare, nu direct din cerere.
- **Observabilitate**: loguri structurate trimise într-un serviciu (Grafana, Better Stack) și alerte pe `/health`.
- **Comenzi și livrare**: nu există, pentru că site-ul nu vinde nimic. Dacă ar vinde (de ex. cursuri), ar apărea
  tabele `orders`/`order_items`, plăți prin Stripe și o pagină „Comenzi” în panou.

## 5. Note

- `npm audit` semnalează o problemă *moderată* în `esbuild`, adus de `drizzle-kit`. Afectează doar unealta de
  dezvoltare, nu codul care rulează în producție.
