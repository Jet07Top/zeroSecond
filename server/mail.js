import nodemailer from 'nodemailer';
import { config } from './config.js';

const m = config.mail;
const transport = m.host
  ? nodemailer.createTransport({
      host: m.host,
      port: m.port,
      secure: m.secure,
      auth: m.user ? { user: m.user, pass: m.pass } : undefined,
    })
  : null;

export const mailEnabled = Boolean(transport);

async function send(opts) {
  if (!transport) return;
  try {
    await transport.sendMail({ from: m.from, ...opts });
  } catch (err) {
    console.error('E-Mail-Versand fehlgeschlagen:', err.message);
  }
}

const eur = (n) => Number(n).toLocaleString('de-DE', { style: 'currency', currency: 'EUR' });

export function bookingText(b) {
  return [
    `Buchungsanfrage #${b.id} (${b.kind === 'firm' ? 'Firma' : 'Privat'})`,
    '',
    `Datum: ${b.dateLabel}`,
    `Zeit: ${b.startTime} – ${b.endTime} Uhr${b.nextDay ? ' (Folgetag)' : ''}, ${b.hours} Stunden`,
    b.nightHours ? `Davon Nachtzuschlag: ${b.nightHours} Stunden` : null,
    `Preis: ${eur(b.net)} netto, ${eur(b.gross)} inkl. MwSt.`,
    '',
    b.company ? `Firma: ${b.company}` : null,
    `Name: ${b.name}`,
    `E-Mail: ${b.email}`,
    `Telefon: ${b.phone || '–'}`,
    `Ort: ${b.place}`,
    `Event: ${b.eventType || '–'}`,
    `Gäste: ${b.guests || '–'}`,
    `Nachricht: ${b.message || '–'}`,
  ]
    .filter((l) => l !== null)
    .join('\n');
}

export async function notifyBooking(b, siteEmail) {
  const text = bookingText(b);
  const to = m.notifyTo || siteEmail;
  if (to) await send({ to, replyTo: b.email, subject: `Neue Buchungsanfrage: ${b.dateLabel}`, text });
  if (m.confirmToCustomer) {
    await send({
      to: b.email,
      replyTo: to || undefined,
      subject: 'Eure Anfrage bei zeroSecond',
      text: `Hallo ${b.name},\n\ndanke für eure Anfrage! Wir prüfen den Termin und melden uns innerhalb von 24 Stunden.\n\n${text}\n\nViele Grüße\nzeroSecond`,
    });
  }
}
