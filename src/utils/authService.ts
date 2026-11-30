import { getApps, initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import config from '../../firebase-applet-config.json';
import type { GoogleUserProfile } from '../types';
import { notifySuccessfulLogin } from './loginNotification';

const app = getApps().find(app => app.name === 'ecompulse-auth') ?? initializeApp({
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || config.apiKey,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || config.authDomain,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || config.projectId,
  appId: import.meta.env.VITE_FIREBASE_APP_ID || config.appId,
}, 'ecompulse-auth');
const auth = getAuth(app);

export function googleProfile(user: User | null): GoogleUserProfile | null {
  if (!user || !user.providerData.some(provider => provider.providerId === 'google.com')) return null;
  return { id: user.uid, email: user.email || '', name: user.displayName || user.email || 'Google user',
    picture: user.photoURL || '', verified_email: user.emailVerified, loginMethod: 'google' };
}

export function observeGoogleSession(callback: (user: GoogleUserProfile | null) => void) {
  return onAuthStateChanged(auth, user => callback(googleProfile(user)));
}

export async function signInWithGoogle() {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const result = await signInWithPopup(auth, provider);
  void notifySuccessfulLogin(result.user);
  return result;
}

export function signOutGoogle() { return signOut(auth); }

export function authErrorMessage(error: unknown, language: 'vi' | 'en'): string {
  const code = (error as { code?: string })?.code;
  const messages: Record<string, [string, string]> = {
    'auth/popup-closed-by-user': ['Bạn đã đóng cửa sổ đăng nhập. Hãy thử lại khi sẵn sàng.', 'The sign-in window was closed. Please try again.'],
    'auth/cancelled-popup-request': ['Đang có một cửa sổ đăng nhập khác. Vui lòng thử lại.', 'Another sign-in window is active. Please try again.'],
    'auth/popup-blocked': ['Trình duyệt đã chặn cửa sổ Google. Hãy cho phép cửa sổ bật lên rồi thử lại.', 'Allow popups for this website, then try again.'],
    'auth/unauthorized-domain': ['Tên miền này chưa được cho phép đăng nhập. Vui lòng liên hệ quản trị viên.', 'This domain is not authorized for sign-in. Contact your administrator.'],
    'auth/operation-not-allowed': ['Đăng nhập Google chưa được bật. Vui lòng liên hệ quản trị viên.', 'Google sign-in is not enabled. Contact your administrator.'],
    'auth/network-request-failed': ['Không thể kết nối. Hãy kiểm tra mạng và thử lại.', 'Unable to connect. Check your connection and retry.'],
    'auth/user-disabled': ['Tài khoản này đã bị vô hiệu hóa. Vui lòng liên hệ quản trị viên.', 'This account is disabled. Contact your administrator.'],
  };
  return (messages[code || ''] || ['Không thể đăng nhập. Vui lòng thử lại hoặc liên hệ quản trị viên.', 'Sign-in failed. Retry or contact your administrator.'])[language === 'vi' ? 0 : 1];
}
