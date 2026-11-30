import { describe, expect, it, vi } from 'vitest';
import type { User } from 'firebase/auth';
vi.mock('../loginNotification', () => ({ notifySuccessfulLogin: vi.fn().mockResolvedValue(undefined) }));
import { notifySuccessfulLogin } from '../loginNotification';

const mocks = vi.hoisted(() => ({ popup: vi.fn(), logout: vi.fn(), observe: vi.fn(), params: vi.fn() }));
vi.mock('firebase/app', () => ({ getApps: () => [], initializeApp: () => ({}) }));
vi.mock('firebase/auth', () => ({
  getAuth: () => ({}),
  GoogleAuthProvider: class { setCustomParameters = mocks.params; },
  onAuthStateChanged: mocks.observe,
  signInWithPopup: mocks.popup,
  signOut: mocks.logout,
}));
import { googleProfile, signInWithGoogle, signOutGoogle, observeGoogleSession, authErrorMessage } from '../authService';

describe('Google authentication', () => {
  const user = { uid: 'firebase-uid', email: 'seller@gmail.com', displayName: 'Seller', photoURL: 'https://example.com/photo', emailVerified: true, providerData: [{ providerId: 'google.com' }] } as User;
  it('uses the verified Firebase uid and Google profile', () => {
    expect(googleProfile(user)).toMatchObject({ id: 'firebase-uid', email: 'seller@gmail.com', loginMethod: 'google', verified_email: true });
    expect(googleProfile(null)).toBeNull();
    expect(googleProfile({ ...user, providerData: [] })).toBeNull();
  });
  it('asks Google to choose an account and propagates popup failures', async () => {
    mocks.popup.mockRejectedValueOnce({ code: 'auth/popup-blocked' });
    await expect(signInWithGoogle()).rejects.toEqual({ code: 'auth/popup-blocked' });
    expect(mocks.params).toHaveBeenCalledWith({ prompt: 'select_account' });
  });
  it('restores and clears the session through the Firebase observer', () => {
    const callback = vi.fn();
    const unsubscribe = vi.fn();
    mocks.observe.mockImplementation((_auth, listener) => {
      listener(user); listener(null); return unsubscribe;
    });
    expect(observeGoogleSession(callback)).toBe(unsubscribe);
    expect(callback).toHaveBeenLastCalledWith(null);
    expect(callback).toHaveBeenCalledWith(expect.objectContaining({ id: user.uid }));
  });
  it('signs out through Firebase and does not hide failures', async () => {
    mocks.logout.mockRejectedValueOnce(new Error('offline'));
    await expect(signOutGoogle()).rejects.toThrow('offline');
  });
  it('requests a login email only after a successful interactive Google login', async () => {
    vi.mocked(notifySuccessfulLogin).mockClear();
    mocks.popup.mockResolvedValueOnce({ user });
    await signInWithGoogle();
    expect(notifySuccessfulLogin).toHaveBeenCalledWith(user);
    mocks.popup.mockRejectedValueOnce(new Error('cancelled'));
    await expect(signInWithGoogle()).rejects.toThrow('cancelled');
    expect(notifySuccessfulLogin).toHaveBeenCalledTimes(1);
  });
  it('provides actionable errors without exposing raw provider messages', () => {
    expect(authErrorMessage({ code: 'auth/popup-blocked' }, 'vi')).toContain('cửa sổ');
    expect(authErrorMessage({ code: 'auth/unauthorized-domain' }, 'en')).toContain('domain');
    expect(authErrorMessage({ message: 'secret-provider-details' }, 'vi')).not.toContain('secret-provider-details');
  });
});
