# Arhitectura, pe înțeles

Documentul explică **de ce** arată proiectul așa. Fiecare alegere are o alternativă rezonabilă;
scriu și care e, ca să poți judeca singură.

## 1. Imaginea de ansamblu

```
 Browser ──► Site static (HTML/CSS/JS, pe Netlify sau nginx)
    │
    └──(fetch, JSON)──► API Hono (Node.js) ──► PostgreSQL
```

Site-ul e **static**: toate paginile sunt generate o singură dată, la build, în fișiere HTML.
Un vizitator primește HTML gata făcut, deci pagina apare instant și e ușor de indexat de Google.
Părțile „vii” (vizualizări, voturi, feedback, contact) sunt mici componente care vorbesc cu API-ul
după ce pagina s-a încărcat. Dacă API-ul pică, site-ul merge mai departe: componentele se ascund singure.

Acest model se numește **Jamstack** / „islands architecture”: insule de interactivitate într-o mare de HTML static.

## 2. Frontend: `apps/web`

| Alegere | De ce | Alternativa |
| --- | --- | --- |
| **Astro** | Generează HTML static și trimite JavaScript doar unde e nevoie. Conținutul stă în Markdown, validat cu o schemă. | Next.js (mai potrivit pentru aplicații cu multe date dinamice, dar trimite mai mult JS) |
| **Svelte 5** pentru componente interactive | Compilează în JavaScript foarte mic; sintaxa e aproape HTML/CSS/JS simplu, ușor de învățat după bazele web. | React (cel mai răspândit pe piață) |
| **GSAP + ScrollTrigger** | Standardul industriei pentru animații legate de scroll: „pin”, „scrub”, cronologii. | CSS scroll-driven animations (native, dar încă incomplet suportate) |
| **Lenis** | Scroll fluid, sincronizat cu GSAP. | Scroll nativ |
| **Pagefind** | Căutare completă fără server: indexul se generează la build. | Algolia (serviciu plătit) |

### Animațiile și accesibilitatea

- Toate efectele sunt înregistrate prin `onMotion()` din `src/scripts/motion.ts`, care folosește
  `gsap.matchMedia()`. Dacă sistemul utilizatorului cere **mișcare redusă** (`prefers-reduced-motion`),
  efectele nu pornesc deloc, iar paginile arată o variantă statică, completă.
- Un script mic din `<head>` pune clasa `.motion` pe `<html>` înainte de afișare. CSS-ul care ascunde
  elementele „de animat” se aplică doar sub `.motion`, deci fără JavaScript conținutul rămâne vizibil.
- Se animă aproape numai `transform`, `opacity` și `clip-path`, pe care placa video le procesează
  fără să recalculeze aranjarea paginii. Așa animațiile rămân la 60 de cadre pe secundă.

### Designul

Fundal închis, o singură culoare puternică (verde „volt”) și câte o culoare pentru fiecare categorie,
folosită ca un fir conducător: linia de sus a cardurilor, pătratul din etichetă, cifrele mari 01–04.
Am evitat intenționat clișeele șabloanelor generate: fără gradienți decorativi, fără efect de sticlă,
fără emoji pe post de iconițe și fără „pastile” în jurul textului static.
Tipografia face greul: Unbounded pentru titluri, Manrope pentru text, JetBrains Mono pentru cod și etichete.

## 3. Backend: `apps/api`

| Alegere | De ce | Alternativa |
| --- | --- | --- |
| **Hono** | Framework web mic și rapid, bazat pe standardele web (Request/Response). Același cod poate rula pe Node, Bun, Deno sau Cloudflare Workers. | Express (vechi, foarte cunoscut), Flask/FastAPI dacă preferi Python |
| **PostgreSQL** | Baza de date relațională de referință: tranzacții, constrângeri, scalează mult. | MySQL; MongoDB pentru date fără structură fixă |
| **Drizzle ORM** | Scrii schema în TypeScript și primești interogări verificate la compilare. Migrațiile sunt fișiere SQL citibile. | Prisma (mai „magic”, mai greu), SQL scris de mână |
| **Zod** | Validează datele care intră (corpul cererilor, variabilele de mediu) și dă mesaje clare. | Validare manuală cu `if`-uri |
| **Vitest** | Teste rapide, compatibile cu TypeScript fără configurare. | Jest |

### Straturile API-ului

```
server.ts      pornește totul, citește configurația, oprire curată
  └─ app.ts    rutele HTTP + securitate (CORS, rate limit, antete, validare)
       └─ Store (interfață, store/types.ts)
            ├─ store/postgres.ts   producție
            └─ store/memory.ts     teste și dezvoltare rapidă
```

Rutele nu știu ce bază de date folosesc; primesc un obiect `Store`. Asta permite ca **aceleași teste**
să verifice logica fără bază de date, iar un set separat de teste să verifice implementarea PostgreSQL.

### Endpoint-uri

| Metodă | Rută | Ce face |
| --- | --- | --- |
| GET | `/health` | Starea serverului și a bazei de date (pentru monitorizare) |
| GET | `/api/articles/popular?limit=5` | Cele mai citite articole |
| GET | `/api/articles/:slug/stats` | Vizualizări + câte persoane l-au găsit util |
| POST | `/api/articles/:slug/view` | Numără o vizualizare (site-ul o trimite o dată pe sesiune) |
| POST | `/api/articles/:slug/feedback` | `{ "helpful": true }`, un singur vot per vizitator |
| GET | `/api/polls/:id` | Rezultatele sondajului |
| POST | `/api/polls/:id/vote` | `{ "option": "android" }`, un singur vot per vizitator |
| POST | `/api/contact` | Salvează un mesaj din formularul de contact |

### Securitate

- **Validare peste tot**: slug-urile și sondajele trebuie să existe în `catalog.ts`, corpul cererii trece prin Zod,
  iar baza de date are la rândul ei constrângeri `CHECK` (ultima linie de apărare).
- **Rate limiting**: 60 de scrieri pe minut per IP și 5 mesaje de contact pe oră.
- **CORS**: doar domeniile din `ALLOWED_ORIGINS` pot apela API-ul din browser.
- **Confidențialitate**: nu salvăm IP-uri. Votul dublu e oprit cu un hash SHA-256 din IP + browser + o „sare” secretă.
- **Anti-spam**: formularul are un câmp invizibil („honeypot”). Roboții îl completează, primesc un răspuns
  de succes și mesajul lor e aruncat.
- **Antete de securitate** (`secureHeaders`), limită de 16 KB pe cerere, erori interne ascunse față de client.
- **Container fără root**: procesul din Docker rulează cu un utilizator obișnuit.

### Corectitudine la concurență

Două cereri simultane nu pot strica numărătorile:
- vizualizările se incrementează **în baza de date** (`views = views + 1`), nu în JavaScript;
- un vot e un rând cu cheia primară `(sondaj, vizitator)`; al doilea vot al aceluiași vizitator
  e oprit de `ON CONFLICT DO NOTHING`, chiar dacă sosește în aceeași milisecundă.
  Testul `postgres.test.ts` verifică exact asta, trimițând cereri în paralel.

## 4. Ce ar urma la scară mare

- **Rate limiting distribuit**: contoarele stau acum în memoria procesului. Cu mai multe instanțe de API,
  se mută în Redis.
- **E-mail la mesaj nou de contact**: printr-un serviciu ca Resend sau Brevo, trimis dintr-o coadă de joburi.
- **Panou de administrare** pentru citirea mesajelor de contact, cu autentificare.
- **Observabilitate**: loguri structurate trimise într-un serviciu (Grafana, Better Stack) și alerte pe `/health`.

## 5. Note

- `npm audit` semnalează o problemă *moderată* în `esbuild`, adus de `drizzle-kit`. Afectează doar serverul
  de dezvoltare al acestei unelte, nu codul care rulează în producție.
