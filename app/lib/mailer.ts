// argus/app/lib/mailer.ts
// Server-side only — never import this in client components.
// Uses nodemailer with the SMTP credentials from .env.local

import nodemailer from 'nodemailer';

function createTransport() {
  return nodemailer.createTransport({
    host:   process.env.EMAIL_SERVER!,
    port:   parseInt(process.env.SMTP_PORT ?? '25', 10),
    secure: false,   // port 25 = plain SMTP, no TLS
    auth: {
      user: process.env.EMAIL!,
      pass: process.env.PASSWORD!,
    },
    tls: {
      rejectUnauthorized: false,   // internal mail server — skip cert check
    },
  });
}

export interface MailAttachment {
  filename: string;
  content:  Buffer;
  // nodemailer infers content-type from filename; override here if needed
  contentType?: string;
}

export interface SendMailOptions {
  to:          string;
  cc?:         string;
  bcc?:        string;
  subject:     string;
  html:        string;
  attachments?: MailAttachment[];
}

export async function sendMail(opts: SendMailOptions): Promise<void> {
  const transporter = createTransport();

  await transporter.sendMail({
    from:        `"Argus" <${process.env.EMAIL}>`,
    to:          opts.to,
    cc:          opts.cc,
    bcc:         opts.bcc,
    subject:     opts.subject,
    html:        opts.html,
    attachments: opts.attachments?.map(a => ({
      filename:    a.filename,
      content:     a.content,
      contentType: a.contentType,
    })),
  });
}