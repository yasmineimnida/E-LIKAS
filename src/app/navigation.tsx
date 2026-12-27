import React from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { ELikasMap } from '../components/ELikasMap';
import { Badge, SafetyDisclaimerCard, SectionCard } from '../components/CommonUI';
import { useELikas } from '../context/ELikasContext';
import {
  COLORS,
  formatCapacityDisplay,
  RADIUS,
  scaledFont,
  SPACING,
} from '../theme/tokens';

/**
 * Screen 10: Evacuation Navigation Screen (Phase 4)
 * Dedicated turn-by-turn evacuation guidance with active route hazard monitoring,
 * route recalculation alert access, offline status, and Mark as Safe completion.
 */
export default function EvacuationNavigationScreen() {
  const router = useRouter();
  const {
    profile,
    dataSourceMode,
    isEffectivelyOffline,
    currentLocation,
    roadNodes,
    roadSegments,
    hazards,
    centers,
    routeOutcome,
    routeChangeAssessment,
    mapLayers,
    requestDeviceGps,
    simulateDemoRouteHazard,
  } = useELikas();

  const prefs = profile.accessibilityPrefs;

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      {routeChangeAssessment && routeChangeAssessment.status !== 'unchanged' && (
        <TouchableOpacity
          style={styles.alertBanner}
          onPress={() => router.push('/route-alert')}
        >
          <Ionicons name="warning" size={20} color="#FFFFFF" />
          <View style={{ flex: 1 }}>
            <Text style={styles.alertTitle}>Route Flagged — Tap to Review Update</Text>
            <Text style={styles.alertSub}>{routeChangeAssessment.reasons[0]}</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color="#FFFFFF" />
        </TouchableOpacity>
      )}

      {routeOutcome.status !== 'route_found' ? (
        <SectionCard accessibilityPrefs={prefs} style={{ gap: 10 }}>
          <Text style={[styles.title, { fontSize: scaledFont(17, prefs) }]}>
            Navigation Unavailable
          </Text>
          <Text style={styles.subText}>{routeOutcome.reason}</Text>
          <View style={styles.rowGap}>
            <TouchableOpacity style={styles.navyBtn} onPress={requestDeviceGps}>
              <Text style={styles.btnText}>Lock Device GPS</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.outlineBtn}
              onPress={() => router.push('/(tabs)/map')}
            >
              <Text style={styles.outlineBtnText}>Open Map Setup</Text>
            </TouchableOpacity>
          </View>
        </SectionCard>
      ) : (
        <>
          <ELikasMap
            userLocation={currentLocation}
            userLocationLabel={currentLocation?.label}
            roadNodes={roadNodes}
            roadSegments={roadSegments}
            hazards={hazards}
            centers={centers}
            calculatedRoute={routeOutcome.route}
            layers={mapLayers}
            isOffline={isEffectivelyOffline}
            isDemoMode={dataSourceMode === 'demo'}
            height={300}
          />

          <SectionCard accessibilityPrefs={prefs} style={{ gap: 10 }}>
            <View style={styles.rowBetween}>
              <View style={{ flex: 1 }}>
                <Text style={styles.kicker}>ACTIVE DESTINATION</Text>
                <Text style={[styles.title, { fontSize: scaledFont(18, prefs) }]}>
                  {routeOutcome.route.targetCenter.name}
                </Text>
                <Text style={styles.subText}>
                  {routeOutcome.route.totalDistanceKm} km mapped road • ~{routeOutcome.route.estimatedWalkMinutes} min walk • ~{routeOutcome.route.estimatedVehicleMinutes} min vehicle
                </Text>
                <Text style={styles.capText}>
                  {formatCapacityDisplay(routeOutcome.route.targetCenter)}
                </Text>
              </View>
              <Badge
                label={`RISK: ${routeOutcome.route.riskLevel.toUpperCase()}`}
                color={
                  routeOutcome.route.riskLevel === 'low'
                    ? COLORS.safe
                    : routeOutcome.route.riskLevel === 'high'
                    ? COLORS.danger
                    : COLORS.warning
                }
                bg={
                  routeOutcome.route.riskLevel === 'low'
                    ? COLORS.safeBg
                    : routeOutcome.route.riskLevel === 'high'
                    ? COLORS.dangerBg
                    : COLORS.warningBg
                }
              />
            </View>

            {routeOutcome.route.uncertaintyNotes.length > 0 && (
              <View style={styles.warnBox}>
                {routeOutcome.route.uncertaintyNotes.map((u, idx) => (
                  <Text key={idx} style={styles.warnText}>
                    ⚠ {u}
                  </Text>
                ))}
              </View>
            )}

            {/* Turn-by-Turn Mapped Segments */}
            <Text style={[styles.sectionHead, { fontSize: scaledFont(14, prefs) }]}>
              Step-by-Step Mapped Directions ({routeOutcome.route.steps.length})
            </Text>
            {routeOutcome.route.steps.map((step, i) => (
              <View key={step.segmentId + i} style={styles.stepCard}>
                <View style={styles.stepNum}>
                  <Text style={styles.stepNumText}>{i + 1}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.stepRoad, { fontSize: scaledFont(14, prefs) }]}>
                    {step.roadName}
                  </Text>
                  <Text style={[styles.subText, { fontSize: scaledFont(12, prefs) }]}>
                    {step.fromLabel} → {step.toLabel} • {step.distanceKm} km (
                    {step.elevationChangeM >= 0 ? '+' : ''}
                    {step.elevationChangeM}m elevation)
                  </Text>
                  {step.cautionNotes.map((note, idx) => (
                    <Text key={idx} style={styles.caution}>
                      ⚠ {note}
                    </Text>
                  ))}
                </View>
              </View>
            ))}

            {dataSourceMode === 'demo' && (
              <TouchableOpacity
                style={styles.demoBtn}
                onPress={() => {
                  simulateDemoRouteHazard();
                  router.push('/route-alert');
                }}
              >
                <Ionicons name="flask" size={16} color="#FFFFFF" />
                <Text style={styles.btnText}>
                  Demo: Simulate New Hazard Along Active Route
                </Text>
              </TouchableOpacity>
            )}

            <View style={styles.rowGap}>
              <TouchableOpacity
                style={[styles.safeBtn, { flex: 1 }]}
                onPress={() =>
                  router.push({
                    pathname: '/mark-safe',
                    params: { centerId: routeOutcome.route.targetCenter.id },
                  })
                }
              >
                <Ionicons name="checkmark-done-circle" size={18} color="#FFFFFF" />
                <Text style={styles.btnText}>Arrived — MARK AS SAFE</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.outlineBtn}
                onPress={() => router.push('/(tabs)/family')}
              >
                <Text style={styles.outlineBtnText}>Family Share</Text>
              </TouchableOpacity>
            </View>
          </SectionCard>
        </>
      )}

      <SafetyDisclaimerCard accessibilityPrefs={prefs} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: SPACING.md, paddingBottom: 40, gap: 12, maxWidth: 920, width: '100%', alignSelf: 'center' },
  alertBanner: {
    backgroundColor: COLORS.danger,
    borderRadius: RADIUS.md,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  alertTitle: { color: '#FFFFFF', fontSize: 13, fontWeight: '900' },
  alertSub: { color: '#FEE2E2', fontSize: 12 },
  rowBetween: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' },
  rowGap: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  kicker: { fontSize: 10, fontWeight: '800', color: COLORS.safe, letterSpacing: 0.7 },
  title: { fontWeight: '900', color: COLORS.textPrimary },
  subText: { fontSize: 12, color: COLORS.textSecondary, lineHeight: 17 },
  capText: { fontSize: 12, fontWeight: '800', color: COLORS.navy800, marginTop: 2 },
  warnBox: {
    backgroundColor: COLORS.warningBg,
    borderColor: COLORS.warningBorder,
    borderWidth: 1,
    borderRadius: RADIUS.sm,
    padding: 10,
    gap: 4,
  },
  warnText: { fontSize: 12, color: '#92400E', lineHeight: 17 },
  sectionHead: { fontWeight: '800', color: COLORS.navy900, marginTop: 4 },
  stepCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: COLORS.surfaceMuted,
    padding: 10,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  stepNum: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: COLORS.navy900,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNumText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  stepRoad: { fontWeight: '800', color: COLORS.textPrimary },
  caution: { fontSize: 11, fontWeight: '700', color: COLORS.warning, marginTop: 2 },
  demoBtn: {
    backgroundColor: COLORS.violet,
    paddingVertical: 11,
    borderRadius: RADIUS.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  safeBtn: {
    backgroundColor: COLORS.safe,
    paddingVertical: 13,
    paddingHorizontal: 14,
    borderRadius: RADIUS.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  navyBtn: {
    backgroundColor: COLORS.navy900,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: RADIUS.md,
  },
  btnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  outlineBtn: {
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surface,
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: RADIUS.md,
  },
  outlineBtnText: { color: COLORS.navy900, fontSize: 12, fontWeight: '800' },
});
