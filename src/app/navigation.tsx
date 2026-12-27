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
import { InteractiveHazardMap } from '../components/InteractiveHazardMap';
import { SafetyDisclaimerCard, SectionCard } from '../components/CommonUI';
import { useELikas } from '../context/ELikasContext';
import {
  COLORS,
  formatCapacityDisplay,
  RADIUS,
  scaledFont,
  SPACING,
  touchMinHeight,
} from '../theme/tokens';

/**
 * Screen 10: Evacuation Route Navigation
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
  const minH = touchMinHeight(prefs);

  return (
    <ScrollView
      style={styles.page}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {routeChangeAssessment && routeChangeAssessment.status !== 'unchanged' && (
        <TouchableOpacity
          style={styles.alertBanner}
          onPress={() => router.push('/route-alert')}
          activeOpacity={0.9}
        >
          <Ionicons name="warning-outline" size={20} color="#FFFFFF" />
          <View style={{ flex: 1 }}>
            <Text style={styles.alertTitle}>Route flagged — tap to review update</Text>
            <Text style={styles.alertSub} numberOfLines={2}>
              {routeChangeAssessment.reasons[0]}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color="#FFFFFF" />
        </TouchableOpacity>
      )}

      {routeOutcome.status !== 'route_found' ? (
        <SectionCard accessibilityPrefs={prefs} style={{ gap: 12 }}>
          <Text style={[styles.title, { fontSize: scaledFont(19, prefs) }]}>
            Navigation unavailable
          </Text>
          <Text style={styles.subText}>{routeOutcome.reason}</Text>
          <View style={styles.rowGap}>
            <TouchableOpacity
              style={[styles.primaryBtn, { flex: 1, minHeight: minH }]}
              onPress={requestDeviceGps}
            >
              <Text style={styles.btnText}>Use GPS</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.outlineBtn, { flex: 1, minHeight: minH }]}
              onPress={() => router.push('/(tabs)/map')}
            >
              <Text style={styles.outlineBtnText}>Open map</Text>
            </TouchableOpacity>
          </View>
        </SectionCard>
      ) : (
        <>
          <InteractiveHazardMap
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
            height={330}
            defaultMode="3d"
            accessibilityPrefs={prefs}
            showAccessibleHazardList={hazards.length > 0}
            onSelectCenter={(id) =>
              router.push({ pathname: '/center/[id]', params: { id } })
            }
          />

          <SectionCard accessibilityPrefs={prefs} style={{ gap: 12 }}>
            <View style={styles.rowBetween}>
              <Text style={styles.kicker}>Destination</Text>
              <Text
                style={[
                  styles.riskLabel,
                  {
                    color:
                      routeOutcome.route.riskLevel === 'low'
                        ? COLORS.safe
                        : routeOutcome.route.riskLevel === 'high'
                        ? COLORS.danger
                        : COLORS.warning,
                  },
                ]}
              >
                {routeOutcome.route.riskLevel === 'low'
                  ? 'Low risk'
                  : routeOutcome.route.riskLevel === 'moderate'
                  ? 'Moderate risk'
                  : routeOutcome.route.riskLevel === 'high'
                  ? 'Higher risk'
                  : 'Conditions unconfirmed'}
              </Text>
            </View>

            <View style={{ gap: 4 }}>
              <Text style={[styles.title, { fontSize: scaledFont(20, prefs) }]}>
                {routeOutcome.route.targetCenter.name}
              </Text>
              <Text style={styles.subText}>
                {routeOutcome.route.totalDistanceKm} km road · ~{routeOutcome.route.estimatedWalkMinutes} min walk · ~{routeOutcome.route.estimatedVehicleMinutes} min drive
              </Text>
              <Text style={styles.capText}>
                {formatCapacityDisplay(routeOutcome.route.targetCenter)}
              </Text>
            </View>

            {routeOutcome.route.uncertaintyNotes.length > 0 && (
              <View style={styles.warnBox}>
                {routeOutcome.route.uncertaintyNotes.map((u, idx) => (
                  <Text key={idx} style={styles.warnText}>
                    • {u}
                  </Text>
                ))}
              </View>
            )}

            <Text style={[styles.sectionHead, { fontSize: scaledFont(15, prefs) }]}>
              Step-by-step directions ({routeOutcome.route.steps.length})
            </Text>

            {routeOutcome.route.steps.map((step, i) => (
              <View key={step.segmentId + i} style={styles.stepCard}>
                <View style={styles.stepNum}>
                  <Text style={styles.stepNumText}>{i + 1}</Text>
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={[styles.stepRoad, { fontSize: scaledFont(15, prefs) }]}>
                    {step.roadName}
                  </Text>
                  <Text style={[styles.subText, { fontSize: scaledFont(13, prefs) }]}>
                    {step.fromLabel} → {step.toLabel} · {step.distanceKm} km (
                    {step.elevationChangeM >= 0 ? '+' : ''}
                    {step.elevationChangeM} m)
                  </Text>
                  {step.cautionNotes.map((note, idx) => (
                    <Text key={idx} style={styles.caution}>
                      {note}
                    </Text>
                  ))}
                </View>
              </View>
            ))}

            {dataSourceMode === 'demo' && (
              <TouchableOpacity
                style={[styles.previewBtn, { minHeight: minH }]}
                onPress={() => {
                  simulateDemoRouteHazard();
                  router.push('/route-alert');
                }}
              >
                <Ionicons name="git-branch-outline" size={17} color={COLORS.primaryDark} />
                <Text style={styles.previewBtnText}>Preview route update scenario</Text>
              </TouchableOpacity>
            )}

            <View style={styles.rowGap}>
              <TouchableOpacity
                style={[styles.primaryBtn, { flex: 1, minHeight: minH }]}
                onPress={() =>
                  router.push({
                    pathname: '/mark-safe',
                    params: { centerId: routeOutcome.route.targetCenter.id },
                  })
                }
              >
                <Ionicons name="checkmark-circle-outline" size={19} color="#FFFFFF" />
                <Text style={styles.btnText}>Arrived — I&apos;m safe</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.outlineBtn, { minHeight: minH }]}
                onPress={() => router.push('/(tabs)/family')}
              >
                <Text style={styles.outlineBtnText}>Family</Text>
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
  content: {
    padding: SPACING.lg,
    paddingBottom: 40,
    gap: 14,
    maxWidth: 880,
    width: '100%',
    alignSelf: 'center',
  },
  alertBanner: {
    backgroundColor: COLORS.danger,
    borderRadius: RADIUS.lg,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  alertTitle: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  alertSub: { color: '#FEE2E2', fontSize: 12, marginTop: 2 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  rowGap: { flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
  kicker: { fontSize: 13, fontWeight: '600', color: COLORS.textMuted },
  riskLabel: { fontSize: 13, fontWeight: '700' },
  title: { fontWeight: '800', color: COLORS.textPrimary, letterSpacing: -0.3 },
  subText: { fontSize: 13, color: COLORS.textSecondary, lineHeight: 19 },
  capText: { fontSize: 13, fontWeight: '600', color: COLORS.textPrimary, marginTop: 2 },
  warnBox: {
    backgroundColor: COLORS.warningBg,
    borderRadius: RADIUS.md,
    padding: 12,
    gap: 4,
  },
  warnText: { fontSize: 13, color: '#7C2D12', lineHeight: 18 },
  sectionHead: { fontWeight: '700', color: COLORS.textPrimary, marginTop: 4 },
  stepCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    backgroundColor: COLORS.surfaceMuted,
    padding: 12,
    borderRadius: RADIUS.md,
  },
  stepNum: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: COLORS.primaryDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNumText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  stepRoad: { fontWeight: '700', color: COLORS.textPrimary },
  caution: { fontSize: 12, fontWeight: '600', color: COLORS.warning, marginTop: 2 },
  previewBtn: {
    backgroundColor: COLORS.primarySoft,
    borderRadius: RADIUS.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 14,
  },
  previewBtnText: { color: COLORS.primaryDark, fontSize: 14, fontWeight: '600' },
  primaryBtn: {
    backgroundColor: COLORS.primaryDark,
    paddingHorizontal: 16,
    borderRadius: RADIUS.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  btnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '600' },
  outlineBtn: {
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surface,
    paddingHorizontal: 16,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  outlineBtnText: { color: COLORS.textPrimary, fontSize: 14, fontWeight: '600' },
});
