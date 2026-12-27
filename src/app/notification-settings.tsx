import React from 'react';
import {
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Badge, SectionCard } from '../components/CommonUI';
import { useELikas } from '../context/ELikasContext';
import { COLORS, RADIUS, scaledFont, SPACING } from '../theme/tokens';
import type { NotificationPreferences } from '../types/models';

const RADIUS_CHOICES = [5, 10, 25, 50];

/**
 * Screen 19: Notification Settings
 * Lets civilians configure non-critical alert categories and monitoring radius
 * while keeping critical safety notifications permanently enabled.
 */
export default function NotificationSettingsScreen() {
  const {
    profile,
    notificationPermission,
    pushTokenRegistered,
    notificationPrefs,
    updateNotificationPrefs,
    requestNotificationPermissions,
  } = useELikas();

  const prefs = profile.accessibilityPrefs;

  const toggle = (
    key: keyof Omit<
      NotificationPreferences,
      'criticalSafetyAlertsLocked' | 'monitoringRadiusKm'
    >,
    val: boolean
  ) => {
    updateNotificationPrefs({ [key]: val });
  };

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <SectionCard accessibilityPrefs={prefs} style={{ gap: 10 }}>
        <View style={styles.rowBetween}>
          <Text style={[styles.title, { fontSize: scaledFont(17, prefs) }]}>
            Notification Delivery &amp; Permissions
          </Text>
          <Badge
            label={notificationPermission.toUpperCase()}
            color={notificationPermission === 'granted' ? COLORS.safe : COLORS.warning}
            bg={notificationPermission === 'granted' ? COLORS.safeBg : COLORS.warningBg}
          />
        </View>
        <Text style={styles.subText}>
          Push token registration: {pushTokenRegistered ? 'Registered Expo push token with backend (automatically unregistered on sign-out)' : 'Local notifications only (sign in + backend + EXPO_PUBLIC_EAS_PROJECT_ID required for remote Expo push)'}
        </Text>
        <TouchableOpacity
          style={styles.primaryBtn}
          onPress={requestNotificationPermissions}
        >
          <Ionicons name="notifications" size={16} color="#FFFFFF" />
          <Text style={styles.btnText}>Enable / Verify Notification Permission</Text>
        </TouchableOpacity>
      </SectionCard>

      <SectionCard accessibilityPrefs={prefs} style={{ gap: 10 }}>
        <View style={styles.lockedRow}>
          <Ionicons name="lock-closed" size={20} color={COLORS.danger} />
          <View style={{ flex: 1 }}>
            <Text style={styles.lockedTitle}>
              Critical Safety Alerts &amp; Official Evacuation Orders
            </Text>
            <Text style={styles.subText}>
              Always enabled so life-critical alerts are never muted accidentally.
            </Text>
          </View>
          <Switch value disabled trackColor={{ false: COLORS.danger, true: COLORS.danger }} />
        </View>

        <Text style={styles.label}>Geographical Monitoring Radius</Text>
        <View style={styles.rowGap}>
          {RADIUS_CHOICES.map((km) => {
            const on = notificationPrefs.monitoringRadiusKm === km;
            return (
              <TouchableOpacity
                key={km}
                style={[styles.pill, on && styles.pillOn]}
                onPress={() => updateNotificationPrefs({ monitoringRadiusKm: km })}
              >
                <Text style={[styles.pillText, on && { color: '#FFFFFF' }]}>
                  {km} km
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {(
          [
            ['typhoonAlerts', 'Typhoon Bulletins'],
            ['floodWarnings', 'Flood Warnings'],
            ['earthquakeAlerts', 'Earthquake Alerts'],
            ['volcanicAdvisories', 'Volcanic Activity Advisories'],
            ['extremeHeatWarnings', 'Extreme Heat Warnings'],
            ['evacuationAdvisories', 'Evacuation Advisories'],
            ['routeSafetyWarnings', 'Route Safety Warnings'],
            ['allClearAnnouncements', 'All-Clear Announcements'],
          ] as [
            keyof Omit<
              NotificationPreferences,
              'criticalSafetyAlertsLocked' | 'monitoringRadiusKm'
            >,
            string,
          ][]
        ).map(([key, label]) => (
          <View key={key} style={styles.rowItem}>
            <Text style={[styles.itemLabel, { fontSize: scaledFont(13, prefs) }]}>
              {label}
            </Text>
            <Switch
              value={notificationPrefs[key]}
              onValueChange={(v) => toggle(key, v)}
              trackColor={{ false: COLORS.borderStrong, true: COLORS.navy900 }}
            />
          </View>
        ))}
      </SectionCard>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: SPACING.md, paddingBottom: 40, gap: 12, maxWidth: 740, width: '100%', alignSelf: 'center' },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  rowGap: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  title: { fontWeight: '900', color: COLORS.textPrimary },
  subText: { fontSize: 12, color: COLORS.textSecondary, lineHeight: 17 },
  label: { fontSize: 12, fontWeight: '800', color: COLORS.textPrimary },
  primaryBtn: {
    backgroundColor: COLORS.navy900,
    paddingVertical: 12,
    borderRadius: RADIUS.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  btnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  lockedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.dangerBg,
    borderColor: COLORS.dangerBorder,
    borderWidth: 1,
    borderRadius: RADIUS.md,
    padding: 11,
  },
  lockedTitle: { fontSize: 13, fontWeight: '800', color: COLORS.danger },
  pill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surfaceMuted,
  },
  pillOn: { backgroundColor: COLORS.navy900, borderColor: COLORS.navy900 },
  pillText: { fontSize: 12, fontWeight: '700', color: COLORS.textSecondary },
  rowItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  itemLabel: { fontWeight: '700', color: COLORS.textPrimary },
});
