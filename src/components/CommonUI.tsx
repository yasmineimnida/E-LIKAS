import React from 'react';
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  type ViewStyle,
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

/**
 * Compact teal navigation mark + clean e-Likas wordmark.
 */
export const BrandWordmark: React.FC<{
  size?: 'sm' | 'md' | 'lg';
}> = ({ size = 'md' }) => {
  const box = size === 'lg' ? 40 : size === 'sm' ? 28 : 32;
  const icon = size === 'lg' ? 22 : size === 'sm' ? 16 : 18;
  const fontSize = size === 'lg' ? 24 : size === 'sm' ? 17 : 19;

  return (
    <View style={styles.brandRow}>
      <View
        style={[
          styles.brandMark,
          { width: box, height: box, borderRadius: Math.round(box * 0.34) },
        ]}
      >
        <Ionicons name="navigate" size={icon} color="#FFFFFF" />
      </View>
      <Text style={[styles.brandText, { fontSize }]}>e-Likas</Text>
    </View>
  );
};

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
      { backgroundColor: bg, borderColor: borderColor ?? 'transparent' },
    ]}
  >
    <Text style={[styles.badgeText, { color, fontSize: large ? 13 : 12 }]}>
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
        { backgroundColor: COLORS.surface, borderColor: meta.border },
      ]}
    >
      <View style={[styles.toastDot, { backgroundColor: meta.bg }]}>
        <Ionicons
          name={
            toast.severity === 'critical'
              ? 'alert-circle-outline'
              : toast.severity === 'warning'
              ? 'warning-outline'
              : 'information-circle-outline'
          }
          size={17}
          color={meta.color}
        />
      </View>
      <Text
        numberOfLines={2}
        style={[
          styles.toastInline,
          { fontSize: scaledFont(13, accessibilityPrefs) },
        ]}
      >
        <Text style={[styles.toastTitle, { color: COLORS.textPrimary }]}>
          {toast.title}{' '}
        </Text>
        {toast.message}
      </Text>
      <TouchableOpacity
        onPress={onDismiss}
        accessibilityLabel="Dismiss notification"
        style={styles.toastClose}
      >
        <Ionicons name="close" size={18} color={COLORS.textMuted} />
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
  onExitDemo: () => void;
}> = ({
  dataSourceMode,
  deviceOnline,
  manualOfflineMode,
  lastFetchedAt,
  pendingWritesCount,
  onPressOffline,
  onExitDemo,
}) => {
  const effectivelyOffline = !deviceOnline || manualOfflineMode;
  const timeTag = lastFetchedAt
    ? new Date(lastFetchedAt).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      })
    : null;

  if (dataSourceMode !== 'demo' && !effectivelyOffline) {
    return null;
  }

  return (
    <View>
      {dataSourceMode === 'demo' && (
        <View style={styles.demoStrip}>
          <View style={styles.demoLabelRow}>
            <View style={styles.demoDot} />
            <Text style={styles.demoStripText} numberOfLines={1}>
              Demo · Sample data
            </Text>
          </View>
          <TouchableOpacity
            style={styles.demoExitBtn}
            onPress={onExitDemo}
            accessibilityLabel="Exit demo mode"
          >
            <Text style={styles.demoExitText}>Exit</Text>
          </TouchableOpacity>
        </View>
      )}
      {effectivelyOffline && (
        <TouchableOpacity
          style={styles.offlineStrip}
          onPress={onPressOffline}
          activeOpacity={0.85}
        >
          <Ionicons name="cloud-offline-outline" size={15} color={COLORS.offlineAccent} />
          <Text style={styles.offlineTitle} numberOfLines={1}>
            Offline{timeTag ? ` · Saved ${timeTag}` : ' · Local data only'}
            {pendingWritesCount > 0 ? ` · ${pendingWritesCount} pending` : ''}
          </Text>
          <Ionicons name="chevron-forward" size={14} color={COLORS.offlineAccent} />
        </TouchableOpacity>
      )}
    </View>
  );
};

/**
 * Quiet inline safety footnote — replaces heavy boxed disclaimers while preserving
 * clear official-source attribution.
 */
export const SafetyDisclaimerCard: React.FC<{
  accessibilityPrefs?: AccessibilityPreferences;
}> = ({ accessibilityPrefs }) => (
  <View style={styles.disclaimerInline}>
    <Text
      style={[
        styles.disclaimerText,
        { fontSize: scaledFont(12, accessibilityPrefs) },
      ]}
    >
      {OFFICIAL_SAFETY_DISCLAIMER}
    </Text>
  </View>
);

const styles = StyleSheet.create({
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  brandMark: {
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandText: {
    fontWeight: '800',
    color: COLORS.textPrimary,
    letterSpacing: -0.4,
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  badgeText: { fontWeight: '600' },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: SPACING.xl,
    borderWidth: 1,
    borderColor: COLORS.border,
    shadowColor: '#0F1B2D',
    shadowOpacity: 0.03,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 3 },
    elevation: 1,
  },
  cardHighContrast: {
    borderWidth: 2,
    borderColor: COLORS.textPrimary,
    padding: SPACING.xxl,
  },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
    borderRadius: RADIUS.md,
    marginHorizontal: 16,
    marginTop: 8,
    marginBottom: 2,
    shadowColor: '#0F1B2D',
    shadowOpacity: 0.06,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  toastDot: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toastInline: { flex: 1, color: COLORS.textSecondary, lineHeight: 18 },
  toastTitle: { fontWeight: '700' },
  toastClose: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  demoStrip: {
    backgroundColor: COLORS.demoBg,
    paddingLeft: 16,
    paddingRight: 8,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  demoLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 },
  demoDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: COLORS.demoAccent,
  },
  demoStripText: { color: COLORS.demoText, fontSize: 13, fontWeight: '600' },
  demoExitBtn: {
    minHeight: 44,
    minWidth: 56,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  demoExitText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
    backgroundColor: 'rgba(255,255,255,0.16)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
    overflow: 'hidden',
  },
  offlineStrip: {
    backgroundColor: COLORS.offlineBg,
    paddingHorizontal: 16,
    paddingVertical: 7,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  offlineTitle: { color: COLORS.offlineAccent, fontSize: 12, fontWeight: '600', flex: 1 },
  disclaimerInline: {
    paddingHorizontal: 4,
    paddingTop: 6,
    paddingBottom: 12,
  },
  disclaimerText: {
    color: COLORS.textMuted,
    lineHeight: 18,
    textAlign: 'center',
  },
});
