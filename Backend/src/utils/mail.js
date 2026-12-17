import nodemailer from 'nodemailer';
import env from './env.js';

const transport = env.mail.host && nodemailer.createTransport({
  host: env.mail.host,
  port: env.mail.port,
  secure: env.mail.secure,
  auth: env.mail.user ? { user: env.mail.user, pass: env.mail.password } : undefined,
});

// Sent mails in tests and when SMTP is not configured
export const outbox = [];

/** Sends one mail; never throws, a failed mail is logged and must not fail the request. */
export async function sendMail({ to, subject, text, html }) {
  const recipients = [...new Set(to.filter(Boolean))];
  if (!recipients.length) return;
  const mail = { from: env.mail.from || env.mail.user, to: recipients.join(', '), subject, text, ...(html && { html }) };
  if (!transport) {
    outbox.push(mail);
    if (env.server.environment !== 'test') console.log(`[mail] to ${mail.to}: ${subject}\n${text}\n`);
    return;
  }
  try {
    await transport.sendMail(mail);
  } catch (err) {
    console.error(`mail to ${mail.to} failed:`, err.message);
  }
}
