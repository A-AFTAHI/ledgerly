import nodemailer from 'nodemailer';

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || 'mailpit',
  port: Number(process.env.SMTP_PORT || 1025),
  secure: false,
});

const from = process.env.MAIL_FROM || 'no-reply@ledgerly.local';

export async function sendMail(opts: {
  to: string;
  subject: string;
  text: string;
  html?: string;
  raw?: string;
}): Promise<void> {
  if (opts.raw) {
    await transporter.sendMail({ envelope: { from, to: opts.to }, raw: opts.raw });
    return;
  }
  await transporter.sendMail({
    from,
    to: opts.to,
    subject: opts.subject,
    text: opts.text,
    html: opts.html,
  });
}
