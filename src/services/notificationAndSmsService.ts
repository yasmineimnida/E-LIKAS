import { Linking, Platform } from 'react-native';
import * as Haptics from 'expo-haptics';
import * as SMS from 'expo-sms';
import { EmergencyContact, GeoPoint, SmsDispatchLog } from '../types/models';

export async function triggerEmergencyHaptic(
  severity: 'info' | 'warning' | 'critical'
): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    if (severity === 'critical') {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } else if (severity === 'warning') {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    } else {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
  } catch {
    // Ignore on unsupported devices
  }
}

export async function callEmergencyNumber(phoneNumber: string): Promise<boolean> {
  const sanitized = phoneNumber.replace(/[^0-9+]/g, '');
  const url = `tel:${sanitized}`;
  try {
    const canOpen = await Linking.canOpenURL(url);
    if (canOpen) {
      await Linking.openURL(url);
      return true;
    }
  } catch {
    // Fallback on desktop browser
  }
  return false;
}

export function buildLocationSmsBody(params: {
  civilianName: string;
  statusLabel: string;
  location: GeoPoint;
  targetCenterName?: string | null;
  etaMinutes?: number | null;
}): string {
  const { civilianName, statusLabel, location, targetCenterName, etaMinutes } = params;
  const latStr = location.lat.toFixed(5);
  const lngStr = location.lng.toFixed(5);
  const mapUrl = `https://www.openstreetmap.org/?mlat=${latStr}&mlon=${lngStr}#map=16/${latStr}/${lngStr}`;
  const destPart = targetCenterName
    ? ` En route to ${targetCenterName}${etaMinutes ? ` (ETA ~${etaMinutes} min)` : ''}.`
    : '';
  return `[e-Likas Camarines Norte] ${civilianName} — Status: ${statusLabel}.${destPart} GPS: ${latStr}, ${lngStr} ${mapUrl}`;
}

export async function sendNativeSmsIfAvailable(
  phoneNumbers: string[],
  body: string
): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    const isAvailable = await SMS.isAvailableAsync();
    if (!isAvailable) return false;
    await SMS.sendSMSAsync(phoneNumbers, body);
    return true;
  } catch {
    return false;
  }
}

export function createFamilyShareLogs(params: {
  contacts: EmergencyContact[];
  civilianName: string;
  statusLabel: string;
  location: GeoPoint;
  targetCenterName?: string | null;
  etaMinutes?: number | null;
  isOffline: boolean;
}): SmsDispatchLog[] {
  const now = new Date().toISOString();
  const message = buildLocationSmsBody({
    civilianName: params.civilianName,
    statusLabel: params.statusLabel,
    location: params.location,
    targetCenterName: params.targetCenterName,
    etaMinutes: params.etaMinutes,
  });

  return params.contacts.map((ct) => ({
    id: `log_${Date.now()}_${ct.id}_${Math.random().toString(36).slice(2, 6)}`,
    contactId: ct.id,
    contactName: ct.name,
    phone: ct.phone,
    channel: ct.isAppUser ? 'in_app_live' : 'sms',
    message,
    timestamp: now,
    deliveredOfflineQueued: params.isOffline && ct.isAppUser,
  }));
}
