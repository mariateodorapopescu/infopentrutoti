/**
 * Acțiunile din panoul de administrare, fără framework: orice buton cu
 *   data-act="POST /api/admin/articles/x/publish"
 * trimite cererea, arată rezultatul și reîncarcă pagina. Butoanele periculoase au
 * data-confirm="Mesaj" și cer confirmare înainte.
 */
import { call } from '@/lib/api';

const toast = document.querySelector<HTMLElement>('[data-toast]');
export function say(text: string, err = false) {
  if (!toast) return;
  toast.textContent = text;
  toast.hidden = false;
  toast.classList.toggle('is-err', err);
}

// mesaj păstrat peste reîncărcarea paginii (ex: „Articolul a fost publicat.”)
const flash = sessionStorage.getItem('adm-flash');
if (flash) { say(flash); sessionStorage.removeItem('adm-flash'); }

document.addEventListener('click', async (e) => {
  const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-act]');
  if (!btn) return;
  const [method, url] = btn.dataset.act!.split(' ');
  if (btn.dataset.confirm && !confirm(btn.dataset.confirm)) return;
  btn.disabled = true;
  const body = btn.dataset.body ? JSON.parse(btn.dataset.body) : method === 'DELETE' ? undefined : {};
  const r = await call(method!, url!, body);
  btn.disabled = false;
  if (!r.ok) return say(r.error, true);
  if (btn.dataset.done) sessionStorage.setItem('adm-flash', btn.dataset.done);
  if (btn.dataset.go) location.assign(btn.dataset.go);
  else location.reload();
});
