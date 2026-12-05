// Date globale ale site-ului: nume, categorii, link-uri.
// Le ținem într-un singur loc ca să nu le repetăm prin componente (principiul DRY).

export const SITE = {
  name: 'Info pentru toți',
  short: 'IPT',
  description:
    'Tutoriale de TIC și lecții de informatică pe înțelesul tuturor: Windows, C++, algoritmi, telefoane și tehnologie.',
  author: 'Maria-Teodora Popescu',
  locale: 'ro_RO',
  github: 'https://github.com/mariateodorapopescu',
  linkedin: 'https://www.linkedin.com/',
} as const;

/** Cheile categoriilor. `as const` face ca TypeScript să știe exact valorile posibile. */
export const CATEGORY_KEYS = ['diverse', 'tic', 'lectii', 'probleme', 'facultate'] as const;
export type CategoryKey = (typeof CATEGORY_KEYS)[number];

export interface Category {
  key: CategoryKey;
  index: string;
  title: string;
  tagline: string;
  /** culoarea de accent a categoriei (folosită ca variabilă CSS --cat) */
  color: string;
  /** nume scurt, pentru etichetele din carduri */
  short: string;
}

export const CATEGORIES: Record<CategoryKey, Category> = {
  diverse: {
    key: 'diverse',
    index: '01',
    title: 'Diverse',
    tagline: 'Telefoane, jailbreak și trucuri de zi cu zi',
    color: '#ff6b4a',
    short: 'Diverse',
  },
  tic: {
    key: 'tic',
    index: '02',
    title: 'TIC',
    tagline: 'Windows, hardware și recuperarea datelor',
    color: '#3ad7ff',
    short: 'TIC',
  },
  lectii: {
    key: 'lectii',
    index: '03',
    title: 'Lecții de informatică',
    tagline: 'C++, algoritmi și pseudocod, pas cu pas',
    color: '#d4ff3a',
    short: 'Lecții',
  },
  probleme: {
    key: 'probleme',
    index: '04',
    title: 'Probleme rezolvate',
    tagline: 'Algoritmi clasici, explicați și testați live',
    color: '#a78bff',
    short: 'Probleme',
  },
  facultate: {
    key: 'facultate',
    index: '05',
    title: 'Facultate',
    tagline: 'Laboratoarele de la Calculatoare (ACS UPB), cu fișe de recapitulare',
    color: '#ffc24a',
    short: 'Facultate',
  },
};

/** Adresa paginii unei categorii. Facultatea are secțiunea ei, împărțită pe materii. */
export const categoryHref = (key: CategoryKey) => (key === 'facultate' ? '/facultate' : `/categorii/${key}`);

/**
 * Materiile din secțiunea Facultate (Facultatea de Automatică și Calculatoare, UPB).
 * Aceleași chei ca în API (SUBJECTS din apps/api/src/content/articles.ts).
 * `ocw` = pagina oficială a materiei pe CS Open CourseWare.
 */
export const SUBJECT_KEYS = ['uso', 'mps', 'pl'] as const;
export type SubjectKey = (typeof SUBJECT_KEYS)[number];

export interface Subject {
  key: SubjectKey;
  code: string;
  title: string;
  tagline: string;
  ocw: string;
}

export const SUBJECTS: Record<SubjectKey, Subject> = {
  uso: {
    key: 'uso',
    code: 'USO',
    title: 'Utilizarea Sistemelor de Operare',
    tagline: 'Linux din linia de comandă: fișiere, utilizatori, permisiuni, Git și scripturi.',
    ocw: 'https://ocw.cs.pub.ro/courses/uso',
  },
  mps: {
    key: 'mps',
    code: 'MPS',
    title: 'Managementul Proiectelor Software',
    tagline: 'Cum lucrează o echipă la un proiect real: roluri, planificare, versionare și calitate.',
    ocw: 'https://ocw.cs.pub.ro/courses/mps',
  },
  pl: {
    key: 'pl',
    code: 'PL',
    title: 'Proiectare Logică',
    tagline: 'Porți logice, circuite combinaționale și secvențiale, de la tabel de adevăr la schemă.',
    ocw: 'https://ocw.cs.pub.ro/courses/pl',
  },
};

export const NAV = [
  { href: '/', label: 'Acasă' },
  { href: '/articole', label: 'Articole' },
  { href: '/facultate', label: 'Facultate' },
  { href: '/despre', label: 'Despre' },
  { href: '/contact', label: 'Contact' },
] as const;
