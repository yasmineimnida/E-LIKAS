import type { StoredNotificationPrefs } from './store.js';

/**
 * Validates that a token is an Expo Push Token rather than an incompatible raw APNs/FCM token.
 * See: https://docs.expo.dev/push-notifications/push-notifications-setup/
 */
export const EXPO_PUSH_TOKEN_REGEX = /^Expo(nent)?PushToken\[[^\s\]]+\]$/;

export function isValidExpoPushToken(token: string): boolean {
  return typeof token === 'string' && EXPO_PUSH_TOKEN_REGEX.test(token.trim());
}

export interface PushDispatchEvent {
  recipientUids: string[];
  tokens: string[];
  title: string;
  body: string;
  data?: Record<string, unknown>;
}

/**
 * Explicitly tracks Expo Push API ticket submission separately from actual device delivery.
 * Per Expo docs, an "ok" ticket confirms Expo received the request — NOT that APNs/FCM delivered it.
 */
export interface PushDispatchSummary {
  submittedTicketCount: number;
  failedTicketCount: number;
  ticketIds: string[];
  prunedInvalidTokens: string[];
  deliveryConfirmed: false;
}

export type PushDispatcher = (event: PushDispatchEvent) => Promise<PushDispatchSummary>;

interface ExpoTicketResponseItem {
  status: 'ok' | 'error';
  id?: string;
  message?: string;
  details?: {
    error?: string;
  };
}

export interface ExpoPushDispatcherOptions {
  /** Defaults to https://exp.host/--/api/v2/push/send when configured; leave empty to disable external calls. */
  endpoint?: string;
  accessToken?: string;
  fetchImpl?: typeof fetch;
  onDeviceNotRegistered?: (token: string) => Promise<void>;
}

const EXPO_MAX_BATCH_SIZE = 100;

export function createExpoPushDispatcher(
  options: ExpoPushDispatcherOptions
): PushDispatcher {
  const endpoint = options.endpoint?.trim() || '';
  const fetchImpl = options.fetchImpl ?? fetch;

  return async (event: PushDispatchEvent): Promise<PushDispatchSummary> => {
    const summary: PushDispatchSummary = {
      submittedTicketCount: 0,
      failedTicketCount: 0,
      ticketIds: [],
      prunedInvalidTokens: [],
      deliveryConfirmed: false,
    };

    const uniqueTokens = Array.from(new Set(event.tokens.map((t) => t.trim())));
    const validExpoTokens: string[] = [];

    for (const token of uniqueTokens) {
      if (isValidExpoPushToken(token)) {
        validExpoTokens.push(token);
      } else {
        summary.failedTicketCount += 1;
      }
    }

    if (!endpoint || validExpoTokens.length === 0) {
      return summary;
    }

    for (let i = 0; i < validExpoTokens.length; i += EXPO_MAX_BATCH_SIZE) {
      const batch = validExpoTokens.slice(i, i + EXPO_MAX_BATCH_SIZE);
      const messages = batch.map((to) => ({
        to,
        sound: 'default',
        priority: 'high',
        title: event.title,
        body: event.body,
        data: event.data ?? {},
      }));

      const headers: Record<string, string> = {
        Accept: 'application/json',
        'Accept-Encoding': 'gzip, deflate',
        'Content-Type': 'application/json',
      };
      if (options.accessToken?.trim()) {
        headers.Authorization = `Bearer ${options.accessToken.trim()}`;
      }

      try {
        const resp = await fetchImpl(endpoint, {
          method: 'POST',
          headers,
          body: JSON.stringify(messages),
        });
        if (!resp.ok) {
          summary.failedTicketCount += batch.length;
          continue;
        }
        const json = (await resp.json()) as { data?: ExpoTicketResponseItem[] };
        const tickets = Array.isArray(json.data) ? json.data : [];

        for (let idx = 0; idx < batch.length; idx += 1) {
          const ticket = tickets[idx];
          const token = batch[idx];
          if (!ticket) {
            summary.failedTicketCount += 1;
            continue;
          }
          if (ticket.status === 'ok' && typeof ticket.id === 'string' && ticket.id.length > 0) {
            summary.submittedTicketCount += 1;
            summary.ticketIds.push(ticket.id);
          } else {
            summary.failedTicketCount += 1;
            if (ticket.details?.error === 'DeviceNotRegistered') {
              summary.prunedInvalidTokens.push(token);
              if (options.onDeviceNotRegistered) {
                await options.onDeviceNotRegistered(token);
              }
            }
          }
        }
      } catch {
        summary.failedTicketCount += batch.length;
      }
    }

    return summary;
  };
}

export interface AlertSubscriberRecord {
  uid: string;
  municipality: string;
  barangay: string;
  prefs: StoredNotificationPrefs;
  tokens: string[];
}

export interface SafetyAlertPushCandidate {
  id: string;
  sourceAlertId: string;
  title: string;
  message: string;
  category: string;
  severity: 'critical' | 'high' | 'moderate' | 'advisory';
  disasterType: string;
  municipality: string;
  affectedBarangays: string[];
  center?: { lat: number; lng: number } | null;
  radiusKm?: number | null;
  recommendedAction: string;
}

const MUNICIPALITY_CENTROIDS: Record<string, { lat: number; lng: number }> = {
  daet: { lat: 14.1122, lng: 122.9553 },
  mercedes: { lat: 14.1095, lng: 123.0110 },
  talisay: { lat: 14.1325, lng: 122.9225 },
  vinzons: { lat: 14.1753, lng: 122.9069 },
  basud: { lat: 14.0644, lng: 122.9633 },
  labo: { lat: 14.1550, lng: 122.8300 },
  'san vicente': { lat: 14.1058, lng: 122.8742 },
  'san lorenzo ruiz': { lat: 14.0686, lng: 122.9033 },
  paracale: { lat: 14.2797, lng: 122.7850 },
  'jose panganiban': { lat: 14.2908, lng: 122.6908 },
  capalonga: { lat: 14.3314, lng: 122.4931 },
  'santa elena': { lat: 14.1972, lng: 122.3931 },
};

function haversineKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(s), Math.sqrt(1 - s));
}

function isCategoryAllowedByPrefs(
  alert: SafetyAlertPushCandidate,
  prefs: StoredNotificationPrefs
): boolean {
  // Critical alerts & official evacuation orders can never be muted (locked ON).
  if (
    alert.severity === 'critical' ||
    alert.category === 'official_evacuation_order'
  ) {
    return true;
  }

  switch (alert.category) {
    case 'typhoon_alert':
      return prefs.typhoonAlerts;
    case 'flood_warning':
      return prefs.floodWarnings;
    case 'earthquake_alert':
      return prefs.earthquakeAlerts;
    case 'volcanic_advisory':
      return prefs.volcanicAdvisories;
    case 'extreme_heat_warning':
      return prefs.extremeHeatWarnings;
    case 'evacuation_advisory':
      return prefs.evacuationAdvisories;
    case 'route_safety_warning':
      return prefs.routeSafetyWarnings;
    case 'all_clear_announcement':
      return prefs.allClearAnnouncements;
    default:
      return true;
  }
}

function isLocationRelevant(
  alert: SafetyAlertPushCandidate,
  subscriber: AlertSubscriberRecord
): boolean {
  const alertMuni = alert.municipality.trim().toLowerCase();
  const userMuni = subscriber.municipality.trim().toLowerCase();
  const userBrgy = subscriber.barangay.trim().toLowerCase();

  // Province-wide / regional Camarines Norte advisories apply to all subscribers in Camarines Norte
  if (
    alertMuni === '' ||
    alertMuni === 'camarines norte' ||
    alertMuni === 'bicol region' ||
    alertMuni === 'all'
  ) {
    return true;
  }

  if (userMuni && alertMuni === userMuni) {
    return true;
  }

  if (
    userBrgy &&
    alert.affectedBarangays.some((b) => b.trim().toLowerCase() === userBrgy)
  ) {
    return true;
  }

  if (alert.center && userMuni && MUNICIPALITY_CENTROIDS[userMuni]) {
    const dist = haversineKm(alert.center, MUNICIPALITY_CENTROIDS[userMuni]);
    const effectiveRadius = subscriber.prefs.monitoringRadiusKm + (alert.radiusKm ?? 0);
    return dist <= effectiveRadius;
  }

  return false;
}

/**
 * Selects location-relevant, preference-respecting Expo push tokens for a safety alert.
 */
export function selectLocationRelevantAlertTargets(
  alert: SafetyAlertPushCandidate,
  subscribers: AlertSubscriberRecord[]
): { recipientUids: string[]; tokens: string[] } {
  const recipientUids: string[] = [];
  const tokenSet = new Set<string>();

  for (const sub of subscribers) {
    if (sub.tokens.length === 0) continue;
    if (!isCategoryAllowedByPrefs(alert, sub.prefs)) continue;
    if (!isLocationRelevant(alert, sub)) continue;

    let addedForUser = false;
    for (const token of sub.tokens) {
      if (isValidExpoPushToken(token)) {
        tokenSet.add(token.trim());
        addedForUser = true;
      }
    }
    if (addedForUser) {
      recipientUids.push(sub.uid);
    }
  }

  return {
    recipientUids,
    tokens: Array.from(tokenSet),
  };
}
