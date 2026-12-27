import type {
  AiHazardInterpretation,
  CalculatedRoute,
  CivilianProfile,
  DisasterType,
  EmergencyContact,
  GeoPoint,
  HazardZone,
  IncomingContactInvitation,
  LocationShareSession,
  NotificationPreferences,
  OfflineWriteOperation,
  PersonalCheckIn,
  SharedLocationView,
} from '../types/models';
import { getCurrentIdToken } from './firebaseConfig';
import {
  isSafeTokenTransportUrl,
  validateBackendSnapshot,
  type BackendDisasterSnapshot,
} from './snapshotValidation';

export {
  isSafeTokenTransportUrl,
  validateBackendSnapshot,
  type BackendDisasterSnapshot,
};

export const API_BASE_URL = (process.env.EXPO_PUBLIC_API_BASE_URL || '').replace(
  /\/+$/,
  ''
);

export const isBackendApiConfigured = Boolean(API_BASE_URL);

export interface OwnerAccountStateResponse {
  profile: Partial<CivilianProfile> | null;
  contacts: EmergencyContact[];
  incomingInvitations: IncomingContactInvitation[];
  activeShareSession: LocationShareSession | null;
  sharedWithMe: SharedLocationView[];
  checkIns: PersonalCheckIn[];
  notificationPrefs: NotificationPreferences | null;
}

async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
  requireAuth = false
): Promise<T> {
  if (!API_BASE_URL) {
    throw new Error(
      'Authoritative backend API is not configured (set EXPO_PUBLIC_API_BASE_URL in .env).'
    );
  }
  const fullUrl = `${API_BASE_URL}${path}`;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };

  if (requireAuth) {
    if (!isSafeTokenTransportUrl(fullUrl)) {
      throw new Error(
        'Refusing to send account authentication token over an unencrypted non-localhost HTTP connection. Use HTTPS.'
      );
    }
    const token = await getCurrentIdToken();
    if (!token) {
      throw new Error('Authentication required for this operation.');
    }
    headers.Authorization = `Bearer ${token}`;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const res = await fetch(fullUrl, {
      ...options,
      headers,
      signal: controller.signal,
    });
    if (!res.ok) {
      const bodyText = await res.text().catch(() => '');
      throw new Error(`Backend HTTP ${res.status}: ${bodyText || res.statusText}`);
    }
    if (res.status === 204) return undefined as T;
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchBackendDisasterSnapshot(): Promise<BackendDisasterSnapshot> {
  const raw = await apiFetch<unknown>('/api/disasters/snapshot', { method: 'GET' });
  return validateBackendSnapshot(raw);
}

export async function fetchOwnerAccountBundle(): Promise<OwnerAccountStateResponse> {
  return apiFetch<OwnerAccountStateResponse>(
    '/api/me/account-state',
    { method: 'GET' },
    true
  );
}

export async function saveOwnerProfileApi(profile: CivilianProfile): Promise<void> {
  await apiFetch(
    '/api/me/profile',
    { method: 'PUT', body: JSON.stringify(profile) },
    true
  );
}

export async function upsertOwnerContactApi(
  contact: EmergencyContact
): Promise<EmergencyContact> {
  return apiFetch<EmergencyContact>(
    '/api/me/contacts',
    { method: 'POST', body: JSON.stringify(contact) },
    true
  );
}

export async function deleteOwnerContactApi(contactId: string): Promise<void> {
  await apiFetch(
    `/api/me/contacts/${encodeURIComponent(contactId)}`,
    { method: 'DELETE' },
    true
  );
}

export async function respondToIncomingInvitationApi(
  contactId: string,
  decision: 'accepted' | 'declined'
): Promise<IncomingContactInvitation> {
  return apiFetch<IncomingContactInvitation>(
    `/api/me/invitations/${encodeURIComponent(contactId)}/respond`,
    { method: 'POST', body: JSON.stringify({ decision }) },
    true
  );
}

export async function fetchSharedWithMeApi(): Promise<SharedLocationView[]> {
  const res = await apiFetch<{ shares: SharedLocationView[] }>(
    '/api/shared-with-me',
    { method: 'GET' },
    true
  );
  return res.shares;
}

export async function startLocationShareApi(params: {
  selectedRecipientIds: string[];
  durationHours: number;
  consentConfirmed: boolean;
  initialPoint: GeoPoint;
  destinationName: string | null;
}): Promise<LocationShareSession> {
  return apiFetch<LocationShareSession>(
    '/api/me/location-shares',
    { method: 'POST', body: JSON.stringify(params) },
    true
  );
}

export async function pushLiveLocationPointApi(
  shareId: string,
  point: GeoPoint,
  destinationName: string | null
): Promise<void> {
  await apiFetch(
    `/api/me/location-shares/${encodeURIComponent(shareId)}/location`,
    {
      method: 'PATCH',
      body: JSON.stringify({ point, destinationName }),
    },
    true
  );
}

export async function revokeLocationShareApi(shareId: string): Promise<void> {
  await apiFetch(
    `/api/me/location-shares/${encodeURIComponent(shareId)}/revoke`,
    { method: 'POST', body: JSON.stringify({ revokedAt: new Date().toISOString() }) },
    true
  );
}

export interface CreateCheckInApiResponse {
  checkIn: PersonalCheckIn;
  deduplicated: boolean;
  pushSubmission: {
    submittedTicketCount: number;
    failedTicketCount: number;
    deliveryConfirmed: false;
  };
}

export async function createCheckInApi(
  checkIn: PersonalCheckIn,
  idempotencyKey: string
): Promise<CreateCheckInApiResponse> {
  return apiFetch<CreateCheckInApiResponse>(
    '/api/me/check-ins',
    {
      method: 'POST',
      headers: { 'X-Idempotency-Key': idempotencyKey },
      body: JSON.stringify(checkIn),
    },
    true
  );
}

export async function updateCheckInApi(
  checkInId: string,
  updates: Partial<Pick<PersonalCheckIn, 'status' | 'note' | 'includeLocationConsent'>>
): Promise<PersonalCheckIn> {
  return apiFetch<PersonalCheckIn>(
    `/api/me/check-ins/${encodeURIComponent(checkInId)}`,
    { method: 'PATCH', body: JSON.stringify(updates) },
    true
  );
}

export async function saveNotificationPrefsApi(
  prefs: NotificationPreferences
): Promise<void> {
  await apiFetch(
    '/api/me/notification-preferences',
    { method: 'PUT', body: JSON.stringify(prefs) },
    true
  );
}

export async function registerPushTokenApi(params: {
  token: string;
  platform: string;
}): Promise<void> {
  await apiFetch(
    '/api/me/push-tokens',
    { method: 'POST', body: JSON.stringify(params) },
    true
  );
}

export async function unregisterPushTokenApi(token: string): Promise<void> {
  await apiFetch(
    '/api/me/push-tokens',
    { method: 'DELETE', body: JSON.stringify({ token }) },
    true
  );
}

export async function replayCivilianOperationToBackend(
  op: OfflineWriteOperation
): Promise<void> {
  switch (op.type) {
    case 'profile_update':
      await saveOwnerProfileApi(op.payload as unknown as CivilianProfile);
      return;
    case 'check_in_create':
      await createCheckInApi(
        op.payload as unknown as PersonalCheckIn,
        op.idempotencyKey
      );
      return;
    case 'check_in_update': {
      const id = String(op.payload.id || '');
      if (!id) throw new Error('Missing check-in ID for update replay.');
      await updateCheckInApi(id, {
        status: op.payload.status as PersonalCheckIn['status'] | undefined,
        note: op.payload.note as string | undefined,
        includeLocationConsent: op.payload.includeLocationConsent as
          | boolean
          | undefined,
      });
      return;
    }
    case 'contact_upsert':
      await upsertOwnerContactApi(op.payload as unknown as EmergencyContact);
      return;
    case 'contact_delete': {
      const id = String(op.payload.id || '');
      if (!id) throw new Error('Missing contact ID for delete replay.');
      await deleteOwnerContactApi(id);
      return;
    }
    case 'share_session_revoke': {
      const id = String(op.payload.id || '');
      if (!id) throw new Error('Missing share session ID for revocation replay.');
      await revokeLocationShareApi(id);
      return;
    }
    case 'notification_prefs_update':
      await saveNotificationPrefsApi(
        op.payload as unknown as NotificationPreferences
      );
      return;
    case 'push_token_register':
      await registerPushTokenApi({
        token: String(op.payload.token || ''),
        platform: String(op.payload.platform || 'unknown'),
      });
      return;
    default: {
      const exhaustiveCheck: never = op.type;
      throw new Error(`Unhandled offline operation type: ${String(exhaustiveCheck)}`);
    }
  }
}

export async function requestOptionalAiInterpretation(params: {
  disasterType: DisasterType;
  hazards: HazardZone[];
  route: CalculatedRoute | null;
  municipality: string;
  isOffline: boolean;
}): Promise<AiHazardInterpretation> {
  const { disasterType, hazards, route, municipality, isOffline } = params;

  if (!isOffline && isBackendApiConfigured) {
    try {
      return await apiFetch<AiHazardInterpretation>('/api/ai/interpret', {
        method: 'POST',
        body: JSON.stringify({
          disasterType,
          municipality,
          hazardCount: hazards.length,
          hazardSummaries: hazards.slice(0, 5).map((h) => ({
            name: h.name,
            type: h.type,
            severity: h.severity,
            source: h.provenance.sourceName,
            dataOrigin: h.provenance.dataOrigin,
          })),
          routeSummary: route
            ? {
                destination: route.targetCenter.name,
                distanceKm: route.totalDistanceKm,
                riskLevel: route.riskLevel,
                uncertainties: route.uncertaintyNotes,
              }
            : null,
        }),
      });
    } catch {
      // Honest deterministic fallback below
    }
  }

  const precautions: string[] = [];
  if (disasterType === 'flood' || disasterType === 'storm_surge') {
    precautions.push('Never walk or drive across moving floodwater or submerged bridges.');
    precautions.push('Move inland toward higher elevation and keep essential medicines dry.');
  } else if (disasterType === 'earthquake') {
    precautions.push('Drop, Cover, and Hold during shaking; stay clear of overhead lines and masonry.');
    precautions.push('Move to open assembly areas away from bridges and coastal embankments.');
  } else if (disasterType === 'typhoon') {
    precautions.push('Shelter in reinforced structures away from glass and flood-prone corridors.');
    precautions.push('Keep battery-powered light, drinking water, and official radio updates available.');
  } else if (disasterType === 'heat') {
    precautions.push('Hydrate regularly, rest in cool shade, and check on elderly family members.');
  } else {
    precautions.push('Follow official PAGASA, PHIVOLCS, NDRRMC, and local barangay announcements.');
  }
  if (route?.uncertaintyNotes.length) {
    precautions.push(route.uncertaintyNotes[0]);
  }

  return {
    mode: 'deterministic_fallback',
    providerLabel: isOffline
      ? 'Deterministic On-Device Safety Guidance (Offline)'
      : 'Deterministic Safety Guidance (Server AI Provider Not Configured)',
    summary:
      hazards.length > 0
        ? `${hazards.length} active non-expired hazard record(s) loaded${
            municipality ? ` for ${municipality}` : ''
          }. ${
            route
              ? `Deterministic graph router selected ${route.targetCenter.name} (${route.totalDistanceKm} km mapped road distance, risk level: ${route.riskLevel.toUpperCase()}).`
              : 'Provide a location within mapped Camarines Norte coverage to compute a route.'
          }`
        : `No active hazard records are currently loaded. Check official PAGASA and PHIVOLCS bulletins directly.`,
    precautions,
    disclaimer:
      'Automated guidance only — supplements, and does not replace, official PAGASA, PHIVOLCS, NDRRMC, or LGU advisories.',
    generatedAt: new Date().toISOString(),
  };
}
