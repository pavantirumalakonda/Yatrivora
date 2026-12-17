import { initializeApp, getApps, FirebaseApp } from 'firebase/app';
import {
  getAuth,
  Auth,
  GoogleAuthProvider,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  sendPasswordResetEmail,
  signOut,
  onAuthStateChanged,
  EmailAuthProvider,
  reauthenticateWithCredential,
  updatePassword,
  updateProfile,
  User as FirebaseUser,
} from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  Firestore,
  doc,
  getDoc,
  setDoc,
} from 'firebase/firestore';
import type { Analytics } from 'firebase/analytics';
import {
  CurrencyCode,
  GeneratedTrip,
  RoomBooking,
  TravelExpense,
  UserAccount,
} from '../types';

export interface FirebaseConfigValues {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId: string;
  measurementId?: string;
}

const DEFAULT_FIREBASE_CONFIG: FirebaseConfigValues = {
  apiKey: 'AIzaSyAhqvZ6WGjZAftuUSmkMI4GD_NoIJf2DBI',
  authDomain: 'yatrivora-2979d.firebaseapp.com',
  projectId: 'yatrivora-2979d',
  storageBucket: 'yatrivora-2979d.firebasestorage.app',
  messagingSenderId: '617442780337',
  appId: '1:617442780337:web:b91f92e7731db89389ae90',
  measurementId: 'G-S95Q4WSLZR',
};

export function getEnvFirebaseConfig(): FirebaseConfigValues | null {
  const apiKey = import.meta.env.VITE_FIREBASE_API_KEY?.trim();
  const authDomain = import.meta.env.VITE_FIREBASE_AUTH_DOMAIN?.trim();
  const projectId = import.meta.env.VITE_FIREBASE_PROJECT_ID?.trim();
  const appId = import.meta.env.VITE_FIREBASE_APP_ID?.trim();

  if (apiKey && authDomain && projectId && appId) {
    return {
      apiKey,
      authDomain,
      projectId,
      storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET?.trim() || '',
      messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID?.trim() || '',
      appId,
      measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID?.trim() || '',
    };
  }
  return DEFAULT_FIREBASE_CONFIG;
}

let cachedApp: FirebaseApp | null = null;
let cachedAuth: Auth | null = null;
let cachedDb: Firestore | null = null;
let cachedAnalyticsPromise: Promise<Analytics | null> | null = null;

export function isFirebaseConfigured(): boolean {
  return getEnvFirebaseConfig() !== null;
}

function initAnalyticsSafely(app: FirebaseApp, measurementId?: string): Promise<Analytics | null> {
  if (typeof window === 'undefined' || !measurementId) {
    return Promise.resolve(null);
  }
  if (!cachedAnalyticsPromise) {
    cachedAnalyticsPromise = import('firebase/analytics')
      .then(async ({ getAnalytics, isSupported }) => {
        const supported = await isSupported();
        return supported ? getAnalytics(app) : null;
      })
      .catch(() => null);
  }
  return cachedAnalyticsPromise;
}

function ensureFirebase(): { app: FirebaseApp; auth: Auth; db: Firestore } | null {
  const config = getEnvFirebaseConfig();
  if (!config) return null;

  if (!cachedApp) {
    const existing = getApps();
    const matching = existing.find((a) => a.options.appId === config.appId);
    cachedApp = matching || initializeApp(config);
  }
  if (!cachedAuth) {
    cachedAuth = getAuth(cachedApp);
  }
  if (!cachedDb) {
    try {
      cachedDb = initializeFirestore(cachedApp, {
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager(),
        }),
      });
    } catch {
      cachedDb = getFirestore(cachedApp);
    }
  }

  void initAnalyticsSafely(cachedApp, config.measurementId);

  return { app: cachedApp, auth: cachedAuth, db: cachedDb };
}

export function initializeFirebaseServices(): boolean {
  return ensureFirebase() !== null;
}

export async function trackFirebaseEvent(
  eventName: string,
  params?: Record<string, string | number | boolean>
): Promise<void> {
  const fb = ensureFirebase();
  if (!fb) return;
  const config = getEnvFirebaseConfig();
  const analytics = await initAnalyticsSafely(fb.app, config?.measurementId);
  if (!analytics) return;
  try {
    const { logEvent } = await import('firebase/analytics');
    logEvent(analytics, eventName, params);
  } catch {
    // Ignore analytics errors (e.g. ad-blockers)
  }
}

export function getFirebaseAuthInstance(): Auth | null {
  return ensureFirebase()?.auth || null;
}

export function onFirebaseAuthChange(
  callback: (user: UserAccount | null) => void
): () => void {
  const auth = getFirebaseAuthInstance();
  if (!auth) return () => {};
  return onAuthStateChanged(auth, (fbUser) => {
    callback(fbUser ? mapFirebaseUserToAccount(fbUser) : null);
  });
}

export function mapFirebaseUserToAccount(
  fbUser: FirebaseUser,
  providerOverride?: 'email' | 'google'
): UserAccount {
  const email = fbUser.email || 'traveler@yatrivora.com';
  const rawName =
    fbUser.displayName ||
    email
      .split('@')[0]
      .replace(/[._-]+/g, ' ')
      .replace(/\b\w/g, (c) => c.toUpperCase());

  const isGoogle =
    providerOverride === 'google' ||
    fbUser.providerData.some((p) => p.providerId === 'google.com');

  return {
    id: fbUser.uid,
    email,
    provider: isGoogle ? 'google' : 'email',
    name: rawName || 'Yatrivora Traveler',
    avatarColor: isGoogle ? '#E05A47' : '#1B6B5F',
    createdAt: fbUser.metadata.creationTime || new Date().toISOString(),
  };
}

export function formatFirebaseAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code || '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
      return 'Incorrect email or password. Try again or use "Forgot Password?".';
    case 'auth/user-not-found':
      return 'No Firebase account found for this email. Click Sign Up to create one.';
    case 'auth/email-already-in-use':
      return 'This email is already registered in Firebase. Please log in instead.';
    case 'auth/weak-password':
      return 'Password is too weak. Please use at least 6 characters.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'Google sign-in popup was closed before completing.';
    case 'auth/popup-blocked':
      return 'Browser blocked the Google sign-in popup. Please allow popups for this site and retry.';
    case 'auth/account-exists-with-different-credential':
      return 'An account already exists with this email using a different sign-in method.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment and try again.';
    case 'auth/network-request-failed':
      return 'Network error while reaching Firebase. Check your connection and try again.';
    case 'auth/unauthorized-domain': {
      const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
      return `Add "${host}" to Firebase Console -> Authentication -> Settings -> Authorized domains to enable Google sign-in.`;
    }
    case 'auth/operation-not-allowed':
      return 'Enable Email/Password & Google providers in Firebase Console -> Authentication -> Sign-in method.';
    case 'auth/requires-recent-login':
      return 'Please sign out and sign back in before changing your password.';
    default:
      return (err as Error)?.message || 'Authentication error. Please try again.';
  }
}

export async function firebaseEmailLogin(
  email: string,
  password: string
): Promise<UserAccount> {
  const fb = ensureFirebase();
  if (!fb) throw new Error('Firebase is not configured.');
  const cred = await signInWithEmailAndPassword(fb.auth, email, password);
  const account = mapFirebaseUserToAccount(cred.user, 'email');
  void setDoc(
    doc(fb.db, 'users', cred.user.uid),
    {
      email: account.email,
      name: account.name,
      provider: 'email',
      lastLoginAt: new Date().toISOString(),
    },
    { merge: true }
  ).catch(() => {});
  void trackFirebaseEvent('login', { method: 'email' });
  return account;
}

export async function firebaseEmailSignup(
  email: string,
  password: string
): Promise<UserAccount> {
  const fb = ensureFirebase();
  if (!fb) throw new Error('Firebase is not configured.');
  const cred = await createUserWithEmailAndPassword(fb.auth, email, password);
  const account = mapFirebaseUserToAccount(cred.user, 'email');
  try {
    await setDoc(
      doc(fb.db, 'users', cred.user.uid),
      {
        email: account.email,
        name: account.name,
        provider: 'email',
        createdAt: account.createdAt,
        lastLoginAt: new Date().toISOString(),
      },
      { merge: true }
    );
  } catch {
    // Firestore rules may not be configured yet; Auth still succeeds
  }
  void trackFirebaseEvent('sign_up', { method: 'email' });
  return account;
}

export async function firebaseGoogleLogin(): Promise<UserAccount | null> {
  const fb = ensureFirebase();
  if (!fb) throw new Error('Firebase is not configured.');
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  try {
    const cred = await signInWithPopup(fb.auth, provider);
    const account = mapFirebaseUserToAccount(cred.user, 'google');
    try {
      await setDoc(
        doc(fb.db, 'users', cred.user.uid),
        {
          email: account.email,
          name: account.name,
          provider: 'google',
          createdAt: account.createdAt,
          lastLoginAt: new Date().toISOString(),
        },
        { merge: true }
      );
    } catch {
      // Ignore if Firestore not enabled yet
    }
    void trackFirebaseEvent('login', { method: 'google' });
    return account;
  } catch (err) {
    const code = (err as { code?: string })?.code || '';
    if (code === 'auth/popup-blocked') {
      await signInWithRedirect(fb.auth, provider);
      return null;
    }
    throw err;
  }
}

export async function firebaseCheckGoogleRedirect(): Promise<UserAccount | null> {
  const fb = ensureFirebase();
  if (!fb) return null;
  try {
    const cred = await getRedirectResult(fb.auth);
    if (!cred?.user) return null;
    const account = mapFirebaseUserToAccount(cred.user, 'google');
    try {
      await setDoc(
        doc(fb.db, 'users', cred.user.uid),
        {
          email: account.email,
          name: account.name,
          provider: 'google',
          createdAt: account.createdAt,
          lastLoginAt: new Date().toISOString(),
        },
        { merge: true }
      );
    } catch {
      // Ignore if Firestore not enabled yet
    }
    void trackFirebaseEvent('login', { method: 'google' });
    return account;
  } catch {
    return null;
  }
}

export async function firebaseResetPassword(email: string): Promise<void> {
  const fb = ensureFirebase();
  if (!fb) throw new Error('Firebase is not configured.');
  await sendPasswordResetEmail(fb.auth, email);
}

export async function firebaseLogout(): Promise<void> {
  const fb = ensureFirebase();
  if (!fb) return;
  await signOut(fb.auth);
}

export async function firebaseChangePassword(
  currentPassword: string,
  newPassword: string
): Promise<void> {
  const fb = ensureFirebase();
  if (!fb) throw new Error('Firebase is not configured.');
  const user = fb.auth.currentUser;
  if (!user || !user.email) {
    throw new Error('No active signed-in email account found.');
  }
  const hasPasswordProvider = user.providerData.some(
    (p) => p.providerId === 'password'
  );
  if (!hasPasswordProvider) {
    throw new Error(
      'You signed in with Google. Manage your password in your Google Account settings.'
    );
  }
  const cred = EmailAuthProvider.credential(user.email, currentPassword);
  await reauthenticateWithCredential(user, cred);
  await updatePassword(user, newPassword);
}

export async function firebaseUpdateDisplayName(newName: string): Promise<void> {
  const fb = ensureFirebase();
  if (!fb) return;
  const user = fb.auth.currentUser;
  if (!user) return;
  await updateProfile(user, { displayName: newName.trim() });
  try {
    await setDoc(
      doc(fb.db, 'users', user.uid),
      { name: newName.trim(), updatedAt: new Date().toISOString() },
      { merge: true }
    );
  } catch {
    // Non-blocking
  }
}

export interface FirestoreUserWorkspace {
  activeTrip?: GeneratedTrip | null;
  savedTrips?: GeneratedTrip[];
  searchHistory?: GeneratedTrip[];
  bookings?: RoomBooking[];
  expenses?: TravelExpense[];
  expenseBudgetINR?: number;
  currency?: CurrencyCode;
  updatedAt?: string;
}

function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const cleaned: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        cleaned[k] = stripUndefinedDeep(v);
      }
    }
    return cleaned as T;
  }
  return value;
}

export async function loadWorkspaceFromFirestore(
  uid: string
): Promise<FirestoreUserWorkspace | null> {
  const fb = ensureFirebase();
  if (!fb) return null;
  try {
    const snap = await getDoc(doc(fb.db, 'users', uid));
    if (!snap.exists()) return null;
    return snap.data() as FirestoreUserWorkspace;
  } catch {
    return null;
  }
}

export async function saveWorkspaceToFirestore(
  uid: string,
  partial: FirestoreUserWorkspace
): Promise<boolean> {
  const fb = ensureFirebase();
  if (!fb) return false;
  try {
    const payload = stripUndefinedDeep({
      ...partial,
      updatedAt: new Date().toISOString(),
    });
    await setDoc(doc(fb.db, 'users', uid), payload, { merge: true });
    return true;
  } catch {
    // Keep local storage working even if Firestore rules block writes
    return false;
  }
}
