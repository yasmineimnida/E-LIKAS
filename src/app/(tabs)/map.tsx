import React, { useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { InteractiveHazardMap } from '../../components/InteractiveHazardMap';
import { SafetyDisclaimerCard, SectionCard } from '../../components/CommonUI';
import { useELikas } from '../../context/ELikasContext';
import { BARANGAY_REFERENCE_POINTS } from '../../data/camarinesNorteReference';
import {
  COLORS,
  DISASTER_META,
  formatCapacityDisplay,
  RADIUS,
  scaledFont,
  SPACING,
  touchMinHeight,
} from '../../theme/tokens';
import type { DisasterType, MapLayerVisibility } from '../../types/models';

const DISASTER_OPTIONS: DisasterType[] = [
  'flood',
  'typhoon',
  'storm_surge',
  'earthquake',
  'fire',
  'heat',
];

const LAYER_CHIPS: { key: keyof MapLayerVisibility; label: string }[] = [
  { key: 'hazards', label: 'Hazards' },
  { key: 'terrain', label: 'Terrain' },
  { key: 'roads', label: 'Roads' },
  { key: 'centers', label: 'Shelters' },
  { key: 'route', label: 'Route' },
];

/**
 * Screen 6: Interactive 3D/2D Evacuation Map
 * Opens prominently with the interactive 3D elevation & hazard relief map at the top,
 * compact 3D/2D switcher, tappable hazard inspection, and controls cleanly placed below.
 */
export default function InteractiveMapScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isWide = width >= 960;

  const {
    profile,
    dataSourceMode,
    isEffectivelyOffline,
    gpsPermission,
    currentLocation,
    roadNodes,
    roadSegments,
    hazards,
    centers,
    activeDisasterType,
    setActiveDisasterType,
    preferredCenterId,
    setPreferredCenterId,
    routeOutcome,
    activeRoute,
    routeChangeAssessment,
    aiInterpretation,
    isLoadingAi,
    mapLayers,
    toggleMapLayer,
    requestDeviceGps,
    setManualReferenceLocation,
    clearLocationFix,
    refreshAiInterpretation,
    simulateDemoRouteHazard,
  } = useELikas();

  const [showManualPicker, setShowManualPicker] = useState(false);
  const prefs = profile.accessibilityPrefs;
  const minH = touchMinHeight(prefs);
  const disasterMeta = DISASTER_META[activeDisasterType];

  return (
    <ScrollView
      style={styles.page}
      contentContainerStyle={[styles.content, isWide && styles.contentWide]}
      showsVerticalScrollIndicator={false}
    >
      {/* Route Update Alert Banner (urgent only) */}
      {routeChangeAssessment && routeChangeAssessment.status !== 'unchanged' && (
        <TouchableOpacity
          style={styles.recalcAlert}
          onPress={() => router.push('/route-alert')}
          activeOpacity={0.9}
        >
          <Ionicons name="git-branch-outline" size={20} color="#FFFFFF" />
          <View style={styles.flexText}>
            <Text style={styles.recalcTitle}>
              {routeChangeAssessment.status === 'no_safe_alternative'
                ? 'Route flagged — no confirmed alternative'
                : 'Updated route ready — tap to review'}
            </Text>
            <Text style={styles.recalcSub} numberOfLines={2}>
              {routeChangeAssessment.reasons[0]}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color="#FFFFFF" />
        </TouchableOpacity>
      )}

      <View style={[styles.split, isWide && styles.splitWide]}>
        {/* Left / Top: Prominent 3D Hazard Map first, then Origin, Layers & Hazard Scenario Controls below */}
        <View style={isWide ? styles.mapColWide : styles.mapCol}>
          <InteractiveHazardMap
            userLocation={currentLocation}
            userLocationLabel={currentLocation?.label}
            roadNodes={roadNodes}
            roadSegments={roadSegments}
            hazards={hazards}
            centers={centers}
            calculatedRoute={activeRoute}
            layers={mapLayers}
            isOffline={isEffectivelyOffline}
            isDemoMode={dataSourceMode === 'demo'}
            height={isWide ? 520 : 370}
            defaultMode="3d"
            accessibilityPrefs={prefs}
            onSelectCenter={(id) => setPreferredCenterId(id)}
            onMapClickLocation={(pt) =>
              setManualReferenceLocation(
                pt,
                dataSourceMode === 'demo'
                  ? 'Map pin (Sample origin)'
                  : 'Map planning pin'
              )
            }
          />

          {/* Origin & Layer Controls below the prominent map */}
          <SectionCard accessibilityPrefs={prefs} style={styles.controlsCard}>
            <View style={styles.rowGap}>
              <TouchableOpacity
                style={[styles.toolBtn, { minHeight: Math.max(44, minH - 4) }]}
                onPress={requestDeviceGps}
              >
                <Ionicons name="locate-outline" size={16} color={COLORS.primary} />
                <Text style={styles.toolBtnText}>Use GPS</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.toolBtn, { minHeight: Math.max(44, minH - 4) }]}
                onPress={() => setShowManualPicker((v) => !v)}
              >
                <Ionicons name="pin-outline" size={16} color={COLORS.textPrimary} />
                <Text style={styles.toolBtnText}>
                  {dataSourceMode === 'demo' ? 'Sample origin' : 'Pick origin'}
                </Text>
              </TouchableOpacity>
              {currentLocation && (
                <TouchableOpacity
                  style={[styles.toolBtn, { minHeight: Math.max(44, minH - 4) }]}
                  onPress={clearLocationFix}
                >
                  <Ionicons name="close-outline" size={16} color={COLORS.textSecondary} />
                  <Text style={styles.toolBtnText}>Clear</Text>
                </TouchableOpacity>
              )}
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.layerRow}
            >
              {LAYER_CHIPS.map((c) => (
                <TouchableOpacity
                  key={c.key}
                  style={[styles.layerChip, mapLayers[c.key] && styles.layerChipOn]}
                  onPress={() => toggleMapLayer(c.key)}
                >
                  <Text
                    style={[
                      styles.layerText,
                      mapLayers[c.key] && styles.layerTextOn,
                    ]}
                  >
                    {c.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            {showManualPicker && (
              <View style={styles.pickerWrap}>
                <Text style={styles.pickerNote}>
                  Choose a starting point below (or switch to 2D to tap anywhere on the map). Manual pins are for route planning only and are never shared as live GPS.
                </Text>
                <View style={styles.pickerGrid}>
                  {BARANGAY_REFERENCE_POINTS.map((p) => (
                    <TouchableOpacity
                      key={p.id}
                      style={styles.pickerItem}
                      onPress={() => {
                        setManualReferenceLocation(
                          { lat: p.lat, lng: p.lng },
                          dataSourceMode === 'demo'
                            ? `${p.label} (Sample origin)`
                            : p.label
                        );
                        setShowManualPicker(false);
                      }}
                    >
                      <Text style={styles.pickerTitle}>{p.label}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            )}
          </SectionCard>

          {/* Hazard Scenario Selector */}
          <SectionCard accessibilityPrefs={prefs} style={styles.contextCard}>
            <View style={styles.rowBetween}>
              <Text style={[styles.sectionTitle, { fontSize: scaledFont(14, prefs) }]}>
                Hazard scenario
              </Text>
              {dataSourceMode === 'demo' && activeRoute && (
                <TouchableOpacity
                  style={styles.previewBtn}
                  onPress={simulateDemoRouteHazard}
                >
                  <Ionicons name="git-branch-outline" size={15} color={COLORS.primaryDark} />
                  <Text style={styles.previewBtnText}>Preview route update</Text>
                </TouchableOpacity>
              )}
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.pillRow}
            >
              {DISASTER_OPTIONS.map((type) => {
                const meta = DISASTER_META[type];
                const active = type === activeDisasterType;
                return (
                  <TouchableOpacity
                    key={type}
                    style={[styles.pill, active && styles.pillActive]}
                    onPress={() => {
                      setPreferredCenterId(null);
                      setActiveDisasterType(type);
                    }}
                  >
                    <Text style={[styles.pillText, active && styles.pillTextActive]}>
                      {meta.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <Text style={styles.guidanceText}>{disasterMeta.guidance}</Text>
          </SectionCard>
        </View>

        {/* Right / Bottom: Deterministic Route Details + Optional AI Interpretation */}
        <View style={isWide ? styles.detailColWide : styles.detailCol}>
          {routeOutcome.status === 'route_found' ? (
            <SectionCard accessibilityPrefs={prefs} style={{ gap: 12 }}>
              <View style={styles.rowBetween}>
                <Text style={styles.subtleKicker}>Recommended route</Text>
                <View style={styles.riskRow}>
                  <View
                    style={[
                      styles.riskDot,
                      {
                        backgroundColor:
                          routeOutcome.route.riskLevel === 'low'
                            ? COLORS.safe
                            : routeOutcome.route.riskLevel === 'high'
                            ? COLORS.danger
                            : COLORS.warning,
                      },
                    ]}
                  />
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
                      : 'Unconfirmed'}
                  </Text>
                </View>
              </View>

              <View style={{ gap: 4 }}>
                <Text style={[styles.destTitle, { fontSize: scaledFont(19, prefs) }]}>
                  {routeOutcome.route.targetCenter.name}
                </Text>
                <Text style={styles.subText}>
                  {routeOutcome.route.targetCenter.address} · Elev {routeOutcome.route.targetCenter.elevationMeters} m
                </Text>
                <Text style={styles.capText}>
                  {formatCapacityDisplay(routeOutcome.route.targetCenter)}
                </Text>
              </View>

              <View style={styles.metricsRow}>
                <View style={styles.metricBox}>
                  <Text style={styles.metricVal}>{routeOutcome.route.totalDistanceKm} km</Text>
                  <Text style={styles.metricLbl}>Road distance</Text>
                </View>
                <View style={styles.metricBox}>
                  <Text style={styles.metricVal}>~{routeOutcome.route.estimatedWalkMinutes} min</Text>
                  <Text style={styles.metricLbl}>Est. walk</Text>
                </View>
                <View style={styles.metricBox}>
                  <Text style={styles.metricVal}>+{routeOutcome.route.elevationGainMeters} m</Text>
                  <Text style={styles.metricLbl}>Elevation</Text>
                </View>
              </View>

              {preferredCenterId && (
                <TouchableOpacity onPress={() => setPreferredCenterId(null)}>
                  <Text style={styles.resetLink}>Switch back to safest recommended shelter</Text>
                </TouchableOpacity>
              )}

              <View style={styles.reasonBox}>
                <Text style={styles.reasonHeading}>Why this route</Text>
                {routeOutcome.route.deterministicExplanation.map((line, i) => (
                  <Text key={i} style={styles.reasonLine}>
                    • {line}
                  </Text>
                ))}
              </View>

              {routeOutcome.route.uncertaintyNotes.length > 0 && (
                <View style={styles.uncertBox}>
                  <Text style={styles.uncertHeading}>Things to verify</Text>
                  {routeOutcome.route.uncertaintyNotes.map((u, i) => (
                    <Text key={i} style={styles.uncertLine}>
                      • {u}
                    </Text>
                  ))}
                </View>
              )}

              <View style={styles.rowGap}>
                <TouchableOpacity
                  style={[styles.primaryBtn, { flex: 1, minHeight: minH }]}
                  onPress={() => router.push('/navigation')}
                >
                  <Ionicons name="navigate-outline" size={18} color="#FFFFFF" />
                  <Text style={styles.primaryBtnText}>Start directions</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.secondaryBtn, { minHeight: minH }]}
                  onPress={() =>
                    router.push({
                      pathname: '/center/[id]',
                      params: { id: routeOutcome.route.targetCenter.id },
                    })
                  }
                >
                  <Text style={styles.secondaryBtnText}>Details</Text>
                </TouchableOpacity>
              </View>
            </SectionCard>
          ) : (
            <SectionCard accessibilityPrefs={prefs} style={{ gap: 12 }}>
              <View style={styles.rowGap}>
                <Ionicons name="compass-outline" size={22} color={COLORS.primary} />
                <Text style={[styles.destTitle, { fontSize: scaledFont(17, prefs) }]}>
                  {routeOutcome.status === 'invalid_location'
                    ? gpsPermission === 'denied'
                      ? 'Location access is off'
                      : 'Choose a starting point'
                    : routeOutcome.status === 'outside_coverage'
                    ? 'Outside mapped coverage'
                    : 'No verified route available'}
                </Text>
              </View>
              <Text style={styles.subText}>{routeOutcome.reason}</Text>
              <View style={styles.rowGap}>
                <TouchableOpacity
                  style={[styles.primaryBtn, { flex: 1, minHeight: minH }]}
                  onPress={requestDeviceGps}
                >
                  <Text style={styles.primaryBtnText}>Use GPS</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.secondaryBtn, { flex: 1, minHeight: minH }]}
                  onPress={() => setShowManualPicker(true)}
                >
                  <Text style={styles.secondaryBtnText}>Pick origin</Text>
                </TouchableOpacity>
              </View>
            </SectionCard>
          )}

          {/* Optional Contextual Safety Summary */}
          <SectionCard accessibilityPrefs={prefs} style={{ gap: 10 }}>
            <View style={styles.rowBetween}>
              <Text style={[styles.sectionTitle, { fontSize: scaledFont(14, prefs) }]}>
                Precautionary summary
              </Text>
              <TouchableOpacity
                style={styles.inlineActionBtn}
                onPress={refreshAiInterpretation}
                disabled={isLoadingAi}
              >
                {isLoadingAi ? (
                  <ActivityIndicator size="small" color={COLORS.primary} />
                ) : (
                  <Text style={styles.inlineActionText}>
                    {aiInterpretation ? 'Refresh' : 'Summarize'}
                  </Text>
                )}
              </TouchableOpacity>
            </View>
            {aiInterpretation ? (
              <View style={{ gap: 6 }}>
                <Text style={styles.subText}>{aiInterpretation.summary}</Text>
                {aiInterpretation.precautions.map((p, idx) => (
                  <Text key={idx} style={styles.reasonLine}>
                    • {p}
                  </Text>
                ))}
                <Text style={styles.aiDisclaimer}>
                  {aiInterpretation.providerLabel} · {aiInterpretation.disclaimer}
                </Text>
              </View>
            ) : (
              <Text style={styles.subText}>
                Route calculation above is deterministic and works offline. Tap Summarize for optional preparedness guidance.
              </Text>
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
  content: { padding: SPACING.lg, paddingBottom: 36, gap: 14 },
  contentWide: { maxWidth: 1280, width: '100%', alignSelf: 'center', padding: SPACING.xxl },
  flexText: { flex: 1, flexShrink: 1 },

  recalcAlert: {
    backgroundColor: COLORS.danger,
    borderRadius: RADIUS.lg,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  recalcTitle: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  recalcSub: { color: '#FEE2E2', fontSize: 12, marginTop: 2, lineHeight: 17 },

  controlsCard: { padding: 14, gap: 10 },
  contextCard: { padding: 16, gap: 10 },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    flexWrap: 'wrap',
  },
  rowGap: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  sectionTitle: { fontWeight: '700', color: COLORS.textPrimary },
  previewBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.primarySoft,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADIUS.pill,
  },
  previewBtnText: { color: COLORS.primaryDark, fontSize: 12, fontWeight: '700' },

  pillRow: { gap: 8 },
  pill: {
    minHeight: 38,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surface,
    justifyContent: 'center',
  },
  pillActive: { backgroundColor: COLORS.primaryDark, borderColor: COLORS.primaryDark },
  pillText: { fontSize: 13, fontWeight: '600', color: COLORS.textSecondary },
  pillTextActive: { color: '#FFFFFF' },
  guidanceText: { fontSize: 13, color: COLORS.textSecondary, lineHeight: 18 },

  split: { gap: 14 },
  splitWide: { flexDirection: 'row', alignItems: 'flex-start', gap: 18 },
  mapCol: { gap: 12 },
  mapColWide: { flex: 1.32, gap: 12 },
  detailCol: { gap: 14 },
  detailColWide: { flex: 0.92, gap: 14 },

  toolBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 12,
    borderRadius: RADIUS.sm,
  },
  toolBtnText: { fontSize: 13, fontWeight: '600', color: COLORS.textPrimary },

  layerRow: { gap: 6 },
  layerChip: {
    minHeight: 36,
    paddingHorizontal: 12,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    justifyContent: 'center',
  },
  layerChipOn: { backgroundColor: COLORS.primarySoft, borderColor: COLORS.primaryBorder },
  layerText: { fontSize: 12, fontWeight: '600', color: COLORS.textSecondary },
  layerTextOn: { color: COLORS.primaryDark },

  pickerWrap: {
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 10,
    gap: 10,
  },
  pickerNote: { fontSize: 13, color: COLORS.textSecondary, lineHeight: 18 },
  pickerGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pickerItem: {
    flexBasis: '47%',
    flexGrow: 1,
    minHeight: 44,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 12,
    paddingVertical: 10,
    justifyContent: 'center',
  },
  pickerTitle: { fontSize: 13, fontWeight: '600', color: COLORS.textPrimary },

  subtleKicker: { fontSize: 13, fontWeight: '600', color: COLORS.textMuted },
  riskRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  riskDot: { width: 8, height: 8, borderRadius: 4 },
  riskLabel: { fontSize: 13, fontWeight: '700' },
  destTitle: { fontWeight: '800', color: COLORS.textPrimary, letterSpacing: -0.3 },
  subText: { fontSize: 13, color: COLORS.textSecondary, lineHeight: 19 },
  capText: { fontSize: 13, fontWeight: '600', color: COLORS.textPrimary, marginTop: 2 },

  metricsRow: { flexDirection: 'row', gap: 8 },
  metricBox: {
    flex: 1,
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: RADIUS.md,
    paddingVertical: 10,
    paddingHorizontal: 8,
    alignItems: 'center',
  },
  metricVal: { fontSize: 15, fontWeight: '800', color: COLORS.textPrimary },
  metricLbl: { fontSize: 11, color: COLORS.textMuted, marginTop: 2 },

  resetLink: { fontSize: 13, fontWeight: '600', color: COLORS.primary },
  reasonBox: {
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: RADIUS.md,
    padding: 12,
    gap: 5,
  },
  reasonHeading: { fontSize: 13, fontWeight: '700', color: COLORS.textPrimary },
  reasonLine: { fontSize: 13, color: COLORS.textSecondary, lineHeight: 19 },
  uncertBox: {
    backgroundColor: COLORS.warningBg,
    borderRadius: RADIUS.md,
    padding: 12,
    gap: 5,
  },
  uncertHeading: { fontSize: 13, fontWeight: '700', color: COLORS.warning },
  uncertLine: { fontSize: 13, color: '#7C2D12', lineHeight: 18 },

  primaryBtn: {
    backgroundColor: COLORS.primaryDark,
    paddingHorizontal: 16,
    borderRadius: RADIUS.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  primaryBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  secondaryBtn: {
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    paddingHorizontal: 16,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: { color: COLORS.textPrimary, fontSize: 14, fontWeight: '600' },

  inlineActionBtn: {
    minHeight: 36,
    paddingHorizontal: 12,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inlineActionText: { color: COLORS.primaryDark, fontSize: 13, fontWeight: '600' },
  aiDisclaimer: { fontSize: 12, color: COLORS.textMuted, lineHeight: 17 },
});
