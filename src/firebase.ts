import { initializeApp } from 'firebase/app';
import {
  browserLocalPersistence,
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  indexedDBLocalPersistence,
  setPersistence,
  signInWithPopup,
  signInWithRedirect,
  signOut as firebaseSignOut,
  User,
} from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  getFirestore,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

export const SUPER_ADMIN_EMAIL = 'mukhlisweb@gmail.com';

const REDIRECT_PENDING_KEY = 'sahabat_slb_google_redirect_pending';

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

// Ensure session persists reliably across installed PWA restarts
if (typeof window !== 'undefined') {
  setPersistence(auth, indexedDBLocalPersistence).catch(() => {
    setPersistence(auth, browserLocalPersistence).catch(() => {
      // Fallback to Firebase default persistence
    });
  });
}

export function isStandalonePwa(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  const byDisplayMode = [
    '(display-mode: standalone)',
    '(display-mode: fullscreen)',
    '(display-mode: minimal-ui)',
    '(display-mode: window-controls-overlay)',
  ].some((query) => {
    try {
      return window.matchMedia(query).matches;
    } catch {
      return false;
    }
  });
  return (
    byDisplayMode ||
    nav.standalone === true ||
    (typeof document !== 'undefined' && document.referrer.startsWith('android-app://'))
  );
}

export function markRedirectSignInPending() {
  try {
    window.sessionStorage.setItem(REDIRECT_PENDING_KEY, String(Date.now()));
  } catch {
    // Ignore storage restriction
  }
}

export function clearRedirectSignInPending() {
  try {
    window.sessionStorage.removeItem(REDIRECT_PENDING_KEY);
  } catch {
    // Ignore storage restriction
  }
}

export function isRedirectSignInPending(): boolean {
  try {
    const raw = window.sessionStorage.getItem(REDIRECT_PENDING_KEY);
    if (!raw) return false;
    const ageMs = Date.now() - Number(raw);
    if (Number.isNaN(ageMs) || ageMs > 5 * 60 * 1000) {
      window.sessionStorage.removeItem(REDIRECT_PENDING_KEY);
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function emailToAccessId(email: string): string {
  return email.trim().toLowerCase().replace(/[^a-z0-9]/g, '_');
}

export async function signInWithGoogleRedirect(): Promise<void> {
  markRedirectSignInPending();
  await signInWithRedirect(auth, googleProvider);
}

/**
 * PWA-aware Google Sign-In:
 * Triggers signInWithPopup synchronously within the click gesture (best compatibility
 * with third-party storage partitioning), and automatically falls back to signInWithRedirect
 * when the browser/PWA blocks popups or does not support popups.
 */
export async function signInWithGoogle(): Promise<{ redirected: boolean }> {
  try {
    await signInWithPopup(auth, googleProvider);
    clearRedirectSignInPending();
    return { redirected: false };
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code || '';
    const shouldFallbackToRedirect =
      code === 'auth/popup-blocked' ||
      code === 'auth/operation-not-supported-in-this-environment' ||
      code === 'auth/internal-error';

    if (shouldFallbackToRedirect) {
      await signInWithGoogleRedirect();
      return { redirected: true };
    }
    throw err;
  }
}

export async function resolveGoogleRedirectResult(): Promise<{
  user: User | null;
  error: unknown | null;
}> {
  try {
    const result = await getRedirectResult(auth);
    clearRedirectSignInPending();
    return { user: result?.user ?? null, error: null };
  } catch (error) {
    clearRedirectSignInPending();
    return { user: null, error };
  }
}

export function formatAuthErrorMessage(error: unknown, standalonePwa: boolean): string | null {
  const code = (error as { code?: string })?.code || '';
  if (code === 'auth/popup-closed-by-user') {
    if (standalonePwa) {
      return 'Jendela masuk Google tertutup sebelum login selesai. Di mode aplikasi (PWA), coba klik "Masuk Mode Redirect" di bawah ini.';
    }
    return null;
  }
  if (code === 'auth/cancelled-popup-request') {
    return 'Permintaan masuk sebelumnya dibatalkan. Silakan coba masuk kembali atau gunakan "Masuk Mode Redirect".';
  }
  if (code === 'auth/popup-blocked') {
    return 'Jendela masuk Google diblokir oleh perangkat. Silakan gunakan tombol "Masuk Mode Redirect" di bawah.';
  }
  if (code === 'auth/unauthorized-domain') {
    const host = typeof window !== 'undefined' ? window.location.hostname : '';
    return `Domain aplikasi (${host}) belum terdaftar di Authorized Domains Firebase. Hubungi Admin untuk menambahkan domain ini.`;
  }
  if (code === 'auth/network-request-failed') {
    return 'Koneksi internet terputus saat masuk dengan Google. Periksa jaringan Anda lalu coba kembali.';
  }
  if (code === 'auth/missing-initial-state' || code === 'auth/web-storage-unsupported') {
    return 'Browser pada perangkat membatasi penyimpanan sesi pengalihan (redirect). Coba tombol utama "Masuk dengan Akun Google" atau buka aplikasi melalui Google Chrome.';
  }
  return 'Gagal masuk dengan akun Google. Jika menggunakan aplikasi terinstall (PWA), coba tombol "Masuk Mode Redirect" di bawah.';
}

export async function signOutUser() {
  clearRedirectSignInPending();
  return firebaseSignOut(auth);
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

testConnection();
