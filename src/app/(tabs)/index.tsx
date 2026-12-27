import React from 'react';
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
import {
  COLORS,
  formatCapacityDisplay,
  RADIUS,
  SAFETY_STATUS_META,
  scaledFont,
  SPACING,
  touchMinHeight,
} from '../../theme/tokens';

/**
 * Screen 5: Civilian Dashboard (Phase 2)
 * - Responsive 390px-safe vertical stack (no percentage flexBasis in column flex!).
 * - Never implies Guest lives in Poblacion without a chosen location.
 * - Shows "Unavailable" instead of "0" hazards/shelters when no live snapshot exists.
 */
export default function CivilianDashboardScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isWide = width >= 900;
  const {
    authSession,
    profile,
    dataSourceMode,
    deviceOnline,
    manualOfflineMode,
    liveFeedReachable,
    lastLiveDataFetchedAt,
    lastLiveDataError,
    isLoadingLiveData,
    gpsPermission,
    currentLocation,
    hazards,
    alerts,
    centers,
    activeRoute,
    routeChangeAssessment,
    shareSession,
    checkIns,
    requestDeviceGps,
    refreshLiveDisasterData,
    setDataSourceMode,
  } = useELikas();

  const prefs = profile.accessibilityPrefs;
  const minH = touchMinHeight(prefs);
  const latestCheckIn = checkIns[0] ?? null;
  const unreadAlerts = alerts.filter((a) => !a.read).length;
  const openCentersCount = centers.filter(
    (c) => c.operationalStatus === 'open'
  ).length;

  const hasLiveSnapshot =
    dataSourceMode === 'demo' || liveFeedReachable || Boolean(lastLiveDataFetchedAt);

  const areaLabel =
    profile.barangay && profile.municipality
      ? `${profile.barangay}, ${profile.municipality}`
      : 'No home barangay set';

  return (
    <ScrollView
      style={styles.page}
      contentContainerStyle={[styles.content, isWide && styles.contentWide]}
    >
      {routeChangeAssessment && routeChangeAssessment.status !== 'unchanged' && (
        <TouchableOpacity
          style={styles.urgentBanner}
          onPress={() => router.push('/route-alert')}
        >
          <Ionicons name="warning" size={22} color="#FFFFFF" />
          <View style={styles.flexText}>
            <Text style={styles.urgentTitle}>ROUTE SAFETY ALERT</Text>
            <Text style={styles.urgentBody}>
              {routeChangeAssessment.reasons[0] ||
                'Your active route was flagged. Tap to review.'}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color="#FFFFFF" />
        </TouchableOpacity>
      )}

      {/* Civilian Status & Location Overview */}
      <SectionCard accessibilityPrefs={prefs} style={{ gap: 10 }}>
        <View style={styles.rowBetween}>
          <View style={styles.flexText}>
            <Text style={[styles.greeting, { fontSize: scaledFont(18, prefs) }]}>
              {profile.fullName || 'Civilian Dashboard'}
            </Text>
            <Text style={[styles.subText, { fontSize: scaledFont(12, prefs) }]}>
              {authSession.mode === 'authenticated'
                ? authSession.email
                : 'Guest Mode (offline ready)'}{' '}
              • {areaLabel}
            </Text>
          </View>
          {latestCheckIn && (
            <Badge
              label={SAFETY_STATUS_META[latestCheckIn.status].label}
              color={SAFETY_STATUS_META[latestCheckIn.status].color}
              bg={SAFETY_STATUS_META[latestCheckIn.status].bg}
              large={prefs.largeText}
            />
          )}
        </View>

        {/* Honest Location Status */}
        <View style={styles.locBox}>
          <Ionicons
            name={currentLocation ? 'location' : 'location-outline'}
            size={20}
            color={currentLocation ? COLORS.safe : COLORS.warning}
          />
          <View style={styles.flexText}>
            <Text style={[styles.locTitle, { fontSize: scaledFont(13, prefs) }]}>
              {currentLocation
                ? `${currentLocation.label || 'Location Set'} (${currentLocation.lat.toFixed(4)}, ${currentLocation.lng.toFixed(4)})`
                : gpsPermission === 'denied'
                ? 'GPS Permission Denied'
                : 'Location Not Set'}
            </Text>
            <Text style={[styles.subText, { fontSize: scaledFont(11, prefs) }]}>
              {currentLocation
                ? currentLocation.source === 'gps'
                  ? `Real device GPS${currentLocation.accuracyMeters ? ` (±${currentLocation.accuracyMeters}m)` : ''}`
                  : 'Manual planning pin (not live GPS)'
                : 'Allow GPS or pick a manual planning pin on AI Map.'}
            </Text>
          </View>
          <TouchableOpacity style={styles.smallBtn} onPress={requestDeviceGps}>
            <Text style={styles.smallBtnText}>Lock GPS</Text>
          </TouchableOpacity>
        </View>

        {/* Feed Status */}
        <View style={styles.rowBetween}>
          <Badge
            label={
              !deviceOnline
                ? 'DEVICE OFFLINE'
                : manualOfflineMode
                ? 'OFFLINE MODE'
                : dataSourceMode === 'demo'
                ? 'DEMO SAMPLE DATA'
                : liveFeedReachable
                ? 'LIVE FEED VERIFIED'
                : 'LIVE FEED UNAVAILABLE'
            }
            color={
              !deviceOnline || manualOfflineMode
                ? COLORS.warning
                : dataSourceMode === 'demo'
                ? COLORS.violet
                : liveFeedReachable
                ? COLORS.safe
                : COLORS.textSecondary
            }
            bg={
              !deviceOnline || manualOfflineMode
                ? COLORS.warningBg
                : dataSourceMode === 'demo'
                ? COLORS.violetBg
                : liveFeedReachable
                ? COLORS.safeBg
                : COLORS.surfaceMuted
            }
          />
          <Text style={styles.metaSmall}>
            {lastLiveDataFetchedAt
              ? `Fetched ${new Date(lastLiveDataFetchedAt).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                })}`
              : 'No live snapshot'}
          </Text>
        </View>

        {dataSourceMode === 'live' && lastLiveDataError && (
          <View style={styles.infoNoteBox}>
            <Text style={styles.infoNoteText}>{lastLiveDataError}</Text>
            <View style={styles.rowGap}>
              <TouchableOpacity
                style={styles.outlineBtn}
                onPress={refreshLiveDisasterData}
                disabled={isLoadingLiveData}
              >
                <Text style={styles.outlineBtnText}>
                  {isLoadingLiveData ? 'Checking...' : 'Retry Live'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.outlineBtn}
                onPress={() => setDataSourceMode('demo')}
              >
                <Text style={styles.outlineBtnText}>Try Demo Data</Text>
              </TouchableOpacity>
            </View>
            <View style={styles.rowGap}>
              <TouchableOpacity
                onPress={() =>
                  Linking.openURL(OFFICIAL_AGENCY_REFERENCE_LINKS.pagasaProducts.url)
                }
              >
                <Text style={styles.linkText}>PAGASA Advisories ↗</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() =>
                  Linking.openURL(OFFICIAL_AGENCY_REFERENCE_LINKS.phivolcsEarthquake.url)
                }
              >
                <Text style={styles.linkText}>PHIVOLCS Bulletins ↗</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </SectionCard>

      {/* Primary Emergency Actions — Intrinsic-height full-width on narrow screens, 2-col grid ONLY on wide screens */}
      <View style={[styles.actionGrid, isWide && styles.actionGridWide]}>
        <TouchableOpacity
          style={[
            styles.primaryAction,
            isWide && styles.primaryActionWide,
            { backgroundColor: COLORS.navy900, minHeight: minH },
          ]}
          onPress={() => router.push('/(tabs)/map')}
        >
          <Ionicons name="navigate" size={22} color="#34D399" />
          <View style={styles.flexText}>
            <Text style={[styles.actionTitle, { fontSize: scaledFont(14, prefs) }]}>
              Evacuation Map &amp; Route
            </Text>
            <Text style={styles.actionSub}>
              {activeRoute
                ? `${activeRoute.targetCenter.name} (${activeRoute.totalDistanceKm} km)`
                : 'View hazards & safest evacuation route'}
            </Text>
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.primaryAction,
            isWide && styles.primaryActionWide,
            { backgroundColor: COLORS.safe, minHeight: minH },
          ]}
          onPress={() => router.push('/mark-safe')}
        >
          <Ionicons name="checkmark-done-circle" size={22} color="#FFFFFF" />
          <View style={styles.flexText}>
            <Text style={[styles.actionTitle, { fontSize: scaledFont(14, prefs) }]}>
              MARK AS SAFE
            </Text>
            <Text style={[styles.actionSub, { color: '#DCFCE7' }]}>
              Record personal safety status &amp; notify family
            </Text>
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.primaryAction,
            isWide && styles.primaryActionWide,
            { backgroundColor: COLORS.danger, minHeight: minH },
          ]}
          onPress={() => router.push('/hotlines')}
        >
          <Ionicons name="call" size={22} color="#FFFFFF" />
          <View style={styles.flexText}>
            <Text style={[styles.actionTitle, { fontSize: scaledFont(14, prefs) }]}>
              Emergency Hotlines
            </Text>
            <Text style={[styles.actionSub, { color: '#FEE2E2' }]}>
              Verified 911, NDRRMC, Daet Fire &amp; Hospitals
            </Text>
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.primaryAction,
            isWide && styles.primaryActionWide,
            { backgroundColor: COLORS.info, minHeight: minH },
          ]}
          onPress={() => router.push('/(tabs)/family')}
        >
          <Ionicons name="people" size={22} color="#FFFFFF" />
          <View style={styles.flexText}>
            <Text style={[styles.actionTitle, { fontSize: scaledFont(14, prefs) }]}>
              Family Location Sharing
            </Text>
            <Text style={[styles.actionSub, { color: '#E0F2FE' }]}>
              {shareSession?.active
                ? 'Active timed sharing — manage or revoke'
                : 'Off by default — consent-based sharing'}
            </Text>
          </View>
        </TouchableOpacity>
      </View>

      {/* Summary Telemetry Tiles — Shows Unavailable when no live snapshot exists */}
      <View style={styles.summaryRow}>
        <TouchableOpacity
          style={styles.summaryTile}
          onPress={() => router.push('/(tabs)/alerts')}
        >
          <Text style={styles.summaryNum}>
            {hasLiveSnapshot ? String(hazards.length) : '—'}
          </Text>
          <Text style={styles.summaryLbl}>
            {hasLiveSnapshot ? 'Active Hazards' : 'Hazards'}
          </Text>
          <Text style={styles.summaryNote}>
            {hasLiveSnapshot ? `${unreadAlerts} unread` : 'Unavailable'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.summaryTile}
          onPress={() => router.push('/(tabs)/shelters')}
        >
          <Text style={styles.summaryNum}>
            {hasLiveSnapshot ? String(openCentersCount) : '—'}
          </Text>
          <Text style={styles.summaryLbl}>
            {hasLiveSnapshot ? 'Open Shelters' : 'Shelters'}
          </Text>
          <Text style={styles.summaryNote}>
            {hasLiveSnapshot ? `of ${centers.length} listed` : 'Unavailable'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.summaryTile}
          onPress={() => router.push('/history')}
        >
          <Text style={styles.summaryNum}>{checkIns.length}</Text>
          <Text style={styles.summaryLbl}>Check-Ins</Text>
          <Text style={styles.summaryNote}>My history</Text>
        </TouchableOpacity>
      </View>

      {/* Active Route Snapshot */}
      {activeRoute && (
        <SectionCard accessibilityPrefs={prefs} style={{ gap: 8 }}>
          <View style={styles.rowBetween}>
            <Text style={[styles.cardTitle, { fontSize: scaledFont(15, prefs) }]}>
              Recommended Safe Destination
            </Text>
            <Badge
              label={`Risk: ${activeRoute.riskLevel.toUpperCase()}`}
              color={
                activeRoute.riskLevel === 'low'
                  ? COLORS.safe
                  : activeRoute.riskLevel === 'high'
                  ? COLORS.danger
                  : COLORS.warning
              }
              bg={
                activeRoute.riskLevel === 'low'
                  ? COLORS.safeBg
                  : activeRoute.riskLevel === 'high'
                  ? COLORS.dangerBg
                  : COLORS.warningBg
              }
            />
          </View>
          <Text style={[styles.destName, { fontSize: scaledFont(16, prefs) }]}>
            {activeRoute.targetCenter.name}
          </Text>
          <Text style={styles.subText}>
            {activeRoute.totalDistanceKm} km road • ~{activeRoute.estimatedWalkMinutes} min walk •{' '}
            {formatCapacityDisplay(activeRoute.targetCenter)}
          </Text>
          <View style={styles.rowGap}>
            <TouchableOpacity
              style={styles.navBtn}
              onPress={() => router.push('/navigation')}
            >
              <Ionicons name="compass" size={16} color="#FFFFFF" />
              <Text style={styles.navBtnText}>Start Navigation</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.outlineBtn}
              onPress={() =>
                router.push({
                  pathname: '/center/[id]',
                  params: { id: activeRoute.targetCenter.id },
                })
              }
            >
              <Text style={styles.outlineBtnText}>Details</Text>
            </TouchableOpacity>
          </View>
        </SectionCard>
      )}

      {/* Preparedness Controls */}
      <SectionCard accessibilityPrefs={prefs} style={{ gap: 8 }}>
        <Text style={[styles.cardTitle, { fontSize: scaledFont(15, prefs) }]}>
          Preparedness &amp; Personal Controls
        </Text>
        <View style={styles.quickLinkWrap}>
          {[
            { label: 'Offline & Cache', icon: 'cloud-offline-outline' as const, path: '/offline' as const },
            { label: 'Safety Profile', icon: 'person-outline' as const, path: '/profile' as const },
            { label: 'Accessibility', icon: 'accessibility-outline' as const, path: '/accessibility' as const },
            { label: 'History', icon: 'time-outline' as const, path: '/history' as const },
            { label: 'Notifications', icon: 'notifications-outline' as const, path: '/notification-settings' as const },
            { label: 'Settings', icon: 'settings-outline' as const, path: '/settings' as const },
          ].map((item) => (
            <TouchableOpacity
              key={item.path}
              style={styles.quickChip}
              onPress={() => router.push(item.path)}
            >
              <Ionicons name={item.icon} size={16} color={COLORS.navy900} />
              <Text style={styles.quickChipText}>{item.label}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </SectionCard>

      <SafetyDisclaimerCard accessibilityPrefs={prefs} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: SPACING.md, paddingBottom: 36, gap: 12 },
  contentWide: { maxWidth: 1120, width: '100%', alignSelf: 'center', padding: SPACING.lg },
  flexText: { flex: 1, flexShrink: 1 },
  urgentBanner: {
    backgroundColor: COLORS.danger,
    borderRadius: RADIUS.lg,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  urgentTitle: { color: '#FFFFFF', fontSize: 12, fontWeight: '900' },
  urgentBody: { color: '#FEE2E2', fontSize: 12, marginTop: 2 },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    flexWrap: 'wrap',
  },
  rowGap: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  greeting: { fontWeight: '900', color: COLORS.textPrimary },
  subText: { color: COLORS.textSecondary, lineHeight: 17 },
  locBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.surfaceMuted,
    padding: 11,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  locTitle: { fontWeight: '800', color: COLORS.textPrimary },
  smallBtn: {
    backgroundColor: COLORS.navy900,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: RADIUS.sm,
  },
  smallBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  metaSmall: { fontSize: 11, color: COLORS.textMuted, fontWeight: '600' },
  infoNoteBox: {
    backgroundColor: COLORS.warningBg,
    borderColor: COLORS.warningBorder,
    borderWidth: 1,
    borderRadius: RADIUS.md,
    padding: 10,
    gap: 8,
  },
  infoNoteText: { fontSize: 12, color: '#78350F', lineHeight: 17 },
  linkText: { fontSize: 12, fontWeight: '800', color: COLORS.info },
  actionGrid: {
    flexDirection: 'column',
    gap: 10,
  },
  actionGridWide: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  primaryAction: {
    width: '100%',
    borderRadius: RADIUS.lg,
    paddingVertical: 14,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  primaryActionWide: {
    width: undefined,
    flexBasis: '48%',
    flexGrow: 1,
  },
  actionTitle: { color: '#FFFFFF', fontWeight: '900' },
  actionSub: { color: '#CBD5E1', fontSize: 12, marginTop: 2, lineHeight: 16 },
  summaryRow: { flexDirection: 'row', gap: 10 },
  summaryTile: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
  },
  summaryNum: { fontSize: 20, fontWeight: '900', color: COLORS.navy900 },
  summaryLbl: { fontSize: 12, fontWeight: '800', color: COLORS.textPrimary, marginTop: 2, textAlign: 'center' },
  summaryNote: { fontSize: 11, color: COLORS.textMuted, textAlign: 'center' },
  cardTitle: { fontWeight: '800', color: COLORS.textPrimary },
  destName: { fontWeight: '900', color: COLORS.navy900 },
  navBtn: {
    backgroundColor: COLORS.safe,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: RADIUS.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  navBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  outlineBtn: {
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surface,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: RADIUS.sm,
  },
  outlineBtnText: { color: COLORS.navy900, fontSize: 12, fontWeight: '700' },
  quickLinkWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  quickChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 11,
    paddingVertical: 9,
    borderRadius: RADIUS.md,
  },
  quickChipText: { fontSize: 12, fontWeight: '700', color: COLORS.navy900 },
});
