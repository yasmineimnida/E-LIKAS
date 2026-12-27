import 'dotenv/config';
import { applicationDefault, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { PagasaCapFeedService } from './agencyFeedImporter.js';
import { createCivilianApp, dispatchSafetyAlertPush } from './app.js';
import { createExpoPushDispatcher } from './pushService.js';
import { PostgresCivilianStore, type AuthUser } from './store.js';

const PORT = Number(process.env.PORT || 4000);
const DATABASE_URL = process.env.DATABASE_URL?.trim() || '';
const FIREBASE_PROJECT_ID = process.env.FIREBASE_PROJECT_ID?.trim() || '';
const GOOGLE_APPLICATION_CREDENTIALS =
  process.env.GOOGLE_APPLICATION_CREDENTIALS?.trim() || '';
const EXPO_PUSH_ENDPOINT = process.env.EXPO_PUSH_ENDPOINT?.trim() || '';
const EXPO_ACCESS_TOKEN = process.env.EXPO_ACCESS_TOKEN?.trim() || '';
const ENABLE_LIVE_PAGASA_CAP_POLL =
  process.env.ENABLE_LIVE_PAGASA_CAP_POLL === 'true';
const PAGASA_CAP_FEED_URL =
  process.env.PAGASA_CAP_FEED_URL?.trim() ||
  'https://publicalert.pagasa.dost.gov.ph/feeds/';
const PAGASA_CAP_POLL_INTERVAL_MS = Number(
  process.env.PAGASA_CAP_POLL_INTERVAL_MS || 15 * 60 * 1000
);

let firebaseAdminReady = false;
if (FIREBASE_PROJECT_ID || GOOGLE_APPLICATION_CREDENTIALS) {
  try {
    if (getApps().length === 0) {
      initializeApp({
        credential: applicationDefault(),
        projectId: FIREBASE_PROJECT_ID || undefined,
      });
    }
    firebaseAdminReady = true;
  } catch (err) {
    console.warn(
      '[e-Likas Backend] Firebase Admin initialization failed; authenticated endpoints will fail closed (401):',
      err instanceof Error ? err.message : err
    );
  }
} else {
  console.warn(
    '[e-Likas Backend] Neither FIREBASE_PROJECT_ID nor GOOGLE_APPLICATION_CREDENTIALS is configured. Authenticated routes will reject all tokens until configured.'
  );
}

/**
 * Verifies Firebase ID Tokens using official Firebase Admin SDK (`verifyIdToken(token, true)`).
 * Fails closed (`null`) if credentials are unconfigured or token is invalid/revoked.
 */
async function verifyFirebaseIdToken(token: string): Promise<AuthUser | null> {
  if (!firebaseAdminReady) {
    return null;
  }
  try {
    const decoded = await getAuth().verifyIdToken(token, true);
    if (!decoded.uid) return null;
    return {
      uid: decoded.uid,
      email: decoded.email ?? null,
      emailVerified: Boolean(decoded.email_verified),
    };
  } catch {
    return null;
  }
}

if (!DATABASE_URL) {
  console.error(
    '[e-Likas Backend] DATABASE_URL is required. Copy backend/.env.example to backend/.env and run backend/db/migrations/001_initial_civilian_schema.sql.'
  );
  process.exit(1);
}

const store = new PostgresCivilianStore(DATABASE_URL);

const pushDispatcher = createExpoPushDispatcher({
  endpoint: EXPO_PUSH_ENDPOINT,
  accessToken: EXPO_ACCESS_TOKEN,
  onDeviceNotRegistered: async (token) => {
    await store.deletePushTokenByValue(token);
  },
});

const pagasaFeedService = new PagasaCapFeedService({
  enabled: ENABLE_LIVE_PAGASA_CAP_POLL,
  feedUrl: PAGASA_CAP_FEED_URL,
  onIngestedBatch: async (batch) => {
    const { insertedAlertIds } = await store.upsertOfficialDisasters({
      alerts: batch.alerts,
      hazards: batch.hazards,
    });
    const insertedSet = new Set(insertedAlertIds);
    for (const candidate of batch.pushCandidates) {
      if (insertedSet.has(candidate.sourceAlertId)) {
        await dispatchSafetyAlertPush({
          store,
          dispatchPushNotification: pushDispatcher,
          alert: candidate,
        });
      }
    }
  },
});

if (ENABLE_LIVE_PAGASA_CAP_POLL) {
  pagasaFeedService.startPolling(PAGASA_CAP_POLL_INTERVAL_MS);
}

const app = createCivilianApp({
  store,
  verifyBearerToken: verifyFirebaseIdToken,
  dispatchPushNotification: pushDispatcher,
  getPagasaFeedStatus: () => pagasaFeedService.getStatus().status,
  geminiApiKey: process.env.GEMINI_API_KEY,
  geminiModel: process.env.GEMINI_MODEL,
  corsOrigin: process.env.CORS_ORIGIN,
});

const server = app.listen(PORT, () => {
  console.log(`[e-Likas Civilian Backend] Listening on port ${PORT}`);
});

const shutdown = async () => {
  pagasaFeedService.stopPolling();
  server.close();
  await store.close();
  process.exit(0);
};

process.on('SIGINT', () => void shutdown());
process.on('SIGTERM', () => void shutdown());
