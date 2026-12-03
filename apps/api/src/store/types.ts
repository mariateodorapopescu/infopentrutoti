/**
 * „Contractul” dintre rutele HTTP și locul unde se salvează datele.
 * Rutele nu știu dacă vorbesc cu PostgreSQL sau cu memoria RAM; știu doar aceste funcții.
 * Avantaje: testele rulează instant (în memorie), iar dacă schimbi baza de date,
 * scrii doar o implementare nouă, fără să atingi rutele. (Principiul inversării dependențelor.)
 */
export interface ArticleStats { slug: string; views: number; helpful: number; notHelpful: number }
export interface PollResult { pollId: string; counts: Record<string, number>; total: number; voted: string | null }
export interface ContactMessage { name: string; email: string; message: string; visitor: string }

export interface Store {
  /** Mărește numărul de vizualizări și întoarce statisticile actualizate. */
  addView(slug: string): Promise<ArticleStats>;
  getStats(slug: string, visitor?: string): Promise<ArticleStats>;
  /** Întoarce `false` dacă vizitatorul a votat deja la acest articol. */
  addFeedback(slug: string, visitor: string, helpful: boolean): Promise<{ accepted: boolean; stats: ArticleStats }>;
  popular(limit: number): Promise<{ slug: string; views: number }[]>;
  getPoll(pollId: string, options: readonly string[], visitor?: string): Promise<PollResult>;
  /** Un vizitator = un vot. Al doilea vot e ignorat, iar rezultatul arată votul inițial. */
  vote(pollId: string, options: readonly string[], option: string, visitor: string): Promise<{ accepted: boolean; result: PollResult }>;
  saveContact(msg: ContactMessage): Promise<void>;
  /** Verifică dacă stocarea răspunde (folosit de /health). */
  ping(): Promise<boolean>;
  close(): Promise<void>;
}

export const emptyCounts = (options: readonly string[]) =>
  Object.fromEntries(options.map((o) => [o, 0])) as Record<string, number>;
