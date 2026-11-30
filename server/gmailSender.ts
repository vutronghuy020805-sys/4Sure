import nodemailer from 'nodemailer';

export interface LoginMail { subject: string; text: string; html: string; }

export function gmailConfigured() {
  return /^[^\s@<>]+@gmail\.com$/i.test(process.env.GMAIL_USER?.trim() || '') &&
    /^[a-zA-Z]{16}$/.test((process.env.GMAIL_APP_PASSWORD || '').replace(/\s/g, ''));
}

export async function sendGmailLogin(to: string, mail: LoginMail, eventId: string): Promise<void> {
  const user = process.env.GMAIL_USER!.trim();
  const transport = nodemailer.createTransport({
    host: 'smtp.gmail.com', port: 465, secure: true,
    auth: { user, pass: process.env.GMAIL_APP_PASSWORD!.replace(/\s/g, '') },
    connectionTimeout: 5000, greetingTimeout: 5000, socketTimeout: 10000,
    logger: false, debug: false,
  });
  try {
    const result = await transport.sendMail({
      from: { name: 'EcomPulse AI', address: user }, to,
      ...mail, messageId: `<login-${eventId}@gmail.com>`,
      disableFileAccess: true, disableUrlAccess: true,
    });
    if (!result.accepted?.length || result.rejected?.length) throw new Error('recipient_rejected');
  } finally { transport.close(); }
}
