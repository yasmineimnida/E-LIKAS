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
import { ELikasMap } from '../../components/ELikasMap';
import { Badge, SafetyDisclaimerCard, SectionCard } from '../../components/CommonUI';
import { useELikas } from '../../context/ELikasContext';
import { BARANGAY_REFERENCE_POINTS } from '../../data/camarinesNorteReference';
import {
  COLORS,
  DISASTER_META,
  formatCapacityDisplay,
  RADIUS,
  scaledFont,
  SPACING,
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
  { key: 'roads', label: 'Road Graph' },
  { key: 'centers', label: 'Shelters' },
  { key: 'route', label: 'Safe Route' },
];

/**
 * Screen 6: Interactive AI Geo-Mapping Screen
 * Explicitly distinguishes deterministic graph routing from optional server-side AI interpretation,
 * handles GPS denied without fabricating coordinates, and rejects out-of-coverage routes honestly.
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
  const disasterMeta = DISASTER_META[activeDisasterType];

  return (
    <ScrollView
      style={styles.page}
      contentContainerStyle={[styles.content, isWide && styles.contentWide]}
    >
      {/* Route Recalculation Alert Trigger */}
      {routeChangeAssessment && routeChangeAssessment.status !== 'unchanged' && (
        <TouchableOpacity
          style={styles.recalcAlert}
          onPress={() => router.push('/route-alert')}
        >
          <Ionicons name="git-branch" size={20} color="#FFFFFF" />
          <View style={{ flex: 1 }}>
            <Text style={styles.recalcTitle}>
              {routeChangeAssessment.status === 'no_safe_alternative'
                ? 'ROUTE UNSAFE — NO CONFIRMED ALTERNATIVE'
                : 'ROUTE RECALCULATED — TAP TO REVIEW'}
            </Text>
            <Text style={styles.recalcSub}>{routeChangeAssessment.reasons[0]}</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color="#FFFFFF" />
        </TouchableOpacity>
      )}

      {/* Disaster Context Selector */}
      <SectionCard accessibilityPrefs={prefs} style={{ padding: 12, gap: 8 }}>
        <View style={styles.rowBetween}>
          <Text style={[styles.sectionTitle, { fontSize: scaledFont(13, prefs) }]}>
            Evacuation Disaster Context
          </Text>
          {dataSourceMode === 'demo' && activeRoute && (
            <TouchableOpacity
              style={styles.demoTriggerBtn}
              onPress={simulateDemoRouteHazard}
            >
              <Ionicons name="flask" size={13} color="#FFFFFF" />
              <Text style={styles.demoTriggerText}>Demo: Inject Route Hazard</Text>
            </TouchableOpacity>
          )}
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {DISASTER_OPTIONS.map((type) => {
            const meta = DISASTER_META[type];
            const active = type === activeDisasterType;
            return (
              <TouchableOpacity
                key={type}
                style={[
                  styles.pill,
                  active && { backgroundColor: meta.color, borderColor: meta.color },
                ]}
                onPress={() => {
                  setPreferredCenterId(null);
                  setActiveDisasterType(type);
                }}
              >
                <Text
                  style={[
                    styles.pillText,
                    active && { color: '#FFFFFF', fontWeight: '800' },
                  ]}
                >
                  {meta.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
        <Text style={styles.guidanceText}>{disasterMeta.guidance}</Text>
      </SectionCard>

      <View style={[styles.split, isWide && styles.splitWide]}>
        {/* Left: Interactive Map & Location Controls */}
        <View style={{ flex: isWide ? 1.35 : undefined, gap: 10 }}>
          <View style={styles.toolbar}>
            <View style={styles.rowGap}>
              {LAYER_CHIPS.map((c) => (
                <TouchableOpacity
                  key={c.key}
                  style={[styles.layerChip, mapLayers[c.key] && styles.layerChipOn]}
                  onPress={() => toggleMapLayer(c.key)}
                >
                  <Text
                    style={[
                      styles.layerText,
                      mapLayers[c.key] && { color: '#FFFFFF' },
                    ]}
                  >
                    {c.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <View style={styles.rowGap}>
              <TouchableOpacity style={styles.toolBtn} onPress={requestDeviceGps}>
                <Ionicons name="locate" size={14} color={COLORS.info} />
                <Text style={styles.toolBtnText}>Device GPS</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.toolBtn}
                onPress={() => setShowManualPicker((v) => !v)}
              >
                <Ionicons name="pin" size={14} color={COLORS.navy900} />
                <Text style={styles.toolBtnText}>Manual Planning Pin</Text>
              </TouchableOpacity>
              {currentLocation && (
                <TouchableOpacity style={styles.toolBtn} onPress={clearLocationFix}>
                  <Ionicons name="close-circle-outline" size={14} color={COLORS.danger} />
                  <Text style={styles.toolBtnText}>Clear</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>

          {showManualPicker && (
            <SectionCard style={{ padding: 10, gap: 8 }}>
              <Text style={styles.pickerNote}>
                Select a Camarines Norte planning reference (or tap on the map). Manual points are used for evacuation planning only and are never shared as live GPS:
              </Text>
              <View style={styles.pickerGrid}>
                {BARANGAY_REFERENCE_POINTS.map((p) => (
                  <TouchableOpacity
                    key={p.id}
                    style={styles.pickerItem}
                    onPress={() => {
                      setManualReferenceLocation({ lat: p.lat, lng: p.lng }, p.label);
                      setShowManualPicker(false);
                    }}
                  >
                    <Text style={styles.pickerTitle}>{p.label}</Text>
                    <Text style={styles.pickerCoord}>
                      {p.lat.toFixed(4)}, {p.lng.toFixed(4)}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </SectionCard>
          )}

          <ELikasMap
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
            height={isWide ? 500 : 340}
            onSelectCenter={(id) => setPreferredCenterId(id)}
            onMapClickLocation={(pt) =>
              setManualReferenceLocation(pt, 'Map Planning Pin')
            }
          />
        </View>

        {/* Right: Deterministic Routing Result + Separate Optional AI Advisory */}
        <View style={{ flex: isWide ? 1 : undefined, gap: 12 }}>
          {routeOutcome.status === 'route_found' ? (
            <SectionCard accessibilityPrefs={prefs} style={{ gap: 10 }}>
              <View style={styles.rowBetween}>
                <Badge
                  label="DETERMINISTIC GRAPH ROUTE"
                  color={COLORS.safe}
                  bg={COLORS.safeBg}
                />
                <Badge
                  label={`Risk: ${routeOutcome.route.riskLevel.toUpperCase()}`}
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

              <Text style={[styles.destTitle, { fontSize: scaledFont(17, prefs) }]}>
                {routeOutcome.route.targetCenter.name}
              </Text>
              <Text style={styles.subText}>
                {routeOutcome.route.targetCenter.address} • Elev {routeOutcome.route.targetCenter.elevationMeters}m
              </Text>
              <Text style={styles.capText}>
                {formatCapacityDisplay(routeOutcome.route.targetCenter)}
              </Text>

              <View style={styles.metricsRow}>
                <View style={styles.metricBox}>
                  <Text style={styles.metricVal}>{routeOutcome.route.totalDistanceKm} km</Text>
                  <Text style={styles.metricLbl}>Mapped Road</Text>
                </View>
                <View style={styles.metricBox}>
                  <Text style={styles.metricVal}>~{routeOutcome.route.estimatedWalkMinutes} min</Text>
                  <Text style={styles.metricLbl}>Est. Walk</Text>
                </View>
                <View style={styles.metricBox}>
                  <Text style={styles.metricVal}>+{routeOutcome.route.elevationGainMeters}m</Text>
                  <Text style={styles.metricLbl}>Elev Gain</Text>
                </View>
              </View>

              {preferredCenterId && (
                <TouchableOpacity onPress={() => setPreferredCenterId(null)}>
                  <Text style={styles.resetLink}>Reset destination to safest recommended</Text>
                </TouchableOpacity>
              )}

              {/* Deterministic Routing Reasoning */}
              <View style={styles.reasonBox}>
                <Text style={styles.reasonHeading}>Deterministic Route Factors</Text>
                {routeOutcome.route.deterministicExplanation.map((line, i) => (
                  <Text key={i} style={styles.reasonLine}>
                    • {line}
                  </Text>
                ))}
              </View>

              {/* Explicit Uncertainties */}
              {routeOutcome.route.uncertaintyNotes.length > 0 && (
                <View style={styles.uncertBox}>
                  <Text style={styles.uncertHeading}>Uncertainties &amp; Limits</Text>
                  {routeOutcome.route.uncertaintyNotes.map((u, i) => (
                    <Text key={i} style={styles.uncertLine}>
                      ⚠ {u}
                    </Text>
                  ))}
                </View>
              )}

              <View style={styles.rowGap}>
                <TouchableOpacity
                  style={[styles.primaryBtn, { flex: 1 }]}
                  onPress={() => router.push('/navigation')}
                >
                  <Ionicons name="compass" size={18} color="#FFFFFF" />
                  <Text style={styles.primaryBtnText}>Start Navigation</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.secondaryBtn}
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
            <SectionCard accessibilityPrefs={prefs} style={{ gap: 10 }}>
              <View style={styles.rowGap}>
                <Ionicons name="alert-circle" size={22} color={COLORS.warning} />
                <Text style={[styles.destTitle, { fontSize: scaledFont(15, prefs) }]}>
                  {routeOutcome.status === 'invalid_location'
                    ? gpsPermission === 'denied'
                      ? 'GPS Permission Denied'
                      : 'Location Needed for Routing'
                    : routeOutcome.status === 'outside_coverage'
                    ? 'Outside Mapped Coverage'
                    : 'No Verified Safe Route Available'}
                </Text>
              </View>
              <Text style={styles.subText}>{routeOutcome.reason}</Text>
              <View style={styles.rowGap}>
                <TouchableOpacity style={styles.primaryBtn} onPress={requestDeviceGps}>
                  <Text style={styles.primaryBtnText}>Try Device GPS</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.secondaryBtn}
                  onPress={() => setShowManualPicker(true)}
                >
                  <Text style={styles.secondaryBtnText}>Choose Manual Pin</Text>
                </TouchableOpacity>
              </View>
            </SectionCard>
          )}

          {/* Separate Optional AI Hazard Interpretation Card */}
          <SectionCard accessibilityPrefs={prefs} style={{ gap: 8 }}>
            <View style={styles.rowBetween}>
              <Text style={[styles.sectionTitle, { fontSize: scaledFont(14, prefs) }]}>
                Optional AI Safety Interpretation
              </Text>
              <TouchableOpacity
                style={styles.secondaryBtn}
                onPress={refreshAiInterpretation}
                disabled={isLoadingAi}
              >
                {isLoadingAi ? (
                  <ActivityIndicator size="small" color={COLORS.navy900} />
                ) : (
                  <Text style={styles.secondaryBtnText}>Generate Summary</Text>
                )}
              </TouchableOpacity>
            </View>
            {aiInterpretation ? (
              <View style={{ gap: 6 }}>
                <Badge
                  label={
                    aiInterpretation.mode === 'ai_backend'
                      ? `AI ASSESSMENT • ${aiInterpretation.providerLabel}`
                      : aiInterpretation.providerLabel
                  }
                  color={COLORS.violet}
                  bg={COLORS.violetBg}
                />
                <Text style={styles.subText}>{aiInterpretation.summary}</Text>
                {aiInterpretation.precautions.map((p, idx) => (
                  <Text key={idx} style={styles.reasonLine}>
                    • {p}
                  </Text>
                ))}
                <Text style={styles.aiDisclaimer}>{aiInterpretation.disclaimer}</Text>
              </View>
            ) : (
              <Text style={styles.subText}>
                Routing above is 100% deterministic. Tap &quot;Generate Summary&quot; to request an optional contextual precautionary summary (clearly distinguished from official agency advisories).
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
  content: { padding: SPACING.md, paddingBottom: 36, gap: 12 },
  contentWide: { maxWidth: 1360, width: '100%', alignSelf: 'center', padding: SPACING.lg },
  recalcAlert: {
    backgroundColor: COLORS.danger,
    borderRadius: RADIUS.md,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  recalcTitle: { color: '#FFFFFF', fontSize: 12, fontWeight: '900' },
  recalcSub: { color: '#FEE2E2', fontSize: 12, marginTop: 1 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' },
  rowGap: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  sectionTitle: { fontWeight: '800', color: COLORS.textPrimary },
  demoTriggerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.violet,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
  },
  demoTriggerText: { color: '#FFFFFF', fontSize: 11, fontWeight: '800' },
  pill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surfaceMuted,
  },
  pillText: { fontSize: 12, fontWeight: '600', color: COLORS.textSecondary },
  guidanceText: { fontSize: 12, color: COLORS.textSecondary, fontStyle: 'italic' },
  split: { gap: 12 },
  splitWide: { flexDirection: 'row', alignItems: 'flex-start' },
  toolbar: { flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 },
  layerChip: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  layerChipOn: { backgroundColor: COLORS.navy900, borderColor: COLORS.navy900 },
  layerText: { fontSize: 11, fontWeight: '700', color: COLORS.textSecondary },
  toolBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.sm,
  },
  toolBtnText: { fontSize: 11, fontWeight: '700', color: COLORS.navy900 },
  pickerNote: { fontSize: 12, fontWeight: '700', color: COLORS.navy900 },
  pickerGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pickerItem: {
    flexBasis: '48%',
    flexGrow: 1,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    padding: 8,
  },
  pickerTitle: { fontSize: 12, fontWeight: '700', color: COLORS.textPrimary },
  pickerCoord: { fontSize: 11, color: COLORS.textMuted },
  destTitle: { fontWeight: '900', color: COLORS.textPrimary },
  subText: { fontSize: 12, color: COLORS.textSecondary, lineHeight: 18 },
  capText: { fontSize: 12, fontWeight: '800', color: COLORS.navy800 },
  metricsRow: { flexDirection: 'row', gap: 8 },
  metricBox: {
    flex: 1,
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: RADIUS.md,
    padding: 9,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  metricVal: { fontSize: 15, fontWeight: '900', color: COLORS.navy900 },
  metricLbl: { fontSize: 10, color: COLORS.textSecondary, fontWeight: '700' },
  resetLink: { fontSize: 12, fontWeight: '700', color: COLORS.info },
  reasonBox: {
    backgroundColor: COLORS.infoBg,
    borderColor: COLORS.infoBorder,
    borderWidth: 1,
    borderRadius: RADIUS.md,
    padding: 10,
    gap: 4,
  },
  reasonHeading: { fontSize: 12, fontWeight: '800', color: COLORS.navy900 },
  reasonLine: { fontSize: 12, color: COLORS.textPrimary, lineHeight: 17 },
  uncertBox: {
    backgroundColor: COLORS.warningBg,
    borderColor: COLORS.warningBorder,
    borderWidth: 1,
    borderRadius: RADIUS.md,
    padding: 10,
    gap: 4,
  },
  uncertHeading: { fontSize: 12, fontWeight: '800', color: '#92400E' },
  uncertLine: { fontSize: 12, color: '#78350F', lineHeight: 17 },
  primaryBtn: {
    backgroundColor: COLORS.safe,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: RADIUS.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  primaryBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  secondaryBtn: {
    backgroundColor: COLORS.navy100,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: { color: COLORS.navy900, fontSize: 12, fontWeight: '800' },
  aiDisclaimer: { fontSize: 11, color: COLORS.textMuted, fontStyle: 'italic' },
});
