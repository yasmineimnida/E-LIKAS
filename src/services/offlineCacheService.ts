import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { sanitizePublicDisasterCacheForLive } from './snapshotValidation';
import type {
  CalculatedRoute,
  CivilianAlert,
  CivilianProfile,
  ContactNotificationLog,
  DataSourceMode,
  EmergencyContact,
  EvacuationCenter,
  HazardZone,
  LocationFix,
  LocationShareSession,
  NotificationPreferences,
  OfflineWriteOperation,
  OfflineWriteOperationType,
  PersonalCheckIn,
  RoadSegment,
} from '../types/models';

const LEGACY_V1_KEY = 'elikas_offline_bundle_v1';
const STORAGE_VERSION = 3;

export const WEB_SENSITIVE_STORAGE_NOTICE =
  'On web browsers, sensitive personal records (profile, contacts, exact GPS coordinates, active route, check-ins, and queued writes) are kept in memory only to avoid storing personal data in unencrypted browser storage. Native iOS/Android builds use OS Keychain/Keystore via Expo SecureStore.';

const ALLOWED_OFFLINE_OPS = new Set<OfflineWriteOperationType>([
  'profile_update',
  'check_in_create',
  'check_in_update',
  'contact_upsert',
  'contact_delete',
  'share_session_revoke',
  'notification_prefs_update',
  'push_token_register',
]);

/**
 * Non-sensitive public disaster cache (safe for offline AsyncStorage persistence
 * across restarts without signing in). Contains NO PII, NO exact user GPS, NO contacts.
 */
export interface PersistedPublicDisasterCache {
  version: number;
  scopeId: string;
  dataSourceMode: DataSourceMode;
  hasCompletedOnboarding: boolean;
  hazards: HazardZone[];
  centers: EvacuationCenter[];
  roads: RoadSegment[];
  alerts: CivilianAlert[];
  notifiedAlertIds: string[];
  lastLiveDataFetchedAt: string | null;
  cachedAt: string;
}

/**
 * Sensitive civilian personal state (stored ONLY in hardware-backed SecureStore on native,
 * or memory-only on web — NEVER downgraded to plaintext AsyncStorage!).
 */
export interface PersistedSensitiveUserState {
  version: number;
  scopeId: string;
  ownerUid: string;
  profile: CivilianProfile;
  contacts: EmergencyContact[];
  shareSession: LocationShareSession | null;
  checkIns: PersonalCheckIn[];
  contactLogs: ContactNotificationLog[];
  notificationPrefs: NotificationPreferences;
  lastLocation: LocationFix | null;
  lastRoute: CalculatedRoute | null;
  offlineWriteQueue: OfflineWriteOperation[];
  savedAt: string;
}

// Per-key Promise serialization mutex preventing concurrent overlapping writes
const writeChains = new Map<string, Promise<void>>();

export function serializeByKey<T>(key: string, task: () => Promise<T>): Promise<T> {
  const previous = writeChains.get(key) ?? Promise.resolve();
  const next = previous.then(task, task);
  const cleanup = next.then(
    () => {
      if (writeChains.get(key) === cleanup) {
        writeChains.delete(key);
      }
    },
    () => {
      if (writeChains.get(key) === cleanup) {
        writeChains.delete(key);
      }
    }
  );
  writeChains.set(key, cleanup);
  return next;
}

// In-memory store for Web sensitive data (never written to plaintext localStorage!)
const webMemorySensitiveStore = new Map<string, string>();

function sanitizeScope(scopeId: string): string {
  return scopeId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64) || 'guest';
}

export function getScopeId(uid: string | null | undefined, isGuest: boolean): string {
  if (isGuest || !uid || uid === 'guest') return 'guest';
  return `user_${sanitizeScope(uid)}`;
}

function publicKey(scopeId: string): string {
  return `elikas_v3_public_${sanitizeScope(scopeId)}`;
}

function sensitiveKey(scopeId: string): string {
  return `elikas_v3_secure_${sanitizeScope(scopeId)}`;
}

/**
 * Removes any legacy global v1 bundle (and v2 plaintext keys) without replaying
 * legacy sharing or rescue operations.
 */
export async function purgeLegacyUnscopedBundles(): Promise<void> {
  try {
    await AsyncStorage.removeItem(LEGACY_V1_KEY);
  } catch {
    // Best-effort cleanup
  }
}

/**
 * Writes sensitive payload strictly to Expo SecureStore on native, or memory-only on web.
 * NEVER silently downgrades to plaintext AsyncStorage on SecureStore failure!
 */
async function writeSensitiveStrict(key: string, value: string): Promise<{ storageMode: 'secure_store' | 'memory_only' }> {
  if (Platform.OS === 'web') {
    webMemorySensitiveStore.set(key, value);
    return { storageMode: 'memory_only' };
  }

  return serializeByKey(key, async () => {
    const chunkSize = 1600;
    const chunks: string[] = [];
    for (let i = 0; i < value.length; i += chunkSize) {
      chunks.push(value.slice(i, i + chunkSize));
    }
    const prevCountRaw = await SecureStore.getItemAsync(`${key}_n`);
    const prevCount = prevCountRaw ? Number(prevCountRaw) : 0;

    for (let i = 0; i < chunks.length; i++) {
      await SecureStore.setItemAsync(`${key}_c${i}`, chunks[i]);
    }
    await SecureStore.setItemAsync(`${key}_n`, String(chunks.length));

    // Clean up extra stale chunks if payload shrank
    if (Number.isInteger(prevCount) && prevCount > chunks.length) {
      for (let i = chunks.length; i < prevCount; i++) {
        await SecureStore.deleteItemAsync(`${key}_c${i}`).catch(() => {});
      }
    }
    return { storageMode: 'secure_store' as const };
  });
}

async function readSensitiveStrict(key: string): Promise<string | null> {
  if (Platform.OS === 'web') {
    return webMemorySensitiveStore.get(key) ?? null;
  }

  const countRaw = await SecureStore.getItemAsync(`${key}_n`);
  if (!countRaw) return null;
  const count = Number(countRaw);
  if (!Number.isInteger(count) || count <= 0) return null;

  const parts: string[] = [];
  for (let i = 0; i < count; i++) {
    const chunk = await SecureStore.getItemAsync(`${key}_c${i}`);
    if (chunk === null) return null;
    parts.push(chunk);
  }
  return parts.join('');
}

async function deleteSensitiveStrict(key: string): Promise<void> {
  if (Platform.OS === 'web') {
    webMemorySensitiveStore.delete(key);
    return;
  }

  await serializeByKey(key, async () => {
    const countRaw = await SecureStore.getItemAsync(`${key}_n`).catch(() => null);
    const count = countRaw ? Number(countRaw) : 0;
    if (Number.isInteger(count) && count > 0) {
      for (let i = 0; i < count; i++) {
        await SecureStore.deleteItemAsync(`${key}_c${i}`).catch(() => {});
      }
    }
    await SecureStore.deleteItemAsync(`${key}_n`).catch(() => {});
  });
}

export async function savePublicDisasterCache(
  cache: Omit<PersistedPublicDisasterCache, 'version'>
): Promise<void> {
  const key = publicKey(cache.scopeId);
  const payload: PersistedPublicDisasterCache = {
    ...cache,
    version: STORAGE_VERSION,
  };
  await serializeByKey(key, async () => {
    await AsyncStorage.setItem(key, JSON.stringify(payload));
  });
}

export async function loadPublicDisasterCache(
  scopeId: string
): Promise<PersistedPublicDisasterCache | null> {
  try {
    const raw = await AsyncStorage.getItem(publicKey(scopeId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PersistedPublicDisasterCache;
    if (parsed.version !== STORAGE_VERSION || parsed.scopeId !== scopeId) {
      return null;
    }
    const { sanitized } = sanitizePublicDisasterCacheForLive(parsed);
    return sanitized;
  } catch {
    return null;
  }
}

export async function saveSensitiveUserState(
  state: Omit<PersistedSensitiveUserState, 'version'>
): Promise<{ storageMode: 'secure_store' | 'memory_only' }> {
  const safeQueue = state.offlineWriteQueue.filter(
    (op) =>
      op &&
      op.ownerUid === state.ownerUid &&
      ALLOWED_OFFLINE_OPS.has(op.type)
  );
  const payload: PersistedSensitiveUserState = {
    ...state,
    offlineWriteQueue: safeQueue,
    version: STORAGE_VERSION,
  };
  return writeSensitiveStrict(sensitiveKey(state.scopeId), JSON.stringify(payload));
}

export async function loadSensitiveUserState(
  scopeId: string,
  expectedOwnerUid: string
): Promise<PersistedSensitiveUserState | null> {
  const raw = await readSensitiveStrict(sensitiveKey(scopeId));
  if (!raw) return null;
  const parsed = JSON.parse(raw) as PersistedSensitiveUserState;
  if (
    parsed.version !== STORAGE_VERSION ||
    parsed.scopeId !== scopeId ||
    parsed.ownerUid !== expectedOwnerUid
  ) {
    return null;
  }
  // Never keep an expired or revoked sharing session active across restart
  if (parsed.shareSession) {
    const expired = Date.parse(parsed.shareSession.expiresAt) <= Date.now();
    if (expired || parsed.shareSession.revokedAt) {
      parsed.shareSession = {
        ...parsed.shareSession,
        active: false,
      };
    }
  }
  parsed.offlineWriteQueue = (parsed.offlineWriteQueue || []).filter(
    (op) =>
      op &&
      op.ownerUid === expectedOwnerUid &&
      ALLOWED_OFFLINE_OPS.has(op.type)
  );
  return parsed;
}

/**
 * Pure deduplicating enqueue helper for civilian offline writes.
 * Coalesces repeated mutations by `idempotencyKey` and strictly filters
 * against the civilian operation whitelist.
 */
export function enqueueDeduplicatedOperation(
  currentQueue: OfflineWriteOperation[],
  incoming: Omit<
    OfflineWriteOperation,
    'id' | 'retryCount' | 'status' | 'createdAt' | 'updatedAt'
  >
): OfflineWriteOperation[] {
  if (!ALLOWED_OFFLINE_OPS.has(incoming.type)) {
    return currentQueue;
  }
  const now = new Date().toISOString();
  const existingIdx = currentQueue.findIndex(
    (item) =>
      item.idempotencyKey === incoming.idempotencyKey &&
      item.ownerUid === incoming.ownerUid
  );
  if (existingIdx >= 0) {
    const updated = [...currentQueue];
    updated[existingIdx] = {
      ...updated[existingIdx],
      payload: incoming.payload,
      payloadSummary: incoming.payloadSummary,
      status: 'pending',
      updatedAt: now,
    };
    return updated;
  }
  return [
    ...currentQueue,
    {
      ...incoming,
      id: `op_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      retryCount: 0,
      status: 'pending',
      createdAt: now,
      updatedAt: now,
    },
  ];
}

export async function clearScopedUserStorage(scopeId: string): Promise<void> {
  await AsyncStorage.removeItem(publicKey(scopeId)).catch(() => {});
  await deleteSensitiveStrict(sensitiveKey(scopeId)).catch(() => {});
}
