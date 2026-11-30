import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { createLoginNotificationHandler, loginEmail, mailFailureReason } from '../loginNotification';

const now = 1800000000000;
const identity = { uid: 'user-1', aud: 'test-project', email: 'user@example.com', email_verified: true,
  auth_time: now / 1000 - 10, firebase: { sign_in_provider: 'google.com' } } as DecodedIdToken;
beforeEach(() => { vi.stubEnv('LOGIN_EMAIL_PROVIDER', 'resend'); vi.stubEnv('RESEND_API_KEY', 'test-key'); vi.stubEnv('LOGIN_EMAIL_FROM', 'EcomPulse <notify@example.com>'); });
afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); });

async function invoke(overrides: Partial<DecodedIdToken> = {}, authorization: string | undefined = 'Bearer test-token', send = vi.fn().mockResolvedValue({ ok: true })) {
  const verify = vi.fn().mockResolvedValue({ ...identity, ...overrides });
  const handler = createLoginNotificationHandler({ verify, send, now: () => now });
  const res = { setHeader: vi.fn(), status: vi.fn().mockReturnThis(), json: vi.fn() };
  await handler({ get: () => authorization, body: { email: 'attacker@example.com' } } as any, res as any, vi.fn());
  return { res, verify, send };
}

describe('Login notification endpoint', () => {
  it('uses verified Gmail recipient and suppresses repeated SMTP requests', async () => {
    vi.stubEnv('LOGIN_EMAIL_PROVIDER', 'gmail');
    vi.stubEnv('GMAIL_USER', 'sender@gmail.com');
    vi.stubEnv('GMAIL_APP_PASSWORD', 'abcd efgh ijkl mnop');
    const gmailSend = vi.fn().mockResolvedValue(undefined);
    const send = vi.fn();
    const handler = createLoginNotificationHandler({ verify: async () => identity, now: () => now, gmailSend, send });
    const res = () => ({ setHeader: vi.fn(), status: vi.fn().mockReturnThis(), json: vi.fn() });
    const a = res(); const b = res();
    await Promise.all([a,b].map(r => handler({ get: () => 'Bearer token', body: { email: 'other@example.com' } } as any, r as any, vi.fn())));
    expect(gmailSend).toHaveBeenCalledTimes(1);
    expect(gmailSend).toHaveBeenCalledWith(identity.email, expect.objectContaining({ subject: expect.stringContaining('Đăng nhập thành công') }), expect.any(String));
    expect(send).not.toHaveBeenCalled();
    expect(a.status).toHaveBeenCalledWith(202);
  });
  it('does not fall back to Resend when Gmail credentials are missing', async () => {
    vi.stubEnv('LOGIN_EMAIL_PROVIDER', 'gmail'); vi.stubEnv('GMAIL_USER', ''); vi.stubEnv('GMAIL_APP_PASSWORD', '');
    const { res, send } = await invoke();
    expect(res.status).toHaveBeenCalledWith(503); expect(send).not.toHaveBeenCalled();
  });
  it('does not repeat ambiguous SMTP failures or expose credentials', async () => {
    vi.stubEnv('LOGIN_EMAIL_PROVIDER', 'gmail'); vi.stubEnv('GMAIL_USER', 'sender@gmail.com'); vi.stubEnv('GMAIL_APP_PASSWORD', 'abcdefghijklmnop');
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const gmailSend = vi.fn().mockRejectedValue({ code: 'EAUTH', message: 'secret SMTP details' });
    const handler = createLoginNotificationHandler({ verify: async () => identity, now: () => now, gmailSend });
    const res = { setHeader: vi.fn(), status: vi.fn().mockReturnThis(), json: vi.fn() };
    for (let i=0;i<2;i++) await handler({ get: () => 'Bearer token' } as any, res as any, vi.fn());
    expect(gmailSend).toHaveBeenCalledTimes(1);
    expect(res.status).toHaveBeenCalledWith(424);
    expect(console.warn).toHaveBeenCalledWith('[login-email]', 'gmail_auth_failed');
  });
  it('requires a bearer token before calling the verifier or mail provider', async () => {
    const { res, verify, send } = await invoke({}, '');
    expect(res.status).toHaveBeenCalledWith(401);
    expect(verify).not.toHaveBeenCalled(); expect(send).not.toHaveBeenCalled();
  });
  it('rejects invalid Firebase tokens without sending email', async () => {
    const send = vi.fn();
    const handler = createLoginNotificationHandler({ verify: vi.fn().mockRejectedValue(new Error('invalid signature')), send });
    const res = { setHeader: vi.fn(), status: vi.fn().mockReturnThis(), json: vi.fn() };
    await handler({ get: () => 'Bearer bad-token' } as any, res as any, vi.fn());
    expect(res.status).toHaveBeenCalledWith(401); expect(send).not.toHaveBeenCalled();
  });
  it.each([
    { email_verified: false }, { email: undefined }, { auth_time: now / 1000 - 301 },
    { auth_time: now / 1000 + 10 }, { firebase: { sign_in_provider: 'password' } },
  ])('rejects unverified, non-Google or stale identities: %j', async (override) => {
    const { res, send } = await invoke(override as Partial<DecodedIdToken>);
    expect(res.status).toHaveBeenCalledWith(403); expect(send).not.toHaveBeenCalled();
  });
  it('takes the recipient only from verified identity, never from request body', async () => {
    const { res, send } = await invoke();
    const payload = JSON.parse(send.mock.calls[0][1].body);
    expect(payload.to).toEqual(['user@example.com']);
    expect(payload.subject).toContain('Đăng nhập thành công');
    expect(payload.html).not.toContain('test-token');
    expect(res.status).toHaveBeenCalledWith(202);
  });
  it('keeps identical provider payload/key for retries and changes key for a new login', async () => {
    const a = await invoke(); const b = await invoke(); const c = await invoke({ auth_time: identity.auth_time + 1 });
    const options = (result: typeof a) => result.send.mock.calls[0][1];
    expect(options(a).headers['Idempotency-Key']).toBe(options(b).headers['Idempotency-Key']);
    expect(options(a).body).toBe(options(b).body);
    expect(options(a).headers['Idempotency-Key']).not.toBe(options(c).headers['Idempotency-Key']);
  });
  it('reports missing configuration without contacting the provider', async () => {
    vi.stubEnv('RESEND_API_KEY', '');
    const { res, send } = await invoke();
    expect(res.status).toHaveBeenCalledWith(503); expect(send).not.toHaveBeenCalled();
  });
  it('does not claim delivery on provider rejection', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { res } = await invoke({}, 'Bearer token', vi.fn().mockResolvedValue({ ok: false, status: 429, json: async () => ({}) }));
    expect(res.status).toHaveBeenCalledWith(502);
  });
  it('identifies test-recipient restrictions without exposing the email in the response', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const details = { message: 'You can only send testing emails to your own email address (private@example.com).' };
    expect(mailFailureReason(details)).toBe('test_recipient_restricted');
    const { res } = await invoke({}, 'Bearer token', vi.fn().mockResolvedValue({ ok: false, status: 403, json: async () => details }));
    expect(res.status).toHaveBeenCalledWith(424);
    expect(res.json).toHaveBeenCalledWith({ error: 'test_recipient_restricted' });
  });
  it('includes a stable event time and both HTML and text alternatives', () => {
    const email = loginEmail(identity.auth_time);
    expect(email.text).toContain('giờ Việt Nam');
    expect(email.html).toContain('https://myaccount.google.com/security');
  });
});
