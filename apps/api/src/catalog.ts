/**
 * Lista articolelor și a sondajelor pe care API-ul le acceptă.
 * De ce o listă fixă? Ca nimeni să nu poată umple baza de date cu slug-uri inventate
 * (ex: POST /api/articles/orice-1, orice-2, ... de un milion de ori).
 * Un test (test/catalog.test.ts) verifică automat că lista e sincronizată cu articolele din apps/web.
 */
export const ARTICLE_SLUGS = [
  'algoritm-cifre',
  'android-vs-ios',
  'cydia-si-jailbreak',
  'echivalenta-structurilor',
  'fisiere-cpp',
  'functii-matematice-cpp',
  'imagine-log-on',
  'instalare-windows-10',
  'instalare-windows-7',
  'instructiuni-repetitive',
  'notiuni-algoritm',
  'primele-n-valori',
  'programe-si-functionalitati',
  'recuperare-date',
  'reprezentarea-algoritmilor',
  'schimbare-extensii',
  'usb-3-1',
] as const;

export const POLLS: Record<string, readonly string[]> = {
  'android-vs-ios': ['android', 'ios'],
};

const slugSet = new Set<string>(ARTICLE_SLUGS);
export const isKnownSlug = (slug: string) => slugSet.has(slug);
export const isKnownPoll = (id: string) => Object.hasOwn(POLLS, id);
export const isPollOption = (id: string, option: string) => POLLS[id]?.includes(option) ?? false;
