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
import { COLORS, RADIUS, scaledFont, SPACING, touchMinHeight } from '../theme/tokens';
import type { NotificationPreferences } from '../types/models';

const RADIUS_CHOICES = [5, 10, 25, 50];

/**
 * Screen 19: Notification Settings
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
  const minH = touchMinHeight(prefs);

  const toggle = (
    key: keyof Omit<
      NotificationPreferences,
      'criticalSafetyAlertsLocked' | 'monitoringRadiusKm'
    >,
    val: boolean
  ) => {
    updateNotificationPrefs({ [key]: val });
  };

  const permLabel =
    notificationPermission === 'granted'
      ? 'Enabled'
      : notificationPermission === 'denied'
      ? 'Denied'
      : notificationPermission === 'unavailable'
      ? 'Unavailable'
      : 'Not set';

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <SectionCard accessibilityPrefs={prefs} style={{ gap: 12 }}>
        <View style={styles.rowBetween}>
          <Text style={[styles.title, { fontSize: scaledFont(17, prefs) }]}>
            Alert permissions
          </Text>
          <Badge
            label={permLabel}
            color={notificationPermission === 'granted' ? COLORS.safe : COLORS.warning}
            bg={notificationPermission === 'granted' ? COLORS.safeBg : COLORS.warningBg}
          />
        </View>
        <Text style={styles.subText}>
          {pushTokenRegistered
            ? 'Remote push alerts are registered for this device and cleared automatically when you sign out.'
            : 'Local alerts work on this device once enabled. Remote push requires signing in on a supported phone.'}
        </Text>
        <TouchableOpacity
          style={[styles.primaryBtn, { minHeight: minH }]}
          onPress={requestNotificationPermissions}
        >
          <Ionicons name="notifications-outline" size={18} color="#FFFFFF" />
          <Text style={styles.btnText}>
            {notificationPermission === 'granted'
              ? 'Check alert permission'
              : 'Enable disaster alerts'}
          </Text>
        </TouchableOpacity>
      </SectionCard>

      <SectionCard accessibilityPrefs={prefs} style={{ gap: 12 }}>
        <View style={styles.lockedRow}>
          <Ionicons name="lock-closed-outline" size={20} color={COLORS.danger} />
          <View style={{ flex: 1 }}>
            <Text style={styles.lockedTitle}>
              Critical safety &amp; evacuation orders
            </Text>
            <Text style={styles.subText}>
              Always kept on so urgent evacuation warnings are never muted.
            </Text>
          </View>
          <Switch value disabled trackColor={{ false: COLORS.danger, true: COLORS.danger }} />
        </View>

        <View style={{ gap: 8 }}>
          <Text style={styles.label}>Monitoring radius</Text>
          <View style={styles.rowGap}>
            {RADIUS_CHOICES.map((km) => {
              const on = notificationPrefs.monitoringRadiusKm === km;
              return (
                <TouchableOpacity
                  key={km}
                  style={[styles.pill, on && styles.pillOn]}
                  onPress={() => updateNotificationPrefs({ monitoringRadiusKm: km })}
                >
                  <Text style={[styles.pillText, on && styles.pillTextOn]}>
                    {km} km
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {(
          [
            ['typhoonAlerts', 'Typhoon bulletins'],
            ['floodWarnings', 'Flood warnings'],
            ['earthquakeAlerts', 'Earthquake alerts'],
            ['volcanicAdvisories', 'Volcanic advisories'],
            ['extremeHeatWarnings', 'Extreme heat warnings'],
            ['evacuationAdvisories', 'Evacuation advisories'],
            ['routeSafetyWarnings', 'Route safety warnings'],
            ['allClearAnnouncements', 'All-clear announcements'],
          ] as [
            keyof Omit<
              NotificationPreferences,
              'criticalSafetyAlertsLocked' | 'monitoringRadiusKm'
            >,
            string,
          ][]
        ).map(([key, label]) => (
          <View key={key} style={styles.rowItem}>
            <Text style={[styles.itemLabel, { fontSize: scaledFont(14, prefs) }]}>
              {label}
            </Text>
            <Switch
              value={notificationPrefs[key]}
              onValueChange={(v) => toggle(key, v)}
              trackColor={{ false: COLORS.borderStrong, true: COLORS.primary }}
            />
          </View>
        ))}
      </SectionCard>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: COLORS.bg },
  content: {
    padding: SPACING.lg,
    paddingBottom: 40,
    gap: 14,
    maxWidth: 740,
    width: '100%',
    alignSelf: 'center',
  },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  rowGap: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  title: { fontWeight: '700', color: COLORS.textPrimary },
  subText: { fontSize: 13, color: COLORS.textSecondary, lineHeight: 19 },
  label: { fontSize: 13, fontWeight: '600', color: COLORS.textPrimary },
  primaryBtn: {
    backgroundColor: COLORS.primaryDark,
    borderRadius: RADIUS.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 16,
  },
  btnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '600' },
  lockedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: COLORS.dangerBg,
    borderRadius: RADIUS.md,
    padding: 14,
  },
  lockedTitle: { fontSize: 14, fontWeight: '700', color: COLORS.danger },
  pill: {
    minHeight: 38,
    paddingHorizontal: 14,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surface,
    justifyContent: 'center',
  },
  pillOn: { backgroundColor: COLORS.primaryDark, borderColor: COLORS.primaryDark },
  pillText: { fontSize: 13, fontWeight: '600', color: COLORS.textSecondary },
  pillTextOn: { color: '#FFFFFF' },
  rowItem: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  itemLabel: { fontWeight: '600', color: COLORS.textPrimary },
});
