import { FirebaseApp, getApps, initializeApp } from 'firebase/app';
import {
  Auth,
  createUserWithEmailAndPassword,
  getAuth,
  onAuthStateChanged,
  reload,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signOut,
  Unsubscribe,
  User,
} from 'firebase/auth';

/**
 * Authoritative Identity Provider: Firebase Authentication (Civilian Accounts Only).
 * All application data, consent records, invitations, location shares, and check-ins
 * are managed by the single authoritative e-Likas Backend API (PostgreSQL + Express).
 */
const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY || '',
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN || '',
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID || '',
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET || '',
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || '',
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID || '',
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
    firebaseConfig.projectId &&
    firebaseConfig.appId &&
    !firebaseConfig.apiKey.includes('YOUR_')
);

let appInstance: FirebaseApp | null = null;
let authInstance: Auth | null = null;

export function getFirebaseAuth(): Auth | null {
  if (!isFirebaseConfigured) return null;
  if (!appInstance) {
    appInstance = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
    authInstance = getAuth(appInstance);
  }
  return authInstance;
}

export function subscribeFirebaseAuth(
  callback: (user: User | null) => void
): Unsubscribe {
  const auth = getFirebaseAuth();
  if (!auth) {
    callback(null);
    return () => {};
  }
  return onAuthStateChanged(auth, callback);
}

export async function signInCivilianAccount(
  email: string,
  password: string
): Promise<User> {
  const auth = getFirebaseAuth();
  if (!auth) {
    throw new Error(
      'Firebase Authentication is not configured in .env. Set EXPO_PUBLIC_FIREBASE_* or continue in Guest Mode.'
    );
  }
  const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
  return cred.user;
}

export async function registerCivilianAccount(
  email: string,
  password: string
): Promise<User> {
  const auth = getFirebaseAuth();
  if (!auth) {
    throw new Error(
      'Firebase Authentication is not configured in .env. Set EXPO_PUBLIC_FIREBASE_* or continue in Guest Mode.'
    );
  }
  const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
  // Proactively dispatch Firebase email verification link so recipient invitations can be verified safely
  await sendEmailVerification(cred.user).catch(() => {});
  return cred.user;
}

export async function sendCivilianEmailVerification(): Promise<void> {
  const auth = getFirebaseAuth();
  if (!auth?.currentUser) {
    throw new Error('Sign in first to send a verification email.');
  }
  await sendEmailVerification(auth.currentUser);
}

export async function reloadCivilianAuthUser(): Promise<{
  uid: string;
  email: string | null;
  emailVerified: boolean;
} | null> {
  const auth = getFirebaseAuth();
  if (!auth?.currentUser) return null;
  await reload(auth.currentUser);
  // Refresh ID token so backend immediately sees updated email_verified claim
  await auth.currentUser.getIdToken(true).catch(() => null);
  return {
    uid: auth.currentUser.uid,
    email: auth.currentUser.email ?? null,
    emailVerified: Boolean(auth.currentUser.emailVerified),
  };
}

export async function signOutCivilianAccount(): Promise<void> {
  const auth = getFirebaseAuth();
  if (!auth) return;
  await signOut(auth);
}

export async function getCurrentIdToken(): Promise<string | null> {
  const auth = getFirebaseAuth();
  if (!auth?.currentUser) return null;
  try {
    return await auth.currentUser.getIdToken();
  } catch {
    return null;
  }
}
