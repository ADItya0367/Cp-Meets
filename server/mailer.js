import { appendFileSync } from 'node:fs';
// Sends an email. SMTP_URL (e.g. smtps://user:pass@mail.yourdomain.com:465) turns on real sending.
// MAIL_OUTBOX writes messages to a file instead (used by tests). With neither, the message is only printed to the server log.
export async function sendMail({ to, subject, text }) {
  if (process.env.MAIL_OUTBOX) { appendFileSync(process.env.MAIL_OUTBOX, JSON.stringify({ to, subject, text }) + '\n'); return; }
  if (process.env.SMTP_URL) {
    const { createTransport } = await import('nodemailer');
    await createTransport(process.env.SMTP_URL).sendMail({ from: process.env.MAIL_FROM || process.env.CONTACT_EMAIL || 'no-reply@localhost', to, subject, text });
    return;
  }
  console.log(`[email not configured] to=${to} subject="${subject}" text="${text}"`);
}
