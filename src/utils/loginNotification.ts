import type { User } from 'firebase/auth';

// Called only after an interactive sign-in, never from the session observer.
// Mail failure must not turn a successful Google sign-in into a login error.
export async function notifySuccessfulLogin(user: Pick<User, 'getIdToken'>): Promise<void> {
  try {
    const token = await user.getIdToken();
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const response = await fetch('/api/auth/login-notification', {
          method: 'POST', headers: { Authorization: `Bearer ${token}` },
          signal: AbortSignal.timeout(15000),
        });
        if (response.ok) return;
        if (response.status < 500 || response.status === 503) break;
      } catch { /* Retry once; the server uses the same idempotency key. */ }
    }
    console.warn('[login-email] Notification unavailable; Google sign-in succeeded.');
  } catch {
    console.warn('[login-email] Notification unavailable; Google sign-in succeeded.');
  }
}
