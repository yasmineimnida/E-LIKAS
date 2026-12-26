import React from 'react';
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, fontSize, RADIUS, SEVERITY_META, SPACING } from '../theme/tokens';
import { ActiveToastBanner } from '../context/ELikasContext';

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
      {
        backgroundColor: bg,
        borderColor: borderColor ?? color + '33',
      },
    ]}
  >
    <Text
      style={[
        styles.badgeText,
        { color, fontSize: large ? 13 : 11 },
      ]}
    >
      {label}
    </Text>
  </View>
);

export const SectionCard: React.FC<{
  children: React.ReactNode;
  style?: ViewStyle;
  accessibilityMode?: boolean;
}> = ({ children, style, accessibilityMode = false }) => (
  <View
    style={[
      styles.card,
      accessibilityMode && styles.cardAccessible,
      style,
    ]}
  >
    {children}
  </View>
);

export const ToastNotificationBar: React.FC<{
  toast: ActiveToastBanner | null;
  onDismiss: () => void;
  accessibilityMode?: boolean;
}> = ({ toast, onDismiss, accessibilityMode = false }) => {
  if (!toast) return null;
  const meta = SEVERITY_META[toast.severity];
  return (
    <View
      style={[
        styles.toast,
        {
          backgroundColor: meta.bg,
          borderColor: meta.color,
        },
      ]}
    >
      <Ionicons
        name={
          toast.severity === 'critical'
            ? 'alert-circle'
            : toast.severity === 'warning'
            ? 'warning'
            : 'checkmark-circle'
        }
        size={22}
        color={meta.color}
      />
      <View style={{ flex: 1 }}>
        <Text
          style={[
            styles.toastTitle,
            { color: meta.color, fontSize: fontSize(13, accessibilityMode) },
          ]}
        >
          {toast.title}
        </Text>
        <Text
          style={[
            styles.toastMsg,
            { fontSize: fontSize(12, accessibilityMode) },
          ]}
        >
          {toast.message}
        </Text>
      </View>
      <TouchableOpacity
        onPress={onDismiss}
        accessibilityLabel="Dismiss notification"
        style={styles.toastClose}
      >
        <Ionicons name="close" size={18} color={COLORS.textSecondary} />
      </TouchableOpacity>
    </View>
  );
};

export const OfflineBanner: React.FC<{
  isOfflineMode: boolean;
  syncQueueCount: number;
  cachedAt: string | null;
  onToggleOffline: () => void;
}> = ({ isOfflineMode, syncQueueCount, cachedAt, onToggleOffline }) => {
  if (!isOfflineMode) return null;
  const cachedLabel = cachedAt
    ? new Date(cachedAt).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      })
    : 'Cached';
  return (
    <View style={styles.offlineBar}>
      <Ionicons name="cloud-offline" size={18} color={COLORS.offlineAccent} />
      <View style={{ flex: 1 }}>
        <Text style={styles.offlineTitle}>
          OFFLINE / LOW-CONNECTIVITY MODE ACTIVE
        </Text>
        <Text style={styles.offlineSub}>
          On-device AI routing, Camarines Norte cached map ({cachedLabel}) & local
          hotlines active
          {syncQueueCount > 0 ? ` • ${syncQueueCount} event(s) queued for sync` : ''}
        </Text>
      </View>
      <TouchableOpacity style={styles.reconnectBtn} onPress={onToggleOffline}>
        <Text style={styles.reconnectText}>Go Online</Text>
      </TouchableOpacity>
    </View>
  );
};

export const SdgAlignmentStrip: React.FC = () => (
  <View style={styles.sdgRow}>
    <View style={[styles.sdgChip, { borderColor: '#F59E0B' }]}>
      <Text style={styles.sdgCode}>SDG 11</Text>
      <Text style={styles.sdgLabel}>Sustainable Communities (11.5)</Text>
    </View>
    <View style={[styles.sdgChip, { borderColor: '#10B981' }]}>
      <Text style={styles.sdgCode}>SDG 13</Text>
      <Text style={styles.sdgLabel}>Climate Action</Text>
    </View>
    <View style={[styles.sdgChip, { borderColor: '#0EA5E9' }]}>
      <Text style={styles.sdgCode}>SDG 9</Text>
      <Text style={styles.sdgLabel}>Resilient Innovation</Text>
    </View>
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
  badgeText: {
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    shadowColor: '#0F172A',
    shadowOpacity: 0.04,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  cardAccessible: {
    borderWidth: 2,
    borderColor: COLORS.navy800,
    padding: SPACING.xl,
  },
  toast: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderWidth: 1.5,
    borderRadius: RADIUS.md,
    marginHorizontal: 12,
    marginTop: 8,
  },
  toastTitle: {
    fontWeight: '800',
    marginBottom: 2,
  },
  toastMsg: {
    color: COLORS.textPrimary,
    lineHeight: 17,
  },
  toastClose: {
    padding: 4,
  },
  offlineBar: {
    backgroundColor: COLORS.offlineBg,
    paddingHorizontal: 14,
    paddingVertical: 9,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderBottomWidth: 2,
    borderBottomColor: COLORS.offlineAccent,
  },
  offlineTitle: {
    color: COLORS.offlineAccent,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  offlineSub: {
    color: '#E4E4E7',
    fontSize: 11,
    marginTop: 1,
  },
  reconnectBtn: {
    backgroundColor: COLORS.offlineAccent,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.sm,
  },
  reconnectText: {
    color: '#18181B',
    fontSize: 11,
    fontWeight: '800',
  },
  sdgRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  sdgChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  sdgCode: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
  sdgLabel: {
    color: '#CBD5E1',
    fontSize: 11,
    fontWeight: '500',
  },
});
