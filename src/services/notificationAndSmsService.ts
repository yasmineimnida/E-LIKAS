import { Linking, Platform } from 'react-native';
import * as Haptics from 'expo-haptics';
import * as Notifications from 'expo-notifications';
import * as SMS from 'expo-sms';
import type { GeoPoint, ShareAttemptOutcome } from '../types/models';

export async function triggerSafetyHaptic(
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
    // Ignore on unsupported hardware
  }
}

export async function requestNotificationPermissionStatus(): Promise<
  'granted' | 'denied' | 'unavailable'
> {
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      try {
        const res = await window.Notification.requestPermission();
        return res === 'granted' ? 'granted' : 'denied';
      } catch {
        return 'unavailable';
      }
    }
    return 'unavailable';
  }
  try {
    const { status: existing } = await Notifications.getPermissionsAsync();
    if (existing === 'granted') return 'granted';
    const { status } = await Notifications.requestPermissionsAsync();
    return status === 'granted' ? 'granted' : 'denied';
  } catch {
    return 'unavailable';
  }
}

export async function scheduleLocalSafetyNotification(params: {
  title: string;
  body: string;
}): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    await Notifications.scheduleNotificationAsync({
      content: { title: params.title, body: params.body },
      trigger: null,
    });
    return true;
  } catch {
    return false;
  }
}

export async function callEmergencyHotline(phoneNumber: string): Promise<boolean> {
  const sanitized = phoneNumber.replace(/[^0-9+]/g, '');
  if (!sanitized) return false;
  const url = `tel:${sanitized}`;
  try {
    const canOpen = await Linking.canOpenURL(url);
    if (canOpen) {
      await Linking.openURL(url);
      return true;
    }
  } catch {
    // Desktop browsers often cannot open tel: URLs
  }
  return false;
}

export function buildConsentShareSmsText(params: {
  senderName: string;
  statusLabel: string;
  location: GeoPoint | null;
  destinationName?: string | null;
  note?: string;
}): string {
  const { senderName, statusLabel, location, destinationName, note } = params;
  const parts: string[] = [`[e-Likas Safety Update] ${senderName}: ${statusLabel}.`];
  if (destinationName) {
    parts.push(`Destination: ${destinationName}.`);
  }
  if (location) {
    const latStr = location.lat.toFixed(5);
    const lngStr = location.lng.toFixed(5);
    parts.push(
      `Coordinates: ${latStr}, ${lngStr} https://www.openstreetmap.org/?mlat=${latStr}&mlon=${lngStr}#map=16/${latStr}/${lngStr}`
    );
  }
  if (note?.trim()) {
    parts.push(`Note: ${note.trim()}`);
  }
  return parts.join(' ');
}

/**
 * Opens the native SMS composer when supported and honestly distinguishes
 * composer opened vs. cancelled vs. unavailable — never claims carrier delivery.
 */
export async function composeSmsToContacts(
  phoneNumbers: string[],
  body: string
): Promise<{ outcome: ShareAttemptOutcome; summary: string }> {
  const cleanPhones = phoneNumbers.map((p) => p.trim()).filter(Boolean);
  if (cleanPhones.length === 0) {
    return {
      outcome: 'failed',
      summary: 'No valid phone numbers selected for SMS composition.',
    };
  }
  if (Platform.OS === 'web') {
    return {
      outcome: 'unavailable_on_platform',
      summary:
        'SMS composition requires an Android/iOS mobile device with SMS capability. Copy the message text manually if needed.',
    };
  }
  try {
    const available = await SMS.isAvailableAsync();
    if (!available) {
      return {
        outcome: 'unavailable_on_platform',
        summary: 'Native SMS composer is not available on this device.',
      };
    }
    const { result } = await SMS.sendSMSAsync(cleanPhones, body);
    if (result === 'cancelled') {
      return {
        outcome: 'cancelled',
        summary: 'SMS composition was cancelled by user before sending.',
      };
    }
    return {
      outcome: 'composer_opened',
      summary:
        'Handed off to device SMS app (carrier delivery cannot be verified by e-Likas).',
    };
  } catch {
    return {
      outcome: 'failed',
      summary: 'Unable to open device SMS composer.',
    };
  }
}
