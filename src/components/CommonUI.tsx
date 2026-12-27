import React from 'react';
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  COLORS,
  OFFICIAL_SAFETY_DISCLAIMER,
  RADIUS,
  scaledFont,
  SEVERITY_META,
  SPACING,
} from '../theme/tokens';
import type {
  AccessibilityPreferences,
  AlertSeverity,
  DataSourceMode,
} from '../types/models';

export interface ActiveToastBanner {
  id: string;
  title: string;
  message: string;
  severity: AlertSeverity;
}

export const Badge: React.FC<{
  label: string;
  color: string;
  bg: string;
  borderColor?: string;
  large?: boolean;
}> = ({ label, color, bg, borderColor, large }) => (
  <View
    style={[
      styles.badge,
      { backgroundColor: bg, borderColor: borderColor ?? color + '33' },
    ]}
  >
    <Text style={[styles.badgeText, { color, fontSize: large ? 13 : 11 }]}>
      {label}
    </Text>
  </View>
);

export const SectionCard: React.FC<{
  children: React.ReactNode;
  style?: ViewStyle;
  accessibilityPrefs?: AccessibilityPreferences;
}> = ({ children, style, accessibilityPrefs }) => (
  <View
    style={[
      styles.card,
      accessibilityPrefs?.highContrast && styles.cardHighContrast,
      style,
    ]}
  >
    {children}
  </View>
);

export const ToastNotificationBar: React.FC<{
  toast: ActiveToastBanner | null;
  onDismiss: () => void;
  accessibilityPrefs?: AccessibilityPreferences;
}> = ({ toast, onDismiss, accessibilityPrefs }) => {
  if (!toast) return null;
  const meta = SEVERITY_META[toast.severity];
  return (
    <View
      style={[
        styles.toast,
        { backgroundColor: meta.bg, borderColor: meta.color },
      ]}
    >
      <Ionicons
        name={
          toast.severity === 'critical'
            ? 'alert-circle'
            : toast.severity === 'warning'
            ? 'warning'
            : 'information-circle'
        }
        size={18}
        color={meta.color}
      />
      <Text
        numberOfLines={2}
        style={[
          styles.toastInline,
          { fontSize: scaledFont(12, accessibilityPrefs) },
        ]}
      >
        <Text style={[styles.toastTitle, { color: meta.color }]}>
          {toast.title}:{' '}
        </Text>
        {toast.message}
      </Text>
      <TouchableOpacity
        onPress={onDismiss}
        accessibilityLabel="Dismiss notification"
        style={styles.toastClose}
      >
        <Ionicons name="close" size={16} color={COLORS.textSecondary} />
      </TouchableOpacity>
    </View>
  );
};

export const DataModeStatusStrip: React.FC<{
  dataSourceMode: DataSourceMode;
  deviceOnline: boolean;
  manualOfflineMode: boolean;
  lastFetchedAt: string | null;
  pendingWritesCount: number;
  onPressOffline: () => void;
  onPressSettings: () => void;
}> = ({
  dataSourceMode,
  deviceOnline,
  manualOfflineMode,
  lastFetchedAt,
  pendingWritesCount,
  onPressOffline,
  onPressSettings,
}) => {
  const effectivelyOffline = !deviceOnline || manualOfflineMode;
  const timeTag = lastFetchedAt
    ? new Date(lastFetchedAt).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      })
    : 'No live fetch';

  return (
    <View>
      {dataSourceMode === 'demo' && (
        <TouchableOpacity
          style={styles.demoStrip}
          onPress={onPressSettings}
          activeOpacity={0.85}
        >
          <Ionicons name="flask" size={14} color={COLORS.demoAccent} />
          <Text style={styles.demoStripText} numberOfLines={1}>
            DEMO MODE · Sample data only (not live) · Switch
          </Text>
        </TouchableOpacity>
      )}
      {effectivelyOffline && (
        <TouchableOpacity
          style={styles.offlineStrip}
          onPress={onPressOffline}
          activeOpacity={0.85}
        >
          <Ionicons name="cloud-offline" size={14} color={COLORS.offlineAccent} />
          <Text style={styles.offlineTitle} numberOfLines={1}>
            {!deviceOnline ? 'OFFLINE' : 'OFFLINE MODE'} · Cached ({timeTag})
            {pendingWritesCount > 0 ? ` · ${pendingWritesCount} queued` : ''}
          </Text>
          <Ionicons name="chevron-forward" size={14} color={COLORS.offlineAccent} />
        </TouchableOpacity>
      )}
    </View>
  );
};

export const SafetyDisclaimerCard: React.FC<{
  accessibilityPrefs?: AccessibilityPreferences;
}> = ({ accessibilityPrefs }) => (
  <View style={styles.disclaimerBox}>
    <Ionicons name="information-circle-outline" size={18} color={COLORS.navy800} />
    <Text
      style={[
        styles.disclaimerText,
        { fontSize: scaledFont(11, accessibilityPrefs) },
      ]}
    >
      {OFFICIAL_SAFETY_DISCLAIMER}
    </Text>
  </View>
);

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  badgeText: { fontWeight: '700', letterSpacing: 0.2 },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    shadowColor: '#0F172A',
    shadowOpacity: 0.04,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  cardHighContrast: {
    borderWidth: 2.5,
    borderColor: COLORS.navy900,
    padding: SPACING.xl,
  },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1.5,
    borderRadius: RADIUS.md,
    marginHorizontal: 12,
    marginTop: 6,
  },
  toastInline: { flex: 1, color: COLORS.textPrimary, lineHeight: 16 },
  toastTitle: { fontWeight: '800' },
  toastClose: { padding: 4 },
  demoStrip: {
    backgroundColor: COLORS.demoBg,
    paddingHorizontal: 12,
    paddingVertical: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  demoStripText: { color: '#EDE9FE', fontSize: 11, fontWeight: '700', flex: 1 },
  offlineStrip: {
    backgroundColor: COLORS.offlineBg,
    paddingHorizontal: 12,
    paddingVertical: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    borderBottomWidth: 1.5,
    borderBottomColor: COLORS.offlineAccent,
  },
  offlineTitle: { color: COLORS.offlineAccent, fontSize: 11, fontWeight: '800', flex: 1 },
  disclaimerBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: COLORS.navy100,
    borderRadius: RADIUS.md,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  disclaimerText: {
    flex: 1,
    color: COLORS.navy900,
    lineHeight: 16,
    fontWeight: '600',
  },
});
