/**
 * Trimiterea e-mailurilor (deocamdată doar cel de resetare a parolei).
 *
 *  - Local, în Docker: serverul SMTP e Mailpit, o „cutie poștală de test” care prinde toate
 *    mesajele și le arată pe http://localhost:8091. Nimic nu pleacă în lume.
 *  - În producție: SMTP_HOST etc. ale unui serviciu real (Brevo, Mailjet, Amazon SES...).
 *  - Fără SMTP configurat: mesajul e scris în consolă (util la dezvoltare).
 */
import nodemailer from 'nodemailer';

export interface Mail { to: string; subject: string; text: string; html: string }
export type Mailer = (mail: Mail) => Promise<void>;

export function createMailer(opts: { host?: string; port: number; user?: string; pass?: string; secure: boolean; from: string }): Mailer {
  if (!opts.host) {
    return async (mail) => {
      console.log(`\n✉  (fără SMTP) Către: ${mail.to}\n   Subiect: ${mail.subject}\n${mail.text}\n`);
    };
  }
  const transport = nodemailer.createTransport({
    host: opts.host,
    port: opts.port,
    secure: opts.secure,
    auth: opts.user ? { user: opts.user, pass: opts.pass } : undefined,
  });
  return async (mail) => {
    await transport.sendMail({ from: opts.from, ...mail });
  };
}

const escape = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function resetPasswordMail(to: string, name: string, link: string): Mail {
  const text = [
    `Salut, ${name}!`,
    '',
    'Cineva (sperăm că tu) a cerut resetarea parolei pentru contul tău de pe Info pentru toți.',
    'Deschide linkul de mai jos ca să alegi o parolă nouă. Linkul e valabil o oră și merge o singură dată.',
    '',
    link,
    '',
    'Dacă nu ai cerut tu asta, ignoră mesajul: parola ta rămâne aceeași.',
  ].join('\n');
  const html = `<!doctype html><html lang="ro"><body style="font-family:system-ui,sans-serif;font-size:16px;line-height:1.5;color:#111;max-width:32rem">
<p>Salut, ${escape(name)}!</p>
<p>Cineva (sperăm că tu) a cerut resetarea parolei pentru contul tău de pe <strong>Info pentru toți</strong>.</p>
<p><a href="${escape(link)}" style="display:inline-block;padding:12px 20px;background:#111;color:#fff;text-decoration:none;border-radius:8px">Alege o parolă nouă</a></p>
<p style="color:#555;font-size:14px">Linkul e valabil o oră și merge o singură dată. Dacă butonul nu merge, copiază adresa: <br>${escape(link)}</p>
<p style="color:#555;font-size:14px">Dacă nu ai cerut tu asta, ignoră mesajul: parola ta rămâne aceeași.</p>
</body></html>`;
  return { to, subject: 'Resetarea parolei, Info pentru toți', text, html };
}
