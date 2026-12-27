import React from 'react';
import {
  Image,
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
import { SafetyDisclaimerCard, SectionCard } from '../../components/CommonUI';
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

const coastalRouteBanner = require('../../../assets/coastal-route.png');

/**
 * Screen 5: Civilian Home Dashboard
 * - Clean airy layout on pale cool neutral canvas, white surfaces, rich teal accents.
 * - Preserves urgent route & hazard alerts prominently when active.
 * - Actionable location strip (never implies guest lives in Poblacion).
 * - Prominent illustrated route planner card with direct Map/Navigation CTA.
 * - Clear 4-action icon-led grid (Shelters, I'm safe, Hotlines, Family).
 * - Compact useful updates list replacing unavailable stat counters & chip clouds.
 */
export default function CivilianDashboardScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isWide = width >= 920;

  const {
    profile,
    dataSourceMode,
    deviceOnline,
    manualOfflineMode,
    liveFeedReachable,
    cacheSavedAt,
    gpsPermission,
    currentLocation,
    alerts,
    centers,
    activeRoute,
    routeChangeAssessment,
    shareSession,
    checkIns,
    requestDeviceGps,
  } = useELikas();

  const prefs = profile.accessibilityPrefs;
  const minH = touchMinHeight(prefs);
  const latestCheckIn = checkIns[0] ?? null;
  const urgentAlert = alerts.find(
    (a) => a.severity === 'critical' || a.severity === 'warning'
  );
  const openCentersCount = centers.filter(
    (c) => c.operationalStatus === 'open'
  ).length;
  const effectivelyOffline = !deviceOnline || manualOfflineMode;

  const riskLabel = activeRoute
    ? activeRoute.riskLevel === 'low'
      ? 'Low risk'
      : activeRoute.riskLevel === 'moderate'
      ? 'Moderate risk'
      : activeRoute.riskLevel === 'high'
      ? 'Higher risk'
      : 'Conditions unconfirmed'
    : null;

  const riskColor = activeRoute
    ? activeRoute.riskLevel === 'low'
      ? COLORS.safe
      : activeRoute.riskLevel === 'high'
      ? COLORS.danger
      : COLORS.warning
    : COLORS.textSecondary;

  const locationTitle =
    dataSourceMode === 'demo'
      ? currentLocation?.label || 'Bagasbas coast'
      : currentLocation
      ? currentLocation.label ||
        `${currentLocation.lat.toFixed(4)}, ${currentLocation.lng.toFixed(4)}`
      : gpsPermission === 'denied'
      ? 'Location off'
      : 'Starting point';

  const locationSubtitle =
    dataSourceMode === 'demo'
      ? 'Sample start'
      : currentLocation
      ? currentLocation.source === 'gps'
        ? `Device GPS${currentLocation.accuracyMeters ? ` · ±${currentLocation.accuracyMeters} m` : ''}`
        : 'Map pin'
      : 'Pick on map';

  const quickActions = [
    {
      title: 'Shelters',
      subtitle:
        openCentersCount > 0
          ? `${openCentersCount} open nearby`
          : 'Browse safe zones',
      icon: 'business-outline' as const,
      iconColor: COLORS.primary,
      iconBg: COLORS.primarySoft,
      onPress: () => router.push('/(tabs)/shelters'),
    },
    {
      title: "I'm safe",
      subtitle: latestCheckIn
        ? SAFETY_STATUS_META[latestCheckIn.status].label
        : 'Log safety check-in',
      icon: 'checkmark-circle-outline' as const,
      iconColor: '#047857',
      iconBg: '#E7F8F2',
      onPress: () => router.push('/mark-safe'),
    },
    {
      title: 'Hotlines',
      subtitle: '911 & local numbers',
      icon: 'call-outline' as const,
      iconColor: COLORS.danger,
      iconBg: COLORS.dangerBg,
      onPress: () => router.push('/hotlines'),
    },
    {
      title: 'Family',
      subtitle: shareSession?.active
        ? 'Live sharing active'
        : 'Contacts & sharing',
      icon: 'people-outline' as const,
      iconColor: COLORS.info,
      iconBg: COLORS.infoBg,
      onPress: () => router.push('/(tabs)/family'),
    },
  ];

  return (
    <ScrollView
      style={styles.page}
      contentContainerStyle={[styles.content, isWide && styles.contentWide]}
      showsVerticalScrollIndicator={false}
    >
      {/* Urgent Route Recalculation Alert */}
      {routeChangeAssessment && routeChangeAssessment.status !== 'unchanged' && (
        <TouchableOpacity
          style={styles.urgentBanner}
          onPress={() => router.push('/route-alert')}
          activeOpacity={0.9}
        >
          <View style={styles.urgentIconWrap}>
            <Ionicons name="warning-outline" size={20} color="#FFFFFF" />
          </View>
          <View style={styles.flexText}>
            <Text style={[styles.urgentTitle, { fontSize: scaledFont(14, prefs) }]}>
              Route safety update
            </Text>
            <Text style={[styles.urgentBody, { fontSize: scaledFont(13, prefs) }]} numberOfLines={2}>
              {routeChangeAssessment.reasons[0] || 'Your active route was flagged. Tap to review.'}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color="#FFFFFF" />
        </TouchableOpacity>
      )}

      {/* Urgent Active Hazard Advisory */}
      {urgentAlert && (
        <TouchableOpacity
          style={[
            styles.advisoryStrip,
            urgentAlert.severity === 'critical' && styles.advisoryStripCritical,
          ]}
          onPress={() => router.push('/(tabs)/alerts')}
          activeOpacity={0.88}
        >
          <Ionicons
            name="alert-circle-outline"
            size={20}
            color={urgentAlert.severity === 'critical' ? COLORS.danger : COLORS.warning}
          />
          <View style={styles.flexText}>
            <Text
              style={[
                styles.advisoryTitle,
                { fontSize: scaledFont(14, prefs) },
              ]}
              numberOfLines={2}
            >
              {urgentAlert.title}
            </Text>
            <Text style={styles.advisorySub} numberOfLines={2}>
              {urgentAlert.affectedArea}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={17} color={COLORS.textMuted} />
        </TouchableOpacity>
      )}

      {/* Actionable Location Row */}
      <View style={styles.locationBar}>
        <TouchableOpacity
          style={styles.locationMain}
          onPress={() => router.push('/(tabs)/map')}
          activeOpacity={0.8}
        >
          <View style={styles.locationIconWrap}>
            <Ionicons
              name={currentLocation ? 'location-outline' : 'locate-outline'}
              size={20}
              color={COLORS.primary}
            />
          </View>
          <View style={styles.flexText}>
            <Text
              style={[styles.locationTitle, { fontSize: scaledFont(14, prefs) }]}
            >
              {locationTitle}
            </Text>
            <Text
              style={[styles.locationSub, { fontSize: scaledFont(12, prefs) }]}
            >
              {locationSubtitle}
            </Text>
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.locationActionBtn}
          onPress={
            dataSourceMode === 'demo' || currentLocation
              ? () => router.push('/(tabs)/map')
              : requestDeviceGps
          }
          activeOpacity={0.85}
        >
          <Text style={styles.locationActionText}>
            {dataSourceMode === 'demo' || currentLocation ? 'Change' : 'Use GPS'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Main Content Grid (Single column on phone, balanced split on wide web) */}
      <View style={[styles.mainLayout, isWide && styles.mainLayoutWide]}>
        {/* Left Column: Prominent Illustrated Route Planner */}
        <View style={[styles.routeColumn, isWide && styles.routeColumnWide]}>
          <SectionCard accessibilityPrefs={prefs} style={styles.heroCard}>
            <View style={[styles.heroImageWrap, isWide && styles.heroImageWrapWide]}>
              <Image
                source={coastalRouteBanner}
                style={styles.heroImage}
                resizeMode="cover"
                accessibilityLabel="Illustrated coastal evacuation road leading to a hilltop shelter"
              />
            </View>

            <View style={styles.heroBody}>
              {activeRoute ? (
                <>
                  <View style={styles.riskInline}>
                    <View style={[styles.riskDot, { backgroundColor: riskColor }]} />
                    <Text style={[styles.riskLabel, { color: riskColor }]}>
                      {riskLabel}
                    </Text>
                    <Text style={styles.riskSep}>·</Text>
                    <Text style={styles.riskMeta}>
                      {activeRoute.totalDistanceKm} km · ~{activeRoute.estimatedWalkMinutes} min walk
                    </Text>
                  </View>

                  <Text style={[styles.heroTitle, { fontSize: scaledFont(20, prefs) }]}>
                    {activeRoute.targetCenter.name}
                  </Text>

                  <Text style={[styles.heroSub, { fontSize: scaledFont(13, prefs) }]}>
                    {formatCapacityDisplay(activeRoute.targetCenter)}
                  </Text>

                  <View style={styles.heroCtaRow}>
                    <TouchableOpacity
                      style={[styles.primaryCta, { minHeight: minH, flex: 1 }]}
                      onPress={() => router.push('/(tabs)/map')}
                      activeOpacity={0.9}
                    >
                      <Ionicons name="map-outline" size={18} color="#FFFFFF" />
                      <Text style={styles.primaryCtaText}>Open map</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[styles.secondaryCta, { minHeight: minH }]}
                      onPress={() => router.push('/navigation')}
                      activeOpacity={0.85}
                    >
                      <Text style={styles.secondaryCtaText}>Directions</Text>
                    </TouchableOpacity>
                  </View>
                </>
              ) : (
                <>
                  <Text style={[styles.heroTitle, { fontSize: scaledFont(21, prefs) }]}>
                    Plan your evacuation route
                  </Text>
                  <Text style={[styles.heroSub, { fontSize: scaledFont(14, prefs) }]}>
                    Set your location or place a pin on the map to find the safest open shelter around nearby hazards.
                  </Text>

                  <View style={styles.heroCtaRow}>
                    <TouchableOpacity
                      style={[styles.primaryCta, { minHeight: minH, flex: 1 }]}
                      onPress={() => router.push('/(tabs)/map')}
                      activeOpacity={0.9}
                    >
                      <Ionicons name="map-outline" size={18} color="#FFFFFF" />
                      <Text style={styles.primaryCtaText}>Open map</Text>
                    </TouchableOpacity>
                  </View>
                </>
              )}
            </View>
          </SectionCard>
        </View>

        {/* Right Column: Quick Actions + Compact Useful Updates */}
        <View style={[styles.sideColumn, isWide && styles.sideColumnWide]}>
          {/* Icon-Led Quick Actions (2×2 grid) */}
          <View style={styles.quickGrid}>
            {quickActions.map((item) => (
              <TouchableOpacity
                key={item.title}
                style={[styles.quickCard, { minHeight: Math.max(minH + 46, 94) }]}
                onPress={item.onPress}
                activeOpacity={0.85}
              >
                <View style={[styles.quickIconCircle, { backgroundColor: item.iconBg }]}>
                  <Ionicons name={item.icon} size={21} color={item.iconColor} />
                </View>
                <Text
                  style={[styles.quickTitle, { fontSize: scaledFont(15, prefs) }]}
                  numberOfLines={1}
                >
                  {item.title}
                </Text>
                <Text
                  style={[styles.quickSub, { fontSize: scaledFont(12, prefs) }]}
                  numberOfLines={1}
                >
                  {item.subtitle}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Compact Useful Updates Card */}
          <SectionCard accessibilityPrefs={prefs} style={styles.updatesCard}>
            <Text style={[styles.sectionHeading, { fontSize: scaledFont(15, prefs) }]}>
              Updates &amp; readiness
            </Text>

            <TouchableOpacity
              style={[styles.updateRow, { minHeight: minH }]}
              onPress={() => router.push('/(tabs)/alerts')}
            >
              <Ionicons name="notifications-outline" size={20} color={COLORS.primary} />
              <View style={styles.flexText}>
                <Text style={[styles.updateTitle, { fontSize: scaledFont(14, prefs) }]}>
                  {alerts.length > 0
                    ? `${alerts.length} active ${alerts.length === 1 ? 'advisory' : 'advisories'}`
                    : 'Disaster bulletins'}
                </Text>
                <Text style={styles.updateSub}>
                  {dataSourceMode === 'demo'
                    ? 'Review warnings and preparedness steps'
                    : liveFeedReachable
                    ? 'Live feed connected'
                    : 'Check PAGASA and PHIVOLCS bulletins'}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={COLORS.textMuted} />
            </TouchableOpacity>

            <View style={styles.rowDivider} />

            <TouchableOpacity
              style={[styles.updateRow, { minHeight: minH }]}
              onPress={() => router.push('/offline')}
            >
              <Ionicons name="cloud-offline-outline" size={20} color={COLORS.primary} />
              <View style={styles.flexText}>
                <Text style={[styles.updateTitle, { fontSize: scaledFont(14, prefs) }]}>
                  {effectivelyOffline
                    ? 'Offline mode active'
                    : cacheSavedAt
                    ? 'Offline pack saved'
                    : 'Save for offline use'}
                </Text>
                <Text style={styles.updateSub}>
                  {cacheSavedAt
                    ? `Updated ${new Date(cacheSavedAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })} · Hotlines and road map ready`
                    : 'Keep road routes and verified hotlines ready without signal'}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={COLORS.textMuted} />
            </TouchableOpacity>

            <View style={styles.rowDivider} />

            <TouchableOpacity
              style={[styles.updateRow, { minHeight: minH }]}
              onPress={() => router.push('/profile')}
            >
              <Ionicons name="person-outline" size={20} color={COLORS.primary} />
              <View style={styles.flexText}>
                <Text style={[styles.updateTitle, { fontSize: scaledFont(14, prefs) }]}>
                  Safety profile &amp; accessibility
                </Text>
                <Text style={styles.updateSub}>
                  {profile.accessibilityNeeds.length > 0
                    ? `${profile.accessibilityNeeds.length} accessibility preference(s) active`
                    : 'Set home barangay, mobility needs, or large text'}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={COLORS.textMuted} />
            </TouchableOpacity>

            {dataSourceMode === 'live' && !liveFeedReachable && (
              <>
                <View style={styles.rowDivider} />
                <View style={styles.officialRow}>
                  <TouchableOpacity
                    style={styles.officialLink}
                    onPress={() =>
                      Linking.openURL(OFFICIAL_AGENCY_REFERENCE_LINKS.pagasaProducts.url)
                    }
                  >
                    <Text style={styles.officialLinkText}>PAGASA bulletins</Text>
                    <Ionicons name="open-outline" size={14} color={COLORS.primary} />
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.officialLink}
                    onPress={() =>
                      Linking.openURL(OFFICIAL_AGENCY_REFERENCE_LINKS.phivolcsEarthquake.url)
                    }
                  >
                    <Text style={styles.officialLinkText}>PHIVOLCS updates</Text>
                    <Ionicons name="open-outline" size={14} color={COLORS.primary} />
                  </TouchableOpacity>
                </View>
              </>
            )}
          </SectionCard>
        </View>
      </View>

      <SafetyDisclaimerCard accessibilityPrefs={prefs} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: COLORS.bg },
  content: {
    padding: SPACING.lg,
    paddingBottom: 32,
    gap: 14,
  },
  contentWide: {
    maxWidth: 1120,
    width: '100%',
    alignSelf: 'center',
    padding: SPACING.xxl,
    gap: 18,
  },
  flexText: { flex: 1, flexShrink: 1 },

  urgentBanner: {
    backgroundColor: COLORS.danger,
    borderRadius: RADIUS.lg,
    padding: 15,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  urgentIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  urgentTitle: { color: '#FFFFFF', fontWeight: '700' },
  urgentBody: { color: '#FEE2E2', marginTop: 2, lineHeight: 18 },

  advisoryStrip: {
    backgroundColor: COLORS.warningBg,
    borderColor: COLORS.warningBorder,
    borderWidth: 1,
    borderRadius: RADIUS.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  advisoryStripCritical: {
    backgroundColor: COLORS.dangerBg,
    borderColor: COLORS.dangerBorder,
  },
  advisoryTitle: { color: COLORS.textPrimary, fontWeight: '700' },
  advisorySub: { color: COLORS.textSecondary, fontSize: 12, marginTop: 1 },

  locationBar: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingVertical: 10,
    paddingLeft: 12,
    paddingRight: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  locationMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 40,
  },
  locationIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: COLORS.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  locationTitle: { fontWeight: '700', color: COLORS.textPrimary },
  locationSub: { color: COLORS.textSecondary, marginTop: 1 },
  locationActionBtn: {
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  locationActionText: {
    color: COLORS.primaryDark,
    fontSize: 13,
    fontWeight: '700',
  },

  mainLayout: { gap: 14 },
  mainLayoutWide: { flexDirection: 'row', alignItems: 'flex-start', gap: 18 },
  routeColumn: {},
  routeColumnWide: { flex: 1.1 },
  sideColumn: { gap: 14 },
  sideColumnWide: { flex: 0.9 },

  heroCard: {
    padding: 0,
    overflow: 'hidden',
    borderRadius: RADIUS.xl,
  },
  heroImageWrap: {
    width: '100%',
    height: 150,
    backgroundColor: '#CBEAE3',
  },
  heroImageWrapWide: {
    height: 196,
  },
  heroImage: {
    width: '100%',
    height: '100%',
  },
  heroBody: {
    padding: 20,
    gap: 10,
  },
  riskInline: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  riskDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  riskLabel: {
    fontSize: 13,
    fontWeight: '700',
  },
  riskSep: { color: COLORS.textMuted, fontSize: 13 },
  riskMeta: { fontSize: 13, color: COLORS.textSecondary },
  heroTitle: {
    fontWeight: '800',
    color: COLORS.textPrimary,
    letterSpacing: -0.4,
    lineHeight: 26,
  },
  heroSub: {
    color: COLORS.textSecondary,
    lineHeight: 20,
  },
  heroCtaRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 6,
  },
  primaryCta: {
    backgroundColor: COLORS.primaryDark,
    borderRadius: RADIUS.md,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryCtaText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  secondaryCta: {
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADIUS.md,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryCtaText: {
    color: COLORS.textPrimary,
    fontSize: 14,
    fontWeight: '600',
  },

  quickGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  quickCard: {
    width: '48%',
    flexGrow: 1,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    gap: 6,
    justifyContent: 'center',
  },
  quickIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  quickTitle: {
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  quickSub: {
    color: COLORS.textSecondary,
  },

  updatesCard: {
    paddingVertical: 16,
    paddingHorizontal: 18,
    gap: 4,
  },
  sectionHeading: {
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: 6,
  },
  updateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 8,
  },
  updateTitle: {
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  updateSub: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 1,
    lineHeight: 17,
  },
  rowDivider: {
    height: 1,
    backgroundColor: COLORS.border,
  },
  officialRow: {
    flexDirection: 'row',
    gap: 16,
    paddingTop: 10,
    flexWrap: 'wrap',
  },
  officialLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 36,
  },
  officialLinkText: {
    color: COLORS.primary,
    fontSize: 13,
    fontWeight: '600',
  },
});
