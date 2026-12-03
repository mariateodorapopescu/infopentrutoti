# Info pentru toți

Site educațional în limba română: tutoriale de TIC (instalarea Windows-ului, recuperarea datelor, USB-C)
și lecții de informatică (algoritmi, C++, pseudocod), fiecare cu exemple pas cu pas și, unde se potrivește,
un **laborator interactiv** în care rulezi algoritmul direct în pagină.

Versiunea 6 (ramura `v6-imersiv`) transformă site-ul static din 2016–2019 într-o aplicație web structurată
ca în industrie: un **frontend** rapid și animat, un **API** separat cu bază de date **PostgreSQL**,
teste automate, Docker și integrare continuă.

> Versiunile vechi rămân pe ramurile `v1`–`v5`. Fișierele HTML originale sunt păstrate în [`legacy/`](legacy/),
> iar adresele vechi (ex: `andrvsios.html`) redirecționează permanent (301) către paginile noi.

## Structura proiectului

```
infopentrutoti/
├── apps/
│   ├── web/                Site-ul (Astro + Svelte + GSAP)
│   │   ├── src/content/    Articolele, în Markdown (aici scrii conținut nou)
│   │   ├── src/components/ Componente: hero, galerie foto, laboratoare, sondaj…
│   │   ├── src/pages/      Rutele site-ului (un fișier = o pagină)
│   │   └── public/         Fișiere copiate ca atare (favicon, robots.txt, _redirects)
│   └── api/                API-ul (Hono + Drizzle ORM + PostgreSQL)
│       ├── src/            Codul serverului
│       ├── drizzle/        Migrațiile bazei de date (SQL generat, versionat în git)
│       └── test/           Teste Vitest
├── docs/ARHITECTURA.md     De ce am ales fiecare tehnologie (citește-l!)
├── docker-compose.yml      Toată aplicația local, cu o comandă
├── netlify.toml            Publicarea site-ului pe Netlify
└── .github/workflows/      CI: verificări automate la fiecare push
```

Este un **monorepo** cu *npm workspaces*: un singur `npm install` în rădăcină instalează dependențele
pentru ambele aplicații, iar `package-lock.json` e unul singur.

## Cum pornești proiectul

Ai nevoie de **Node.js 22.23.4 sau mai nou** (`node -v`). Dacă folosești nvm: `nvm use` (citește `.nvmrc`).

### 1. Doar site-ul (cel mai simplu)

```bash
npm install
npm run dev          # http://localhost:4321
```

Site-ul merge complet și fără API: sondajul arată doar alegerea ta, iar contorul de vizualizări
și „Cele mai citite” se ascund singure.

### 2. Site + API cu PostgreSQL, prin Docker (ca în producție)

```bash
docker compose up --build    # http://localhost:8090
```

Pornește trei containere: `db` (PostgreSQL 17), `api` (aplică singur migrațiile) și `web` (nginx).

### 3. Dezvoltare pe bucăți (fără Docker pentru cod)

```bash
docker compose up db -d                          # doar baza de date
cp apps/api/.env.example apps/api/.env           # apoi editează valorile
npm run dev:api                                  # API pe http://localhost:8787
echo "PUBLIC_API_URL=http://localhost:8787" > apps/web/.env
npm run dev                                      # site pe http://localhost:4321
```

Fără `DATABASE_URL`, API-ul pornește cu stocare în memorie (utilă pentru încercări rapide).

### Porturi folosite

| Port | Ce rulează |
| --- | --- |
| 4321 | Site-ul în dezvoltare (`npm run dev`) |
| 8787 | API-ul în dezvoltare (`npm run dev:api`) |
| 8090 | Totul prin Docker (`docker compose up`) |
| 5434 | PostgreSQL din Docker, accesibil doar de pe calculatorul tău |

Am evitat intenționat 80, 3000, 3100, 3200, 8080 și 8081, ca să poată rula în paralel cu celelalte proiecte.
Dacă vrei alt port pentru site în dezvoltare: `npm run dev -- --port 4400`.

## Comenzi utile

| Comandă | Ce face |
| --- | --- |
| `npm run dev` | Site-ul în mod dezvoltare (se reîncarcă la fiecare salvare) |
| `npm run dev:api` | API-ul în mod dezvoltare |
| `npm run build` | Construiește ambele aplicații pentru producție |
| `npm test` | Rulează testele API-ului |
| `npm run check` | Verifică tipurile TypeScript în ambele aplicații |
| `npm run db:generate -w apps/api` | Generează o migrație nouă după ce modifici `src/db/schema.ts` |

Testele pe un PostgreSQL adevărat rulează când setezi `TEST_DATABASE_URL`
(o bază de date **dedicată testelor**, pentru că tabelele se golesc).

## Cum adaugi un articol

1. Creează `apps/web/src/content/articole/numele-articolului.md` (numele fișierului devine adresa: `/articole/numele-articolului`).
2. Completează antetul (titlu, descriere, categorie…). Câmpurile permise sunt în `apps/web/src/content.config.ts`;
   dacă greșești ceva, Astro îți spune exact ce și unde.
3. Adaugă slug-ul în `apps/api/src/catalog.ts`. Un test verifică automat că nu ai uitat.

## Publicare

- **Site-ul** se publică pe Netlify din `netlify.toml` (nimic de configurat).
- **API-ul** are nevoie de un server care rulează continuu și de PostgreSQL. Variante gratuite sau ieftine:
  Render, Railway sau Fly.io pentru API (au suport Docker) și Neon sau Supabase pentru PostgreSQL.
  După ce API-ul e online, setează în Netlify variabila `PUBLIC_API_URL` și adaugă domeniul site-ului
  în `ALLOWED_ORIGINS` la API.

## Licență

GNU GPL v2, ca până acum (vezi `LICENSE`).
