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
} from '../../theme/tokens';

const RADIUS_OPTIONS = [5, 10, 25, 50];

/**
 * Screen 7: Hazard Alerts Screen
 * Preserves provenance (origin, source, issuedAt, fetchedAt, expiresAt, verificationStatus),
 * filters by configurable radius, and links to official PAGASA / PHIVOLCS fallback bulletins.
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
    lastLiveDataError,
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
    >
      <SectionCard accessibilityPrefs={prefs} style={{ gap: 10 }}>
        <View style={styles.rowBetween}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.title, { fontSize: scaledFont(17, prefs) }]}>
              Active Hazards &amp; Alerts
            </Text>
            <Text style={styles.subText}>
              {dataSourceMode === 'demo'
                ? 'Showing isolated demonstration advisories (not live official feeds).'
                : liveFeedReachable
                ? `Live feed fetched ${lastLiveDataFetchedAt ? new Date(lastLiveDataFetchedAt).toLocaleString() : ''}`
                : 'Live agency feed unavailable or unconfigured — use official PAGASA / PHIVOLCS links below.'}
            </Text>
          </View>
          <View style={styles.rowGap}>
            <TouchableOpacity
              style={styles.smallBtn}
              onPress={refreshLiveDisasterData}
              disabled={isLoadingLiveData || isEffectivelyOffline}
            >
              <Ionicons name="refresh" size={14} color="#FFFFFF" />
              <Text style={styles.smallBtnText}>
                {isLoadingLiveData ? 'Loading...' : 'Refresh'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.outlineBtn}
              onPress={() => router.push('/notification-settings')}
            >
              <Text style={styles.outlineBtnText}>Alert Prefs</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Configurable Radius Filter */}
        <View style={styles.rowGap}>
          <Text style={styles.filterLabel}>Monitoring Radius:</Text>
          {RADIUS_OPTIONS.map((km) => {
            const active = notificationPrefs.monitoringRadiusKm === km;
            return (
              <TouchableOpacity
                key={km}
                style={[styles.radiusPill, active && styles.radiusPillOn]}
                onPress={() => updateNotificationPrefs({ monitoringRadiusKm: km })}
              >
                <Text
                  style={[styles.radiusText, active && { color: '#FFFFFF' }]}
                >
                  {km} km
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {lastLiveDataError && dataSourceMode === 'live' && (
          <Text style={styles.errorText}>{lastLiveDataError}</Text>
        )}

        {/* Official Agency Fallback Links (never sets live indicator!) */}
        <View style={styles.linksRow}>
          <TouchableOpacity
            style={styles.linkChip}
            onPress={() =>
              Linking.openURL(OFFICIAL_AGENCY_REFERENCE_LINKS.pagasaProducts.url)
            }
          >
            <Ionicons name="open-outline" size={14} color={COLORS.info} />
            <Text style={styles.linkChipText}>PAGASA Products &amp; Advisories</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.linkChip}
            onPress={() =>
              Linking.openURL(OFFICIAL_AGENCY_REFERENCE_LINKS.phivolcsEarthquake.url)
            }
          >
            <Ionicons name="open-outline" size={14} color={COLORS.info} />
            <Text style={styles.linkChipText}>PHIVOLCS Earthquake Bulletins</Text>
          </TouchableOpacity>
        </View>
      </SectionCard>

      {/* Alerts List */}
      <Text style={styles.sectionHeading}>
        Non-Expired Alerts ({filteredAlerts.length})
      </Text>
      {filteredAlerts.length === 0 ? (
        <SectionCard style={{ alignItems: 'center', paddingVertical: 26, gap: 6 }}>
          <Ionicons name="notifications-off-outline" size={28} color={COLORS.textMuted} />
          <Text style={styles.emptyTitle}>No Active Alerts Within {notificationPrefs.monitoringRadiusKm} km</Text>
          <Text style={styles.subText}>
            e-Likas will not fabricate alerts. Check the official PAGASA and PHIVOLCS links above for national updates.
          </Text>
        </SectionCard>
      ) : (
        filteredAlerts.map((alert) => {
          const sev = SEVERITY_META[alert.severity];
          const dis = DISASTER_META[alert.disasterType];
          return (
            <TouchableOpacity
              key={alert.id}
              activeOpacity={0.9}
              onPress={() => markAlertRead(alert.id)}
            >
              <SectionCard
                accessibilityPrefs={prefs}
                style={{
                  borderLeftWidth: 5,
                  borderLeftColor: sev.color,
                  gap: 8,
                }}
              >
                <View style={styles.rowBetween}>
                  <View style={styles.rowGap}>
                    <Badge
                      label={
                        alert.provenance.dataOrigin === 'demonstration'
                          ? 'DEMONSTRATION DATA'
                          : alert.isOfficialAdvisory
                          ? 'OFFICIAL ADVISORY'
                          : 'ASSESSMENT'
                      }
                      color={
                        alert.provenance.dataOrigin === 'demonstration'
                          ? COLORS.violet
                          : COLORS.navy900
                      }
                      bg={
                        alert.provenance.dataOrigin === 'demonstration'
                          ? COLORS.violetBg
                          : COLORS.navy100
                      }
                    />
                    <Badge label={dis.label} color={dis.color} bg={dis.bg} />
                    <Badge label={sev.label} color={sev.color} bg={sev.bg} />
                  </View>
                  {!alert.read && <Badge label="UNREAD" color={COLORS.danger} bg={COLORS.dangerBg} />}
                </View>

                <Text style={[styles.alertTitle, { fontSize: scaledFont(15, prefs) }]}>
                  {alert.title}
                </Text>
                <Text style={[styles.subText, { fontSize: scaledFont(13, prefs) }]}>
                  {alert.message}
                </Text>

                <View style={styles.actionBox}>
                  <Text style={styles.actionHeading}>Recommended Precautionary Action</Text>
                  <Text style={styles.actionText}>{alert.recommendedAction}</Text>
                </View>

                <Text style={styles.provText}>
                  Affected: {alert.affectedArea} • Source: {alert.provenance.sourceName}
                  {'\n'}Issued: {new Date(alert.provenance.issuedAt).toLocaleString()} • Fetched:{' '}
                  {new Date(alert.provenance.fetchedAt).toLocaleString()}
                  {alert.provenance.expiresAt
                    ? ` • Expires: ${new Date(alert.provenance.expiresAt).toLocaleString()}`
                    : ''}
                </Text>

                <TouchableOpacity
                  style={styles.mapLinkBtn}
                  onPress={() => router.push('/(tabs)/map')}
                >
                  <Ionicons name="map" size={15} color="#FFFFFF" />
                  <Text style={styles.mapLinkText}>View on Evacuation Map</Text>
                </TouchableOpacity>
              </SectionCard>
            </TouchableOpacity>
          );
        })
      )}

      {/* Active Hazard Zones Summary */}
      <Text style={styles.sectionHeading}>Active Non-Expired Hazard Zones ({hazards.length})</Text>
      {hazards.length === 0 ? (
        <SectionCard>
          <Text style={styles.subText}>No active hazard polygons/circles currently loaded.</Text>
        </SectionCard>
      ) : (
        hazards.map((hz) => {
          const sev = SEVERITY_META[hz.severity];
          return (
            <SectionCard key={hz.id} accessibilityPrefs={prefs} style={{ gap: 6 }}>
              <View style={styles.rowBetween}>
                <Badge
                  label={`${hz.provenance.sourceName} • ${sev.label}`}
                  color={sev.color}
                  bg={sev.bg}
                />
                <Text style={styles.provText}>
                  Radius {(hz.radiusMeters / 1000).toFixed(2)} km
                </Text>
              </View>
              <Text style={styles.alertTitle}>{hz.name}</Text>
              <Text style={styles.subText}>{hz.description}</Text>
              {hz.precautionaryActions.map((act, i) => (
                <Text key={i} style={styles.precLine}>
                  • {act}
                </Text>
              ))}
            </SectionCard>
          );
        })
      )}

      <SafetyDisclaimerCard accessibilityPrefs={prefs} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: SPACING.md, paddingBottom: 36, gap: 12 },
  contentWide: { maxWidth: 1080, width: '100%', alignSelf: 'center', padding: SPACING.lg },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' },
  rowGap: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  title: { fontWeight: '900', color: COLORS.textPrimary },
  subText: { fontSize: 12, color: COLORS.textSecondary, lineHeight: 18 },
  smallBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.navy900,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: RADIUS.sm,
  },
  smallBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  outlineBtn: {
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surface,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: RADIUS.sm,
  },
  outlineBtnText: { color: COLORS.navy900, fontSize: 12, fontWeight: '700' },
  filterLabel: { fontSize: 12, fontWeight: '700', color: COLORS.textPrimary },
  radiusPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surfaceMuted,
  },
  radiusPillOn: { backgroundColor: COLORS.navy900, borderColor: COLORS.navy900 },
  radiusText: { fontSize: 11, fontWeight: '700', color: COLORS.textSecondary },
  errorText: { fontSize: 12, color: COLORS.danger, fontWeight: '700' },
  linksRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  linkChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.infoBg,
    borderColor: COLORS.infoBorder,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.sm,
  },
  linkChipText: { color: COLORS.info, fontSize: 12, fontWeight: '700' },
  sectionHeading: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.navy900,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  emptyTitle: { fontSize: 15, fontWeight: '800', color: COLORS.textPrimary },
  alertTitle: { fontWeight: '800', color: COLORS.textPrimary },
  actionBox: {
    backgroundColor: COLORS.safeBg,
    borderColor: COLORS.safeBorder,
    borderWidth: 1,
    borderRadius: RADIUS.sm,
    padding: 9,
    gap: 2,
  },
  actionHeading: { fontSize: 11, fontWeight: '800', color: COLORS.safe },
  actionText: { fontSize: 12, color: COLORS.textPrimary },
  provText: { fontSize: 11, color: COLORS.textMuted, lineHeight: 16 },
  precLine: { fontSize: 12, color: COLORS.textPrimary },
  mapLinkBtn: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.navy900,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADIUS.sm,
  },
  mapLinkText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
});
