import { FirebaseApp, getApps, initializeApp } from 'firebase/app';
import {
  Auth,
  createUserWithEmailAndPassword,
  getAuth,
  signInAnonymously,
  signInWithEmailAndPassword,
  signOut,
  User,
} from 'firebase/auth';
import {
  collection,
  doc,
  Firestore,
  getFirestore,
  onSnapshot,
  serverTimestamp,
  setDoc,
  Unsubscribe,
} from 'firebase/firestore';
import {
  BroadcastAlert,
  CheckInRecord,
  CivilianProfile,
  EvacuationCenter,
  HazardZone,
  RoadSegment,
} from '../types/models';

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
let dbInstance: Firestore | null = null;

export function getFirebaseServices(): {
  app: FirebaseApp | null;
  auth: Auth | null;
  db: Firestore | null;
  configured: boolean;
} {
  if (!isFirebaseConfigured) {
    return { app: null, auth: null, db: null, configured: false };
  }
  if (!appInstance) {
    appInstance =
      getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
    authInstance = getAuth(appInstance);
    dbInstance = getFirestore(appInstance);
  }
  return {
    app: appInstance,
    auth: authInstance,
    db: dbInstance,
    configured: true,
  };
}

export async function signInWithFirebaseEmail(
  email: string,
  password: string
): Promise<User | null> {
  const { auth } = getFirebaseServices();
  if (!auth) return null;
  const cred = await signInWithEmailAndPassword(auth, email, password);
  return cred.user;
}

export async function registerWithFirebaseEmail(
  email: string,
  password: string
): Promise<User | null> {
  const { auth } = getFirebaseServices();
  if (!auth) return null;
  const cred = await createUserWithEmailAndPassword(auth, email, password);
  return cred.user;
}

export async function signInGuestAnonymously(): Promise<User | null> {
  const { auth } = getFirebaseServices();
  if (!auth) return null;
  const cred = await signInAnonymously(auth);
  return cred.user;
}

export async function signOutFromFirebase(): Promise<void> {
  const { auth } = getFirebaseServices();
  if (!auth) return;
  await signOut(auth);
}

export async function pushProfileToFirestore(
  profile: CivilianProfile
): Promise<void> {
  const { db } = getFirebaseServices();
  if (!db) return;
  try {
    await setDoc(
      doc(db, 'users', profile.uid),
      {
        uid: profile.uid,
        role: 'civilian',
        isGuest: profile.isGuest,
        fullName: profile.fullName,
        phone: profile.phone,
        municipality: profile.municipality,
        barangay: profile.barangay,
        homeAddress: profile.homeAddress,
        vulnerabilities: profile.vulnerabilities,
        accessibilityMode: profile.accessibilityMode,
        locationSharingEnabled: profile.locationSharingEnabled,
        fcmToken: null,
        lastLocation: {
          lat: profile.lastLocation.lat,
          lng: profile.lastLocation.lng,
          accuracyMeters: profile.lastLocation.accuracyMeters,
          updatedAt: serverTimestamp(),
        },
        evacuationStatus:
          profile.evacuationStatus === 'admin_confirmed_safe'
            ? 'self_reported_safe'
            : profile.evacuationStatus,
        assignedCenterId: profile.assignedCenterId,
        checkedInCenterId: profile.checkedInCenterId,
        checkedInAt: profile.checkedInAt ? serverTimestamp() : null,
        adminVerifiedBy: null,
        adminVerifiedAt: null,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (err) {
    console.warn('[e-Likas Firebase] Profile sync skipped:', err);
  }
}

export async function pushCenterToFirestore(
  center: EvacuationCenter
): Promise<void> {
  const { db } = getFirebaseServices();
  if (!db) return;
  try {
    await setDoc(
      doc(db, 'evacuation_centers', center.id),
      { ...center, updatedAt: serverTimestamp() },
      { merge: true }
    );
  } catch (err) {
    console.warn('[e-Likas Firebase] Shelter sync skipped:', err);
  }
}

export async function pushRoadToFirestore(road: RoadSegment): Promise<void> {
  const { db } = getFirebaseServices();
  if (!db) return;
  try {
    await setDoc(
      doc(db, 'road_segments', road.id),
      { ...road, updatedAt: serverTimestamp() },
      { merge: true }
    );
  } catch (err) {
    console.warn('[e-Likas Firebase] Road sync skipped:', err);
  }
}

export async function pushHazardToFirestore(hazard: HazardZone): Promise<void> {
  const { db } = getFirebaseServices();
  if (!db) return;
  try {
    await setDoc(
      doc(db, 'hazard_zones', hazard.id),
      { ...hazard, updatedAt: serverTimestamp() },
      { merge: true }
    );
  } catch (err) {
    console.warn('[e-Likas Firebase] Hazard sync skipped:', err);
  }
}

export async function pushAlertToFirestore(alert: BroadcastAlert): Promise<void> {
  const { db } = getFirebaseServices();
  if (!db) return;
  try {
    await setDoc(
      doc(db, 'alerts', alert.id),
      { ...alert, createdAt: serverTimestamp() },
      { merge: true }
    );
  } catch (err) {
    console.warn('[e-Likas Firebase] Alert sync skipped:', err);
  }
}

export async function pushCheckInToFirestore(
  checkIn: CheckInRecord
): Promise<void> {
  const { db } = getFirebaseServices();
  if (!db) return;
  try {
    await setDoc(
      doc(db, 'check_ins', checkIn.id),
      { ...checkIn, updatedAt: serverTimestamp() },
      { merge: true }
    );
  } catch (err) {
    console.warn('[e-Likas Firebase] Check-in sync skipped:', err);
  }
}

export function subscribeFirestoreCollections(handlers: {
  onCenters?: (items: EvacuationCenter[]) => void;
  onRoads?: (items: RoadSegment[]) => void;
  onHazards?: (items: HazardZone[]) => void;
  onAlerts?: (items: BroadcastAlert[]) => void;
  onCheckIns?: (items: CheckInRecord[]) => void;
}): Unsubscribe {
  const { db } = getFirebaseServices();
  if (!db) return () => {};

  const unsubs: Unsubscribe[] = [];

  if (handlers.onCenters) {
    unsubs.push(
      onSnapshot(
        collection(db, 'evacuation_centers'),
        (snap) => {
          if (snap.empty) return;
          handlers.onCenters!(
            snap.docs.map((d) => ({ ...(d.data() as EvacuationCenter), id: d.id }))
          );
        },
        () => {}
      )
    );
  }

  if (handlers.onRoads) {
    unsubs.push(
      onSnapshot(
        collection(db, 'road_segments'),
        (snap) => {
          if (snap.empty) return;
          handlers.onRoads!(
            snap.docs.map((d) => ({ ...(d.data() as RoadSegment), id: d.id }))
          );
        },
        () => {}
      )
    );
  }

  if (handlers.onHazards) {
    unsubs.push(
      onSnapshot(
        collection(db, 'hazard_zones'),
        (snap) => {
          if (snap.empty) return;
          handlers.onHazards!(
            snap.docs.map((d) => ({ ...(d.data() as HazardZone), id: d.id }))
          );
        },
        () => {}
      )
    );
  }

  if (handlers.onAlerts) {
    unsubs.push(
      onSnapshot(
        collection(db, 'alerts'),
        (snap) => {
          if (snap.empty) return;
          handlers.onAlerts!(
            snap.docs.map((d) => ({ ...(d.data() as BroadcastAlert), id: d.id }))
          );
        },
        () => {}
      )
    );
  }

  if (handlers.onCheckIns) {
    unsubs.push(
      onSnapshot(
        collection(db, 'check_ins'),
        (snap) => {
          if (snap.empty) return;
          handlers.onCheckIns!(
            snap.docs.map((d) => ({ ...(d.data() as CheckInRecord), id: d.id }))
          );
        },
        () => {}
      )
    );
  }

  return () => {
    unsubs.forEach((u) => u());
  };
}
