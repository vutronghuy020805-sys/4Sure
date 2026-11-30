import { afterEach, describe, expect, it, vi } from 'vitest';
import { notifySuccessfulLogin } from '../loginNotification';

afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });
describe('Login email request', () => {
  it('sends only a Firebase bearer token, without a client-selected recipient', async () => {
    const fetch = vi.fn().mockResolvedValue({ ok: true }); vi.stubGlobal('fetch', fetch);
    await notifySuccessfulLogin({ getIdToken: vi.fn().mockResolvedValue('verified-token') });
    expect(fetch).toHaveBeenCalledWith('/api/auth/login-notification', expect.objectContaining({ method: 'POST', headers: { Authorization: 'Bearer verified-token' } }));
    expect(fetch.mock.calls[0][1].body).toBeUndefined();
  });
  it('retries transient failures once, without rejecting successful sign-in', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const fetch = vi.fn().mockRejectedValue(new Error('offline')); vi.stubGlobal('fetch', fetch);
    await expect(notifySuccessfulLogin({ getIdToken: vi.fn().mockResolvedValue('token') })).resolves.toBeUndefined();
    expect(fetch).toHaveBeenCalledTimes(2);
  });
  it('does not retry absent mail configuration', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const fetch = vi.fn().mockResolvedValue({ ok: false, status: 503 }); vi.stubGlobal('fetch', fetch);
    await notifySuccessfulLogin({ getIdToken: vi.fn().mockResolvedValue('token') });
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});
