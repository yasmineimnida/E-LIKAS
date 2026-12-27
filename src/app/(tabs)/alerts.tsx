import React, { useMemo } from 'react';
import {
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Badge, SafetyDisclaimerCard, SectionCard } from '../../components/CommonUI';
import { useELikas } from '../../context/ELikasContext';
import { OFFICIAL_AGENCY_REFERENCE_LINKS } from '../../data/camarinesNorteReference';
import { haversineDistanceKm } from '../../engine/aiRoutingEngine';
import {
  COLORS,
  DISASTER_META,
  RADIUS,
  scaledFont,
  SEVERITY_META,
  SPACING,
  touchMinHeight,
} from '../../theme/tokens';

const RADIUS_OPTIONS = [5, 10, 25, 50];

/**
 * Screen 7: Hazard Alerts Screen
 * Preserves provenance (origin, source, issued, fetched, expires), radius filtering,
 * and direct official PAGASA / PHIVOLCS links without claiming live status.
 */
export default function HazardAlertsScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isWide = width >= 900;

  const {
    profile,
    dataSourceMode,
    isEffectivelyOffline,
    liveFeedReachable,
    lastLiveDataFetchedAt,
    isLoadingLiveData,
    currentLocation,
    alerts,
    hazards,
    notificationPrefs,
    updateNotificationPrefs,
    refreshLiveDisasterData,
    markAlertRead,
  } = useELikas();

  const prefs = profile.accessibilityPrefs;
  const minH = touchMinHeight(prefs);

  const filteredAlerts = useMemo(() => {
    if (!currentLocation) return alerts;
    return alerts.filter((a) => {
      if (!a.center) return true;
      const dist = haversineDistanceKm(currentLocation, a.center);
      return dist <= notificationPrefs.monitoringRadiusKm + (a.radiusKm ?? 0);
    });
  }, [alerts, currentLocation, notificationPrefs.monitoringRadiusKm]);

  return (
    <ScrollView
      style={styles.page}
      contentContainerStyle={[styles.content, isWide && styles.contentWide]}
      showsVerticalScrollIndicator={false}
    >
      {/* Monitoring Controls & Official Links */}
      <SectionCard accessibilityPrefs={prefs} style={{ gap: 14 }}>
        <View style={styles.rowBetween}>
          <View style={styles.flexText}>
            <Text style={[styles.cardTitle, { fontSize: scaledFont(17, prefs) }]}>
              {dataSourceMode === 'demo'
                ? 'Sample advisories'
                : liveFeedReachable
                ? 'Live advisories'
                : 'Official disaster bulletins'}
            </Text>
            <Text style={styles.subText}>
              {dataSourceMode === 'demo'
                ? 'Showing sample Camarines Norte advisories for route planning.'
                : liveFeedReachable && lastLiveDataFetchedAt
                ? `Last updated ${new Date(lastLiveDataFetchedAt).toLocaleString()}`
                : 'Live agency feed is not connected. Open PAGASA or PHIVOLCS directly for updates.'}
            </Text>
          </View>

          <View style={styles.rowGap}>
            {dataSourceMode === 'live' && (
              <TouchableOpacity
                style={styles.iconBtn}
                onPress={refreshLiveDisasterData}
                disabled={isLoadingLiveData || isEffectivelyOffline}
                accessibilityLabel="Refresh alerts"
              >
                <Ionicons name="refresh-outline" size={18} color={COLORS.primary} />
                <Text style={styles.iconBtnText}>
                  {isLoadingLiveData ? 'Checking…' : 'Refresh'}
                </Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              style={styles.outlineBtn}
              onPress={() => router.push('/notification-settings')}
            >
              <Ionicons name="options-outline" size={16} color={COLORS.textPrimary} />
              <Text style={styles.outlineBtnText}>Preferences</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.radiusBar}>
          <Text style={styles.filterLabel}>Alert radius</Text>
          <View style={styles.rowGap}>
            {RADIUS_OPTIONS.map((km) => {
              const active = notificationPrefs.monitoringRadiusKm === km;
              return (
                <TouchableOpacity
                  key={km}
                  style={[styles.radiusPill, active && styles.radiusPillOn]}
                  onPress={() => updateNotificationPrefs({ monitoringRadiusKm: km })}
                >
                  <Text
                    style={[styles.radiusText, active && styles.radiusTextOn]}
                  >
                    {km} km
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        <View style={styles.officialRow}>
          <TouchableOpacity
            style={styles.officialBtn}
            onPress={() =>
              Linking.openURL(OFFICIAL_AGENCY_REFERENCE_LINKS.pagasaProducts.url)
            }
          >
            <Text style={styles.officialBtnText}>PAGASA advisories</Text>
            <Ionicons name="open-outline" size={15} color={COLORS.primary} />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.officialBtn}
            onPress={() =>
              Linking.openURL(OFFICIAL_AGENCY_REFERENCE_LINKS.phivolcsEarthquake.url)
            }
          >
            <Text style={styles.officialBtnText}>PHIVOLCS earthquake bulletins</Text>
            <Ionicons name="open-outline" size={15} color={COLORS.primary} />
          </TouchableOpacity>
        </View>
      </SectionCard>

      {/* Active Advisories */}
      <Text style={styles.sectionHeading}>
        Active alerts ({filteredAlerts.length})
      </Text>

      {filteredAlerts.length === 0 ? (
        <SectionCard style={styles.emptyCard}>
          <Ionicons name="notifications-off-outline" size={28} color={COLORS.textMuted} />
          <Text style={styles.emptyTitle}>
            No active alerts within {notificationPrefs.monitoringRadiusKm} km
          </Text>
          <Text style={[styles.subText, { textAlign: 'center', maxWidth: 360 }]}>
            e-Likas only shows verified advisories. Use the PAGASA and PHIVOLCS links above for national updates.
          </Text>
        </SectionCard>
      ) : (
        filteredAlerts.map((alert) => {
          const sev = SEVERITY_META[alert.severity];
          const dis = DISASTER_META[alert.disasterType];
          return (
            <TouchableOpacity
              key={alert.id}
              activeOpacity={0.92}
              onPress={() => markAlertRead(alert.id)}
            >
              <SectionCard
                accessibilityPrefs={prefs}
                style={{
                  borderLeftWidth: 4,
                  borderLeftColor: sev.color,
                  gap: 10,
                }}
              >
                <View style={styles.rowBetween}>
                  <View style={styles.rowGap}>
                    <Badge label={sev.label} color={sev.color} bg={sev.bg} />
                    <Text style={styles.typeText}>{dis.label}</Text>
                    {!alert.read && <View style={styles.unreadDot} />}
                  </View>
                  <Text style={styles.timeText}>
                    {new Date(alert.provenance.issuedAt).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </Text>
                </View>

                <Text style={[styles.alertTitle, { fontSize: scaledFont(16, prefs) }]}>
                  {alert.title}
                </Text>
                <Text style={[styles.subText, { fontSize: scaledFont(14, prefs) }]}>
                  {alert.message}
                </Text>

                <View style={styles.actionBox}>
                  <Text style={styles.actionHeading}>Recommended action</Text>
                  <Text style={styles.actionText}>{alert.recommendedAction}</Text>
                </View>

                <Text style={styles.provText}>
                  {alert.affectedArea} · {alert.provenance.sourceName}
                  {'\n'}Issued {new Date(alert.provenance.issuedAt).toLocaleString()} · Fetched{' '}
                  {new Date(alert.provenance.fetchedAt).toLocaleString()}
                  {alert.provenance.expiresAt
                    ? ` · Expires ${new Date(alert.provenance.expiresAt).toLocaleString()}`
                    : ''}
                </Text>

                <TouchableOpacity
                  style={[styles.mapLinkBtn, { minHeight: minH }]}
                  onPress={() => router.push('/(tabs)/map')}
                >
                  <Ionicons name="map-outline" size={17} color="#FFFFFF" />
                  <Text style={styles.mapLinkText}>View on evacuation map</Text>
                </TouchableOpacity>
              </SectionCard>
            </TouchableOpacity>
          );
        })
      )}

      {/* Active Hazard Zones */}
      {hazards.length > 0 && (
        <>
          <Text style={styles.sectionHeading}>
            Mapped hazard areas ({hazards.length})
          </Text>
          <View style={[styles.hazardGrid, isWide && styles.hazardGridWide]}>
            {hazards.map((hz) => {
              const sev = SEVERITY_META[hz.severity];
              return (
                <SectionCard
                  key={hz.id}
                  accessibilityPrefs={prefs}
                  style={isWide ? styles.hazardCardWide : styles.hazardCard}
                >
                  <View style={styles.rowBetween}>
                    <Badge label={sev.label} color={sev.color} bg={sev.bg} />
                    <Text style={styles.timeText}>
                      {(hz.radiusMeters / 1000).toFixed(1)} km radius
                    </Text>
                  </View>
                  <Text style={styles.alertTitle}>{hz.name}</Text>
                  <Text style={styles.subText}>{hz.description}</Text>
                  {hz.precautionaryActions.map((act, i) => (
                    <Text key={i} style={styles.precLine}>
                      • {act}
                    </Text>
                  ))}
                  <Text style={styles.provText}>
                    Source: {hz.provenance.sourceName}
                  </Text>
                </SectionCard>
              );
            })}
          </View>
        </>
      )}

      <SafetyDisclaimerCard accessibilityPrefs={prefs} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: SPACING.lg, paddingBottom: 36, gap: 14 },
  contentWide: { maxWidth: 1080, width: '100%', alignSelf: 'center', padding: SPACING.xxl },
  flexText: { flex: 1, flexShrink: 1 },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    flexWrap: 'wrap',
  },
  rowGap: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  cardTitle: { fontWeight: '700', color: COLORS.textPrimary },
  subText: { fontSize: 13, color: COLORS.textSecondary, lineHeight: 19 },
  iconBtn: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.primarySoft,
    paddingHorizontal: 12,
    borderRadius: RADIUS.sm,
  },
  iconBtnText: { color: COLORS.primaryDark, fontSize: 13, fontWeight: '600' },
  outlineBtn: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surface,
    paddingHorizontal: 12,
    borderRadius: RADIUS.sm,
  },
  outlineBtnText: { color: COLORS.textPrimary, fontSize: 13, fontWeight: '600' },
  radiusBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  filterLabel: { fontSize: 13, fontWeight: '600', color: COLORS.textPrimary },
  radiusPill: {
    minHeight: 36,
    paddingHorizontal: 12,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surface,
    justifyContent: 'center',
  },
  radiusPillOn: { backgroundColor: COLORS.primaryDark, borderColor: COLORS.primaryDark },
  radiusText: { fontSize: 12, fontWeight: '600', color: COLORS.textSecondary },
  radiusTextOn: { color: '#FFFFFF' },
  officialRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  officialBtn: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  officialBtnText: { color: COLORS.primaryDark, fontSize: 13, fontWeight: '600' },
  sectionHeading: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginTop: 4,
  },
  emptyCard: { alignItems: 'center', paddingVertical: 32, gap: 8 },
  emptyTitle: { fontSize: 15, fontWeight: '700', color: COLORS.textPrimary, textAlign: 'center' },
  typeText: { fontSize: 13, fontWeight: '600', color: COLORS.textSecondary },
  unreadDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: COLORS.primary },
  timeText: { fontSize: 12, color: COLORS.textMuted },
  alertTitle: { fontWeight: '700', color: COLORS.textPrimary, lineHeight: 22 },
  actionBox: {
    backgroundColor: COLORS.primarySoft,
    borderRadius: RADIUS.md,
    padding: 12,
    gap: 3,
  },
  actionHeading: { fontSize: 12, fontWeight: '700', color: COLORS.primaryDark },
  actionText: { fontSize: 13, color: COLORS.textPrimary, lineHeight: 19 },
  provText: { fontSize: 12, color: COLORS.textMuted, lineHeight: 17 },
  precLine: { fontSize: 13, color: COLORS.textPrimary, lineHeight: 19 },
  mapLinkBtn: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.primaryDark,
    paddingHorizontal: 16,
    borderRadius: RADIUS.md,
  },
  mapLinkText: { color: '#FFFFFF', fontSize: 14, fontWeight: '600' },
  hazardGrid: { gap: 12 },
  hazardGridWide: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  hazardCard: { gap: 8 },
  hazardCardWide: { width: '48.8%', gap: 8 },
});
