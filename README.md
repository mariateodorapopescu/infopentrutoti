# Info pentru toți

Site educațional în limba română: tutoriale de TIC (instalarea Windows-ului, recuperarea datelor, USB-C)
și lecții de informatică (algoritmi, C++, pseudocod), fiecare cu exemple pas cu pas și, unde se potrivește,
un **laborator interactiv** în care rulezi algoritmul direct în pagină.

Versiunea 6 (ramura `v6-imersiv`) transformă site-ul static din 2016–2019 într-o aplicație web structurată
ca în industrie: un **frontend** rapid și animat, un **API** separat cu bază de date **PostgreSQL**,
**conturi de utilizator**, un **panou de administrare**, teste automate, Docker cu **nginx** în față și integrare continuă.

> Versiunile vechi rămân pe ramurile `v1`–`v5`. Fișierele HTML originale sunt păstrate în [`legacy/`](legacy/),
> iar adresele vechi (ex: `andrvsios.html`) redirecționează permanent (301) către paginile noi.

## Ce poate face

**Pentru vizitatori**
- articole cu cuprins, cod colorat, galerii pas cu pas, sondaje, „Ți-a fost util?” și laboratoare interactive;
- căutare în toate articolele (fereastra „Caută”, sau Ctrl+K);
- **cont propriu**: înregistrare, conectare, **„Ai uitat parola?”** (link pe e-mail, valabil o oră, o singură dată),
  schimbarea parolei și ștergerea contului. Toate câmpurile de parolă au butonul **Arată / Ascunde**.

**Pentru administrator** (`/admin`)
- **Panou**: vizualizări pe 7, 30 sau 90 de zile (grafic + tabel), cele mai citite articole, utilizatori noi și activi,
  răspunsuri la „Ți-a fost util?”, rezultatele sondajelor, mesaje necitite;
- **Articole**: adaugi, editezi (Markdown cu previzualizare), **publici**, **retragi de pe site** (unpublish) și **ștergi**;
  un articol retras dispare imediat de pe site (404), dar rămâne în panou ca ciornă;
- **Imagini**: încarci poze (JPEG, PNG, WebP, GIF, maxim 5 MB) și le folosești ca imagine de copertă sau în text;
- **Mesaje** din formularul de contact: citit / necitit / șters;
- **Utilizatori**: lista conturilor, promovare la admin sau înapoi la cititor, ștergere.

Site-ul nu vinde nimic, deci nu există comenzi, coș sau livrare. „Produsele” lui sunt articolele.

## Structura proiectului

```
infopentrutoti/
├── apps/
│   ├── web/                Site-ul (Astro + Svelte + GSAP), randat pe server la fiecare cerere
│   │   ├── src/pages/      Rutele: un fișier = o pagină (cont/, admin/, articole/…)
│   │   ├── src/components/ Componente: hero, galerie, laboratoare, formulare de cont, editorul admin…
│   │   ├── src/middleware.ts  Cine are voie în /cont și /admin
│   │   └── public/         Fișiere copiate ca atare (favicon, _redirects)
│   └── api/                API-ul (Express 5 + Drizzle ORM + PostgreSQL)
│       ├── src/auth/       Parole, sesiuni, resetarea parolei
│       ├── src/content/    Articolele: Markdown → HTML sigur, căutare, importul inițial
│       ├── seed/           Articolele inițiale + laboratoarele + pozele (fiecare se importă o singură dată)
│       ├── drizzle/        Migrațiile bazei de date (SQL generat, versionat în git)
│       └── test/           Teste Vitest
├── deploy/nginx/           Configurația nginx (intrarea unică în aplicație)
├── docs/ARHITECTURA.md     De ce am ales fiecare tehnologie (citește-l!)
├── docker-compose.yml      Toată aplicația local, cu o comandă
└── .github/workflows/      CI: verificări automate la fiecare push
```

Este un **monorepo** cu *npm workspaces*: un singur `npm install` în rădăcină instalează dependențele
pentru ambele aplicații, iar `package-lock.json` e unul singur.

## Cum pornești proiectul

Ai nevoie de **Node.js 22.23.4 sau mai nou** (`node -v`). Dacă folosești nvm: `nvm use` (citește `.nvmrc`).

### 1. Totul prin Docker (ca în producție, recomandat)

```bash
docker compose up --build
```

| Adresă | Ce e acolo |
| --- | --- |
| http://localhost:8090 | Site-ul (prin nginx) |
| http://localhost:8090/admin | Panoul de administrare |
| http://localhost:8091 | Mailpit: „căsuța de e-mail” locală, unde vezi e-mailurile de resetare a parolei |

Contul de administrator se creează singur la prima pornire:
**`admin@infopentrutoti.local`** cu parola **`schimba-ma-imediat-123`**. Schimbă parola din `/cont` după prima conectare
(sau pune altele în variabilele `ADMIN_EMAIL` / `ADMIN_PASSWORD` înainte de `docker compose up`).
Dacă contul există deja, parola lui nu e suprascrisă la repornire.

Pornesc cinci containere: `nginx` (singurul expus), `web` (Astro pe Node), `api`, `db` (PostgreSQL 17) și `mailpit`.

### 2. Dezvoltare (fără Docker)

Două terminale:

```bash
npm install
cp apps/api/.env.example apps/api/.env   # o singură dată; conține și contul de admin
npm run dev:api                          # API pe http://localhost:8787
```

```bash
npm run dev                              # site pe http://localhost:4321
```

Fără `DATABASE_URL`, API-ul folosește **PGlite**: un PostgreSQL complet care rulează în procesul Node și ține
datele în `apps/api/.data/`. Nu ai nevoie de Docker ca să lucrezi. Șterge folderul `.data` ca să o iei de la zero.
E-mailurile de resetare apar direct în terminalul API-ului (sau în Mailpit, dacă pornești `docker compose up mailpit -d`
și decomentezi `SMTP_HOST` în `.env`).

Site-ul în dezvoltare trimite singur cererile `/api` și `/uploads` către API (un proxy configurat în `astro.config.mjs`),
deci browserul vede o singură adresă, exact ca în producție.

### Porturi folosite

| Port | Ce rulează |
| --- | --- |
| 4321 | Site-ul în dezvoltare (`npm run dev`) |
| 8787 | API-ul în dezvoltare (`npm run dev:api`) |
| 8090 | Totul prin Docker (nginx) |
| 8091 | Mailpit (interfața web), doar din Docker |
| 1026 | Mailpit (SMTP), doar din Docker |
| 5434 | PostgreSQL din Docker, accesibil doar de pe calculatorul tău |

Am evitat intenționat 80, 3000, 3100, 3200, 8080 și 8081, ca să poată rula în paralel cu celelalte proiecte
(1025 și 8025 sunt ale Mailpit-ului din blog).

## Comenzi utile

| Comandă | Ce face |
| --- | --- |
| `npm run dev` | Site-ul în mod dezvoltare (se reîncarcă la fiecare salvare) |
| `npm run dev:api` | API-ul în mod dezvoltare |
| `npm run build` | Construiește ambele aplicații pentru producție |
| `npm test` | Rulează testele API-ului (pe PGlite, fără nimic instalat în plus) |
| `npm run check` | Verifică tipurile TypeScript în ambele aplicații |
| `npm run db:generate -w apps/api` | Generează o migrație nouă după ce modifici `src/db/schema.ts` |

Testele pe un PostgreSQL adevărat rulează în plus când setezi `TEST_DATABASE_URL`
(o bază de date **dedicată testelor**, pentru că tabelele se golesc).

## Cum adaugi un articol

Din **`/admin/articole` → „Articol nou”**. Scrii textul în Markdown (cu previzualizare), alegi categoria,
eventual o imagine de copertă, un sondaj sau un laborator, apoi „Salvează ciorna” sau „Salvează și publică”.
Ctrl+S salvează oricând.

Fișierele din `apps/api/seed/articole/` sunt conținutul de pornire. Fiecare se importă **o singură dată**
(tabelul `content_seed` ține minte), deci un fișier nou pus acolo apare și într-o bază deja folosită, la următoarea
pornire a API-ului, iar un articol șters din `/admin` nu mai reapare.

## Secțiunea Facultate

`/facultate` grupează laboratoarele de la Calculatoare (ACS UPB) pe materii: **USO**, **MPS** și **Proiectare Logică**
(lista e în `apps/web/src/data/site.ts` și `apps/api/src/content/articles.ts`). Un laborator e un articol obișnuit cu
categoria **Facultate** și o **materie**; „numărul laboratorului” din editor devine „Lab 08” în listă.
O materie fără laboratoare apare ca „În pregătire”. Laboratorul 9 de USO are un laborator interactiv pentru `chmod`.

## Publicare

Site-ul nu mai e static (paginile se construiesc la fiecare cerere, din baza de date), deci **Netlify nu mai e potrivit**
pentru varianta 6; de aceea `netlify.toml` a fost scos. Varianta 5 de pe Netlify rămâne neatinsă.

Pentru producție ai nevoie de un server care rulează Docker:
- un **VPS** (Hetzner, DigitalOcean, OVH): rulezi `docker compose up -d` și pui un certificat HTTPS în fața nginx-ului;
- sau **Render / Railway**, care pornesc direct imaginile Docker și oferă PostgreSQL gestionat.

În producție setează: `HASH_SALT` și `POSTGRES_PASSWORD` proprii, `SITE_URL` cu domeniul real (în `docker-compose.yml` e folosit și ca origine permisă),
`COOKIE_SECURE=1` (site pe HTTPS), datele SMTP ale unui serviciu de e-mail (Brevo, Resend) și un `ADMIN_PASSWORD` puternic.

## Licență

GNU GPL v2, ca până acum (vezi `LICENSE`).
