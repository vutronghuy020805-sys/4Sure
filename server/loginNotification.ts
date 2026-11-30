import { createHash } from 'node:crypto';
import { getApps, initializeApp } from 'firebase-admin/app';
import { getAuth, type DecodedIdToken } from 'firebase-admin/auth';
import type { RequestHandler } from 'express';
import config from '../firebase-applet-config.json' with { type: 'json' };
import { gmailConfigured, sendGmailLogin } from './gmailSender.js';

function verifyLogin(token: string) {
  const app = getApps().find(app => app.name === 'login-notifications') ?? initializeApp({
    projectId: process.env.FIREBASE_PROJECT_ID || process.env.VITE_FIREBASE_PROJECT_ID || config.projectId,
  }, 'login-notifications');
  // Public-key verification needs the project ID, not a service-account private key.
  return getAuth(app).verifyIdToken(token);
}

export function loginEmail(authTime: number) {
  const time = new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh', dateStyle: 'full', timeStyle: 'long',
  }).format(new Date(authTime * 1000));
  const subject = 'EcomPulse AI — Đăng nhập thành công';
  const text = `Xin chào,\n\nBạn đã đăng nhập thành công vào EcomPulse AI bằng tài khoản Google.\nThời gian: ${time} (giờ Việt Nam).\n\nNếu đây là bạn, không cần làm gì thêm. Nếu bạn không thực hiện đăng nhập này, hãy kiểm tra hoạt động bảo mật tài khoản Google tại https://myaccount.google.com/security và liên hệ quản trị viên EcomPulse.\n\nEcomPulse không yêu cầu bạn gửi mật khẩu hoặc mã xác minh qua email.\nĐây là thông báo tự động từ EcomPulse AI.`;
  const html = `<html lang="vi"><body style="margin:0;padding:32px 16px;background:#f3f5fa;font-family:Arial,sans-serif;color:#182039"><div style="max-width:560px;margin:auto;background:#fff;border-radius:16px;overflow:hidden"><div style="padding:25px 30px;background:#0c132b;color:#fff;font-size:23px;font-weight:bold">EcomPulse <span style="color:#78caff">AI</span></div><div style="padding:30px"><h1 style="font-size:23px;margin-top:0">Đăng nhập thành công</h1><p style="line-height:1.7">Xin chào,<br>Bạn đã đăng nhập thành công vào EcomPulse AI bằng tài khoản Google.</p><p style="padding:16px;background:#f2f5fb;border-radius:8px;line-height:1.7"><strong>Thời gian đăng nhập</strong><br>${time}<br><small>Giờ Việt Nam</small></p><p style="line-height:1.7">Nếu đây là bạn, không cần làm gì thêm. Nếu bạn không thực hiện đăng nhập này, hãy <a href="https://myaccount.google.com/security">kiểm tra bảo mật tài khoản Google</a> và liên hệ quản trị viên EcomPulse.</p><p style="font-size:12px;color:#637089;line-height:1.7">EcomPulse không yêu cầu bạn gửi mật khẩu hoặc mã xác minh qua email.<br>Đây là thông báo tự động từ EcomPulse AI.</p></div></div></body></html>`;
  return { subject, text, html };
}

// Classify provider errors without exposing addresses, secrets or raw messages.
export function mailFailureReason(value: unknown): string {
  const message = typeof (value as { message?: unknown })?.message === 'string'
    ? (value as { message: string }).message.toLowerCase() : '';
  if (message.includes('only send testing emails')) return 'test_recipient_restricted';
  if (message.includes('domain') && message.includes('not verified')) return 'sender_domain_not_verified';
  if (message.includes('api key') && (message.includes('invalid') || message.includes('not found'))) return 'invalid_api_key';
  return 'provider_rejected';
}

// Dependency injection keeps tests offline: no real recipient or provider is contacted.
export function createLoginNotificationHandler(deps: {
  verify?: (token: string) => Promise<DecodedIdToken>;
  send?: typeof fetch;
  now?: () => number;
  gmailSend?: typeof sendGmailLogin;
} = {}): RequestHandler {
  // SMTP has no idempotency API. Reserve before sending to suppress concurrent
  // requests/retries in this process. This is not a cross-instance durable lock.
  const gmailAttempts = new Map<string, { expires: number; state: 'pending' | 'accepted' | 'failed' }>();
  return async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const bearer = req.get('authorization')?.match(/^Bearer ([^\s]+)$/i)?.[1];
    if (!bearer || bearer.length > 10000) { res.status(401).json({ error: 'unauthorized' }); return; }
    let identity: DecodedIdToken;
    try { identity = await (deps.verify || verifyLogin)(bearer); }
    catch { res.status(401).json({ error: 'unauthorized' }); return; }
    const now = Math.floor((deps.now || Date.now)() / 1000);
    // Only a recent, verified Google sign-in may trigger mail. Refreshing a token
    // cannot change auth_time, so replay stops well before provider dedup expires.
    if (!identity.uid || identity.email_verified !== true || !identity.email ||
      identity.firebase?.sign_in_provider !== 'google.com' ||
      !Number.isInteger(identity.auth_time) || identity.auth_time > now || now - identity.auth_time > 300) {
      res.status(403).json({ error: 'recent_google_login_required' }); return;
    }
    // Same verified login => same body and key across processes, retries and token refreshes.
    const eventId = createHash('sha256').update(`${identity.aud}:${identity.uid}:${identity.auth_time}`).digest('hex');
    const provider = process.env.LOGIN_EMAIL_PROVIDER || 'resend';
    if (provider === 'gmail') {
      if (!gmailConfigured()) { res.status(503).json({ error: 'gmail_not_configured' }); return; }
      for (const [id, entry] of gmailAttempts) if (entry.expires < now) gmailAttempts.delete(id);
      const previous = gmailAttempts.get(eventId);
      if (previous) {
        if (previous.state === 'failed') res.status(424).json({ error: 'gmail_send_failed' });
        else res.status(202).json({ status: previous.state });
        return;
      }
      if (gmailAttempts.size >= 2000) { res.status(429).json({ error: 'email_rate_limited' }); return; }
      const entry = { expires: now + 360, state: 'pending' as 'pending' | 'accepted' | 'failed' };
      gmailAttempts.set(eventId, entry);
      try {
        await (deps.gmailSend || sendGmailLogin)(identity.email, loginEmail(identity.auth_time), eventId);
        entry.state = 'accepted';
        console.info('[login-email] Gmail accepted notification');
        res.status(202).json({ status: 'accepted' });
      } catch (error) {
        entry.state = 'failed';
        const reason = (error as { code?: string })?.code === 'EAUTH' ? 'gmail_auth_failed' : 'gmail_send_failed';
        console.warn('[login-email]', reason);
        // SMTP timeout can mean the message was accepted. Do not automatically resend.
        res.status(424).json({ error: reason });
      }
      return;
    }
    if (provider !== 'resend') { res.status(503).json({ error: 'email_provider_invalid' }); return; }
    const key = process.env.RESEND_API_KEY;
    const from = process.env.LOGIN_EMAIL_FROM;
    if (!key || !from) { res.status(503).json({ error: 'email_not_configured' }); return; }
    try {
      const response = await (deps.send || fetch)('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', 'Idempotency-Key': `login-${eventId}` },
        body: JSON.stringify({ from, to: [identity.email], ...loginEmail(identity.auth_time) }),
        signal: AbortSignal.timeout(10000),
      });
      if (!response.ok) {
        // Never log tokens, recipient addresses, or provider response bodies.
        const details = await response.json().catch(() => null);
        const reason = mailFailureReason(details);
        console.warn('[login-email] Provider rejected request:', response.status, reason);
        const permanent = response.status >= 400 && response.status < 500 && ![408, 409, 429].includes(response.status);
        res.status(permanent ? 424 : 502).json({ error: reason }); return;
      }
      res.status(202).json({ status: 'accepted' });
    } catch {
      console.warn('[login-email] Provider request failed');
      res.status(502).json({ error: 'email_provider_unavailable' });
    }
  };
}
