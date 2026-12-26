import React, { useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ELikasMap } from '../../components/ELikasMap';
import { Badge, SectionCard } from '../../components/CommonUI';
import { useELikas } from '../../context/ELikasContext';
import { SIMULATED_LOCATIONS_PRESETS } from '../../data/camarinesNorteData';
import {
  COLORS,
  DISASTER_META,
  EVAC_STATUS_META,
  fontSize,
  RADIUS,
  SPACING,
} from '../../theme/tokens';
import { DisasterType, MapLayerVisibility } from '../../types/models';

const DISASTER_OPTIONS: DisasterType[] = [
  'flood',
  'typhoon',
  'storm_surge',
  'earthquake',
  'fire',
  'heat',
];

const LAYER_CHIPS: Array<{ key: keyof MapLayerVisibility; label: string }> = [
  { key: 'hazards', label: 'Hazard Zones' },
  { key: 'terrain', label: 'Terrain / Elev' },
  { key: 'roads', label: 'Roads' },
  { key: 'centers', label: 'Safe Zones' },
  { key: 'route', label: 'AI Route' },
];

export const CivilianMapTab: React.FC = () => {
  const { width } = useWindowDimensions();
  const isWide = width >= 960;
  const {
    profile,
    roadNodes,
    roadSegments,
    hazards,
    centers,
    checkIns,
    activeDisasterType,
    setActiveDisasterType,
    preferredCenterId,
    setPreferredCenterId,
    calculatedRoute,
    lastRecalculationReason,
    mapLayers,
    toggleMapLayer,
    isOfflineMode,
    requestLiveGps,
    setSimulatedLocation,
    markCivilianSafe,
    sendSosNeedAssistance,
    broadcastLocationToFamily,
  } = useELikas();

  const [showPresets, setShowPresets] = useState(false);
  const acc = profile.accessibilityMode;
  const disasterMeta = DISASTER_META[activeDisasterType];
  const statusMeta = EVAC_STATUS_META[profile.evacuationStatus];

  return (
    <ScrollView
      style={styles.page}
      contentContainerStyle={[styles.content, isWide && styles.contentWide]}
    >
      {/* Dynamic Recalculation Alert Strip */}
      {lastRecalculationReason && (
        <View style={styles.recalcBanner}>
          <Ionicons name="git-branch" size={18} color="#92400E" />
          <Text style={[styles.recalcText, { fontSize: fontSize(12, acc) }]}>
            {lastRecalculationReason}
          </Text>
        </View>
      )}

      {/* Active Disaster Context Switcher */}
      <SectionCard accessibilityMode={acc} style={{ padding: 12, gap: 8 }}>
        <View style={styles.rowBetween}>
          <View style={styles.rowGap}>
            <Ionicons name="sparkles" size={17} color={COLORS.info} />
            <Text style={[styles.sectionTitle, { fontSize: fontSize(13, acc) }]}>
              AI Geo-Mapping Disaster Context
            </Text>
          </View>
          <Badge
            label={statusMeta.label}
            color={statusMeta.color}
            bg={statusMeta.bg}
            large={acc}
          />
        </View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 8 }}
        >
          {DISASTER_OPTIONS.map((type) => {
            const meta = DISASTER_META[type];
            const active = type === activeDisasterType;
            return (
              <TouchableOpacity
                key={type}
                style={[
                  styles.disasterPill,
                  active && { backgroundColor: meta.color, borderColor: meta.color },
                ]}
                onPress={() => {
                  setPreferredCenterId(null);
                  setActiveDisasterType(type);
                }}
              >
                <Text
                  style={[
                    styles.disasterPillText,
                    { fontSize: fontSize(12, acc) },
                    active && { color: '#FFFFFF', fontWeight: '800' },
                  ]}
                >
                  {meta.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
        <Text style={[styles.guidanceLine, { fontSize: fontSize(12, acc) }]}>
          AI Strategy: {disasterMeta.guidance}
        </Text>
      </SectionCard>

      {/* Main Responsive Split: Map Left + AI Guidance Right on wide screens */}
      <View style={[styles.mainSplit, isWide && styles.mainSplitWide]}>
        <View style={{ flex: isWide ? 1.35 : undefined, gap: 10 }}>
          {/* Layer Toggles & GPS Controls */}
          <View style={styles.toolbarRow}>
            <View style={styles.layerWrap}>
              {LAYER_CHIPS.map((chip) => {
                const on = mapLayers[chip.key];
                return (
                  <TouchableOpacity
                    key={chip.key}
                    style={[styles.layerChip, on && styles.layerChipOn]}
                    onPress={() => toggleMapLayer(chip.key)}
                  >
                    <Text
                      style={[
                        styles.layerChipText,
                        on && { color: '#FFFFFF' },
                      ]}
                    >
                      {chip.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            <View style={styles.rowGap}>
              <TouchableOpacity style={styles.gpsBtn} onPress={requestLiveGps}>
                <Ionicons name="locate" size={14} color={COLORS.info} />
                <Text style={styles.gpsBtnText}>Live GPS</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.gpsBtn}
                onPress={() => setShowPresets((v) => !v)}
              >
                <Ionicons name="pin" size={14} color={COLORS.navy800} />
                <Text style={styles.gpsBtnText}>Simulate Brgy</Text>
              </TouchableOpacity>
            </View>
          </View>

          {showPresets && (
            <SectionCard style={{ padding: 10, gap: 6 }}>
              <Text style={styles.presetHeader}>
                Tap a Camarines Norte Barangay (or tap anywhere on the map) to test live AI routing:
              </Text>
              <View style={styles.presetGrid}>
                {SIMULATED_LOCATIONS_PRESETS.map((p) => (
                  <TouchableOpacity
                    key={p.label}
                    style={styles.presetItem}
                    onPress={() => {
                      setSimulatedLocation(
                        { lat: p.lat, lng: p.lng },
                        p.barangay,
                        p.municipality
                      );
                      setShowPresets(false);
                    }}
                  >
                    <Text style={styles.presetTitle}>{p.label}</Text>
                    <Text style={styles.presetSub}>{p.description}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </SectionCard>
          )}

          {/* OpenStreetMap + Leaflet Interactive Map */}
          <ELikasMap
            role="civilian"
            userLocation={profile.lastLocation}
            roadNodes={roadNodes}
            roadSegments={roadSegments}
            hazards={hazards}
            centers={centers}
            calculatedRoute={calculatedRoute}
            checkIns={checkIns}
            layers={mapLayers}
            isOfflineMode={isOfflineMode}
            height={isWide ? 520 : 350}
            onSelectCenter={(centerId) => setPreferredCenterId(centerId)}
            onMapClickLocation={(pt) => setSimulatedLocation(pt)}
          />

          <Text style={styles.mapHint}>
            Tip: Tap any evacuation center pin to reroute, or tap anywhere on the Camarines Norte map to test GPS position updates.
          </Text>
        </View>

        {/* Right Column: AI Recommended Safe Zone + Turn-by-Turn + Quick Actions */}
        <View style={{ flex: isWide ? 1 : undefined, gap: 12 }}>
          {calculatedRoute ? (
            <SectionCard accessibilityMode={acc} style={{ gap: 12 }}>
              <View style={styles.rowBetween}>
                <Badge
                  label={
                    calculatedRoute.computedOffline
                      ? 'ON-DEVICE OFFLINE AI ROUTE'
                      : 'AI RECOMMENDED SAFE ZONE'
                  }
                  color={COLORS.safe}
                  bg={COLORS.safeBg}
                  large={acc}
                />
                {preferredCenterId && (
                  <TouchableOpacity onPress={() => setPreferredCenterId(null)}>
                    <Text style={styles.resetAutoText}>Reset to AI Best</Text>
                  </TouchableOpacity>
                )}
              </View>

              <View>
                <Text style={[styles.centerTitle, { fontSize: fontSize(18, acc) }]}>
                  {calculatedRoute.targetCenter.name}
                </Text>
                <Text style={[styles.centerAddr, { fontSize: fontSize(12, acc) }]}>
                  {calculatedRoute.targetCenter.address} • Elev{' '}
                  {calculatedRoute.targetCenter.elevationMeters}m
                </Text>
              </View>

              {/* Key Route Metrics Grid */}
              <View style={styles.metricsRow}>
                <View style={styles.metricBox}>
                  <Text style={styles.metricVal}>
                    {calculatedRoute.totalDistanceKm} km
                  </Text>
                  <Text style={styles.metricLbl}>Safe Distance</Text>
                </View>
                <View style={styles.metricBox}>
                  <Text style={styles.metricVal}>
                    {calculatedRoute.estimatedWalkMinutes} min
                  </Text>
                  <Text style={styles.metricLbl}>
                    Walk ({calculatedRoute.estimatedVehicleMinutes}m drive)
                  </Text>
                </View>
                <View style={[styles.metricBox, { backgroundColor: COLORS.safeBg }]}>
                  <Text style={[styles.metricVal, { color: COLORS.safe }]}>
                    {calculatedRoute.safetyScore}/100
                  </Text>
                  <Text style={styles.metricLbl}>AI Safety Score</Text>
                </View>
              </View>

              {/* Live Capacity Bar */}
              <View style={{ gap: 4 }}>
                <View style={styles.rowBetween}>
                  <Text style={[styles.capLabel, { fontSize: fontSize(12, acc) }]}>
                    Live Shelter Occupancy
                  </Text>
                  <Text style={[styles.capValue, { fontSize: fontSize(12, acc) }]}>
                    {calculatedRoute.targetCenter.currentOccupancy} /{' '}
                    {calculatedRoute.targetCenter.capacity} evacuees
                  </Text>
                </View>
                <View style={styles.progressTrack}>
                  <View
                    style={[
                      styles.progressFill,
                      {
                        width: `${Math.min(
                          100,
                          Math.round(
                            (calculatedRoute.targetCenter.currentOccupancy /
                              calculatedRoute.targetCenter.capacity) *
                              100
                          )
                        )}%`,
                      },
                    ]}
                  />
                </View>
              </View>

              {/* Transparent AI Geo-Mapping Explanation */}
              <View style={styles.aiBox}>
                <View style={styles.rowGap}>
                  <Ionicons name="analytics" size={16} color={COLORS.navy800} />
                  <Text style={[styles.aiBoxTitle, { fontSize: fontSize(13, acc) }]}>
                    Why AI Chose This Evacuation Path
                  </Text>
                </View>
                {calculatedRoute.aiReasoning.map((reason, idx) => (
                  <View key={idx} style={styles.bulletRow}>
                    <Ionicons
                      name="checkmark-circle"
                      size={15}
                      color={COLORS.safe}
                      style={{ marginTop: 2 }}
                    />
                    <Text
                      style={[
                        styles.bulletText,
                        { fontSize: fontSize(12, acc) },
                      ]}
                    >
                      {reason}
                    </Text>
                  </View>
                ))}
              </View>

              {/* Turn-by-Turn Guided Road Steps */}
              <View style={{ gap: 6 }}>
                <Text style={[styles.stepsHeading, { fontSize: fontSize(13, acc) }]}>
                  Guided Evacuation Route ({calculatedRoute.steps.length} segment
                  {calculatedRoute.steps.length === 1 ? '' : 's'})
                </Text>
                {calculatedRoute.steps.map((step, i) => (
                  <View key={step.segmentId + i} style={styles.stepRow}>
                    <View style={styles.stepNum}>
                      <Text style={styles.stepNumText}>{i + 1}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text
                        style={[
                          styles.stepRoad,
                          { fontSize: fontSize(13, acc) },
                        ]}
                      >
                        {step.roadName}
                      </Text>
                      <Text
                        style={[
                          styles.stepSub,
                          { fontSize: fontSize(11, acc) },
                        ]}
                      >
                        {step.fromLabel} → {step.toLabel} • {step.distanceKm} km (
                        {step.elevationChangeM >= 0 ? '+' : ''}
                        {step.elevationChangeM}m elev)
                      </Text>
                      {step.cautionNote && (
                        <Text style={styles.stepCaution}>
                          ⚠ {step.cautionNote}
                        </Text>
                      )}
                    </View>
                  </View>
                ))}
              </View>

              {/* Feature 10 & Feature 7 Quick Action Buttons */}
              <View style={styles.actionStack}>
                <TouchableOpacity
                  style={[styles.safeBtn, acc && { paddingVertical: 18 }]}
                  onPress={() =>
                    markCivilianSafe(calculatedRoute.targetCenter.id)
                  }
                >
                  <Ionicons name="checkmark-done-circle" size={20} color="#FFFFFF" />
                  <Text
                    style={[
                      styles.actionBtnText,
                      { fontSize: fontSize(14, acc) },
                    ]}
                  >
                    Mark as Safe (Arrived at Shelter)
                  </Text>
                </TouchableOpacity>

                <View style={styles.rowGap}>
                  <TouchableOpacity
                    style={[styles.shareBtn, { flex: 1 }]}
                    onPress={() => broadcastLocationToFamily()}
                  >
                    <Ionicons name="share-social" size={16} color={COLORS.info} />
                    <Text style={[styles.shareBtnText, { fontSize: fontSize(12, acc) }]}>
                      Share GPS to Family
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.sosBtn, { flex: 1 }]}
                    onPress={() =>
                      sendSosNeedAssistance(
                        `Requesting immediate evacuation assistance near ${profile.barangay}, ${profile.municipality}.`
                      )
                    }
                  >
                    <Ionicons name="medkit" size={16} color="#FFFFFF" />
                    <Text style={[styles.actionBtnText, { fontSize: fontSize(12, acc) }]}>
                      SOS / Need Rescue
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            </SectionCard>
          ) : (
            <SectionCard style={{ gap: 10 }}>
              <Text style={[styles.centerTitle, { color: COLORS.danger }]}>
                No Unobstructed Route Currently Available
              </Text>
              <Text style={styles.centerAddr}>
                All connecting Camarines Norte road segments to open certified shelters are marked impassable. Tap SOS immediately to dispatch PDRRMO rescue.
              </Text>
              <TouchableOpacity
                style={styles.sosBtn}
                onPress={() =>
                  sendSosNeedAssistance(
                    'URGENT: Trapped — all evacuation routes blocked.'
                  )
                }
              >
                <Ionicons name="alert-circle" size={18} color="#FFFFFF" />
                <Text style={styles.actionBtnText}>Dispatch Immediate Rescue SOS</Text>
              </TouchableOpacity>
            </SectionCard>
          )}
        </View>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  content: {
    padding: SPACING.md,
    paddingBottom: 32,
    gap: 12,
  },
  contentWide: {
    maxWidth: 1400,
    width: '100%',
    alignSelf: 'center',
    padding: SPACING.lg,
  },
  recalcBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.warningBg,
    borderColor: COLORS.warning,
    borderWidth: 1.5,
    borderRadius: RADIUS.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  recalcText: {
    flex: 1,
    color: '#78350F',
    fontWeight: '700',
    lineHeight: 18,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  rowGap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sectionTitle: {
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  disasterPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  disasterPillText: {
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  guidanceLine: {
    color: COLORS.textSecondary,
    fontStyle: 'italic',
  },
  mainSplit: {
    gap: 14,
  },
  mainSplitWide: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  toolbarRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  layerWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  layerChip: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  layerChipOn: {
    backgroundColor: COLORS.navy900,
    borderColor: COLORS.navy900,
  },
  layerChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  gpsBtn: {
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
  gpsBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.navy900,
  },
  presetHeader: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.navy900,
  },
  presetGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  presetItem: {
    flexBasis: '48%',
    flexGrow: 1,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    padding: 8,
  },
  presetTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  presetSub: {
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  mapHint: {
    fontSize: 11,
    color: COLORS.textMuted,
    textAlign: 'center',
  },
  resetAutoText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.info,
  },
  centerTitle: {
    fontWeight: '900',
    color: COLORS.textPrimary,
  },
  centerAddr: {
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  metricsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  metricBox: {
    flex: 1,
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: RADIUS.md,
    padding: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  metricVal: {
    fontSize: 16,
    fontWeight: '900',
    color: COLORS.navy900,
  },
  metricLbl: {
    fontSize: 10,
    color: COLORS.textSecondary,
    fontWeight: '600',
    marginTop: 2,
    textAlign: 'center',
  },
  capLabel: {
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  capValue: {
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  progressTrack: {
    height: 8,
    backgroundColor: COLORS.border,
    borderRadius: RADIUS.pill,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: COLORS.safe,
    borderRadius: RADIUS.pill,
  },
  aiBox: {
    backgroundColor: COLORS.infoBg,
    borderRadius: RADIUS.md,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.infoBorder,
    gap: 6,
  },
  aiBoxTitle: {
    fontWeight: '800',
    color: COLORS.navy900,
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
  },
  bulletText: {
    flex: 1,
    color: COLORS.textPrimary,
    lineHeight: 17,
  },
  stepsHeading: {
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  stepRow: {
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
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: COLORS.navy900,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNumText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
  stepRoad: {
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  stepSub: {
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  stepCaution: {
    color: COLORS.warning,
    fontSize: 11,
    fontWeight: '700',
    marginTop: 2,
  },
  actionStack: {
    gap: 8,
    marginTop: 4,
  },
  safeBtn: {
    backgroundColor: COLORS.safe,
    paddingVertical: 14,
    paddingHorizontal: 14,
    borderRadius: RADIUS.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  shareBtn: {
    backgroundColor: COLORS.infoBg,
    borderWidth: 1.5,
    borderColor: COLORS.info,
    paddingVertical: 11,
    paddingHorizontal: 10,
    borderRadius: RADIUS.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  shareBtnText: {
    color: COLORS.info,
    fontWeight: '800',
  },
  sosBtn: {
    backgroundColor: COLORS.danger,
    paddingVertical: 11,
    paddingHorizontal: 10,
    borderRadius: RADIUS.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  actionBtnText: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
});
