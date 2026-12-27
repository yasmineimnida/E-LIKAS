import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  COLORS,
  DISASTER_META,
  RADIUS,
  scaledFont,
  SEVERITY_META,
  touchMinHeight,
} from '../theme/tokens';
import type { AccessibilityPreferences } from '../types/models';
import { ELikasMap } from './ELikasMap';
import { ELikasMap3D } from './ELikasMap3D';
import type { ELikasMapProps } from './mapTypes';
import {
  buildPrepared3DScene,
  type HazardVolume3D,
} from './map3d/scene3dEngine';

export interface InteractiveHazardMapProps extends ELikasMapProps {
  accessibilityPrefs?: AccessibilityPreferences;
  defaultMode?: '3d' | '2d';
  showAccessibleHazardList?: boolean;
}

function formatRadius(meters: number): string {
  if (!Number.isFinite(meters) || meters <= 0) return 'Unspecified';
  if (meters >= 1000) return `${(meters / 1000).toFixed(2)} km`;
  return `${Math.round(meters)} m`;
}

function formatIsoShort(iso: string | null): string {
  if (!iso) return 'Not set';
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return 'Not set';
  return new Date(ms).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
}

/**
 * Unified 3D / 2D Interactive Hazard Map used across Map and Directions.
 * - Defaults to interactive 3D elevation relief with raised hazard volumes & clipped road highlights.
 * - Provides a compact 3D | 2D switch preserving the full Leaflet / offline 2D map (including tap-to-pick origin).
 * - Renders a concise legend, honest elevation/sample disclaimers, tappable Hazard Inspector,
 *   and an accessible Active Hazards list below the viewport.
 */
export const InteractiveHazardMap: React.FC<InteractiveHazardMapProps> = ({
  userLocation,
  userLocationLabel,
  roadNodes,
  roadSegments,
  hazards,
  centers,
  calculatedRoute,
  layers,
  isOffline,
  isDemoMode,
  height = 370,
  onSelectCenter,
  onMapClickLocation,
  accessibilityPrefs,
  defaultMode = '3d',
  showAccessibleHazardList = true,
}) => {
  const [viewMode, setViewMode] = useState<'3d' | '2d'>(defaultMode);
  const [selectedHazardId, setSelectedHazardId] = useState<string | null>(null);

  const preparedScene = useMemo(
    () =>
      buildPrepared3DScene({
        userLocation,
        userLocationLabel,
        roadNodes,
        roadSegments,
        hazards,
        centers,
        calculatedRoute,
        layers,
      }),
    [
      userLocation,
      userLocationLabel,
      roadNodes,
      roadSegments,
      hazards,
      centers,
      calculatedRoute,
      layers,
    ]
  );

  const activeSelectedHazard: HazardVolume3D | null = useMemo(() => {
    if (!selectedHazardId) return null;
    return preparedScene.hazardVolumes.find((h) => h.id === selectedHazardId) ?? null;
  }, [preparedScene.hazardVolumes, selectedHazardId]);

  const minTouch = touchMinHeight(accessibilityPrefs);

  const handleToggleHazard = (id: string) => {
    setSelectedHazardId((prev) => (prev === id ? null : id));
  };

  return (
    <View style={styles.container}>
      {/* Map Viewport with Compact Floating 3D / 2D Switch */}
      <View style={styles.viewportCard}>
        <View style={styles.viewportInner}>
          {viewMode === '3d' ? (
            <ELikasMap3D
              userLocation={userLocation}
              userLocationLabel={userLocationLabel}
              roadNodes={roadNodes}
              roadSegments={roadSegments}
              hazards={hazards}
              centers={centers}
              calculatedRoute={calculatedRoute}
              layers={layers}
              isOffline={isOffline}
              isDemoMode={isDemoMode}
              height={height}
              selectedHazardId={activeSelectedHazard?.id ?? null}
              onSelectHazard={handleToggleHazard}
              onSelectCenter={onSelectCenter}
              preparedScene={preparedScene}
            />
          ) : (
            <ELikasMap
              userLocation={userLocation}
              userLocationLabel={userLocationLabel}
              roadNodes={roadNodes}
              roadSegments={roadSegments}
              hazards={hazards}
              centers={centers}
              calculatedRoute={calculatedRoute}
              layers={layers}
              isOffline={isOffline}
              isDemoMode={isDemoMode}
              height={height}
              onSelectCenter={onSelectCenter}
              onMapClickLocation={onMapClickLocation}
            />
          )}

          {/* Compact 3D | 2D Segmented Switch (top-left) */}
          <View style={styles.modeSwitch} accessibilityRole="tablist">
            <TouchableOpacity
              style={[styles.modeBtn, viewMode === '3d' && styles.modeBtnActive]}
              onPress={() => setViewMode('3d')}
              accessibilityRole="tab"
              accessibilityState={{ selected: viewMode === '3d' }}
              accessibilityLabel="3D elevation hazard map"
            >
              <Text
                style={[
                  styles.modeBtnText,
                  viewMode === '3d' && styles.modeBtnTextActive,
                ]}
              >
                3D
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.modeBtn, viewMode === '2d' && styles.modeBtnActive]}
              onPress={() => setViewMode('2d')}
              accessibilityRole="tab"
              accessibilityState={{ selected: viewMode === '2d' }}
              accessibilityLabel="2D interactive map"
            >
              <Text
                style={[
                  styles.modeBtnText,
                  viewMode === '2d' && styles.modeBtnTextActive,
                ]}
              >
                2D
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Concise Legend + Honest Elevation Disclosure */}
        <View style={styles.metaBar}>
          <View style={styles.legendRow}>
            <View style={styles.legendItem}>
              <View style={[styles.legendSwatch, { backgroundColor: '#DC2626' }]} />
              <Text style={styles.legendText}>Critical</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendSwatch, { backgroundColor: '#EA580C' }]} />
              <Text style={styles.legendText}>High</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendSwatch, { backgroundColor: '#D97706' }]} />
              <Text style={styles.legendText}>Moderate</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendSwatch, { backgroundColor: '#CA8A04' }]} />
              <Text style={styles.legendText}>Advisory</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={styles.legendHazardRoad} />
              <Text style={styles.legendText}>Road in hazard</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={styles.legendRouteLine} />
              <Text style={styles.legendText}>Planned route</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: COLORS.primary }]} />
              <Text style={styles.legendText}>Shelter</Text>
            </View>
          </View>

          <Text style={styles.disclosureText}>
            {viewMode === '3d'
              ? "Approximate terrain. Hazard heights don't show water depth."
              : onMapClickLocation
              ? '2D map — tap to place a planning pin.'
              : '2D map view.'}
          </Text>
        </View>
      </View>

      {/* Tappable Hazard Inspector Card */}
      {activeSelectedHazard && (
        <View
          style={[
            styles.inspectorCard,
            accessibilityPrefs?.highContrast && styles.highContrastCard,
          ]}
        >
          <View style={styles.inspectorHeader}>
            <View style={styles.inspectorTitleWrap}>
              <View style={styles.inspectorTagRow}>
                <View
                  style={[
                    styles.sevPill,
                    {
                      backgroundColor: SEVERITY_META[activeSelectedHazard.severity].bg,
                      borderColor: SEVERITY_META[activeSelectedHazard.severity].border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.sevPillText,
                      { color: SEVERITY_META[activeSelectedHazard.severity].color },
                    ]}
                  >
                    {SEVERITY_META[activeSelectedHazard.severity].label}
                  </Text>
                </View>
                <Text style={styles.typeLabel}>
                  {DISASTER_META[activeSelectedHazard.type].label}
                </Text>
                {activeSelectedHazard.isSampleData && (
                  <Text style={styles.sampleInline}>· Sample</Text>
                )}
              </View>

              <Text
                style={[
                  styles.inspectorTitle,
                  { fontSize: scaledFont(16, accessibilityPrefs) },
                ]}
              >
                {activeSelectedHazard.name}
              </Text>
            </View>

            <TouchableOpacity
              style={styles.closeBtn}
              onPress={() => setSelectedHazardId(null)}
              accessibilityRole="button"
              accessibilityLabel="Close hazard details"
            >
              <Ionicons name="close" size={20} color={COLORS.textSecondary} />
            </TouchableOpacity>
          </View>

          {/* Route Impact Callout */}
          <View
            style={[
              styles.impactBanner,
              activeSelectedHazard.intersectsActiveRoute
                ? styles.impactDanger
                : styles.impactSafe,
            ]}
          >
            <Ionicons
              name={
                activeSelectedHazard.intersectsActiveRoute
                  ? 'alert-circle-outline'
                  : 'shield-checkmark-outline'
              }
              size={17}
              color={
                activeSelectedHazard.intersectsActiveRoute
                  ? COLORS.danger
                  : COLORS.primaryDark
              }
            />
            <Text
              style={[
                styles.impactText,
                {
                  color: activeSelectedHazard.intersectsActiveRoute
                    ? '#991B1B'
                    : COLORS.primaryDark,
                },
              ]}
            >
              {activeSelectedHazard.routeImpactSummary}
            </Text>
          </View>

          {/* Key Facts */}
          <View style={styles.factsGrid}>
            <View style={styles.factItem}>
              <Text style={styles.factLabel}>Affected area</Text>
              <Text style={styles.factValue}>{activeSelectedHazard.affectedArea}</Text>
            </View>
            <View style={styles.factItemSmall}>
              <Text style={styles.factLabel}>Radius</Text>
              <Text style={styles.factValue}>
                {formatRadius(activeSelectedHazard.radiusMeters)}
              </Text>
            </View>
            <View style={styles.factItemSmall}>
              <Text style={styles.factLabel}>Roads in zone</Text>
              <Text style={styles.factValue}>
                {activeSelectedHazard.impactedRoadCount}
              </Text>
            </View>
          </View>

          <Text
            style={[
              styles.inspectorBody,
              { fontSize: scaledFont(13, accessibilityPrefs) },
            ]}
          >
            {activeSelectedHazard.description}
          </Text>

          {activeSelectedHazard.precautionaryActions.length > 0 && (
            <View style={styles.precautionBox}>
              <Text style={styles.precautionHead}>Precautions</Text>
              {activeSelectedHazard.precautionaryActions.map((act, idx) => (
                <Text
                  key={idx}
                  style={[
                    styles.precautionLine,
                    { fontSize: scaledFont(13, accessibilityPrefs) },
                  ]}
                >
                  • {act}
                </Text>
              ))}
            </View>
          )}

          <Text style={styles.sourceFooter}>
            Source: {activeSelectedHazard.sourceName} · Issued{' '}
            {formatIsoShort(activeSelectedHazard.issuedAt)}
            {activeSelectedHazard.expiresAt
              ? ` · Valid until ${formatIsoShort(activeSelectedHazard.expiresAt)}`
              : ''}
          </Text>
        </View>
      )}

      {/* Accessible Active Hazards List (keyboard / screen-reader / quick-inspect companion) */}
      {showAccessibleHazardList && (
        <View style={styles.listSection}>
          <View style={styles.listHeader}>
            <Text
              style={[
                styles.listTitle,
                { fontSize: scaledFont(14, accessibilityPrefs) },
              ]}
            >
              Active hazards ({preparedScene.hazardVolumes.length})
            </Text>
            {preparedScene.hazardVolumes.length > 0 && (
              <Text style={styles.listHint}>Tap to inspect</Text>
            )}
          </View>

          {preparedScene.hazardVolumes.length === 0 ? (
            <Text style={styles.emptyHazardsText}>
              No active hazard alerts loaded — check official PAGASA and PHIVOLCS bulletins before evacuating.
            </Text>
          ) : (
            <View style={styles.listRows}>
              {preparedScene.hazardVolumes.map((hz) => {
                const isSelected = activeSelectedHazard?.id === hz.id;
                const sevMeta = SEVERITY_META[hz.severity];
                return (
                  <TouchableOpacity
                    key={hz.id}
                    style={[
                      styles.hazardRow,
                      { minHeight: Math.max(48, minTouch - 2) },
                      isSelected && styles.hazardRowSelected,
                    ]}
                    onPress={() => handleToggleHazard(hz.id)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: isSelected }}
                    accessibilityLabel={`Inspect ${hz.name}, ${sevMeta.label}, radius ${formatRadius(hz.radiusMeters)}`}
                  >
                    <View
                      style={[
                        styles.hazardRowDot,
                        { backgroundColor: hz.strokeColor },
                      ]}
                    >
                      <Text style={styles.hazardRowSym}>{hz.symbol}</Text>
                    </View>

                    <View style={styles.hazardRowBody}>
                      <Text
                        style={[
                          styles.hazardRowName,
                          { fontSize: scaledFont(14, accessibilityPrefs) },
                        ]}
                        numberOfLines={2}
                      >
                        {hz.name}
                      </Text>
                      <Text style={styles.hazardRowMeta}>
                        {DISASTER_META[hz.type].label} · {formatRadius(hz.radiusMeters)} ·{' '}
                        {hz.intersectsActiveRoute
                          ? `Crosses ~${hz.routeOverlapMeters} m of route`
                          : calculatedRoute
                          ? 'Route avoids zone'
                          : `${hz.impactedRoadCount} road${hz.impactedRoadCount === 1 ? '' : 's'} affected`}
                      </Text>
                    </View>

                    <Ionicons
                      name={isSelected ? 'chevron-up' : 'chevron-down'}
                      size={18}
                      color={COLORS.textMuted}
                    />
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    gap: 12,
  },
  viewportCard: {
    borderRadius: RADIUS.lg,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  viewportInner: {
    position: 'relative',
  },
  modeSwitch: {
    position: 'absolute',
    top: 10,
    left: 10,
    flexDirection: 'row',
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
    borderRadius: RADIUS.pill,
    padding: 3,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    shadowColor: '#0F1B2D',
    shadowOpacity: 0.08,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  modeBtn: {
    minWidth: 42,
    minHeight: 34,
    paddingHorizontal: 12,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeBtnActive: {
    backgroundColor: COLORS.primaryDark,
  },
  modeBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  modeBtnTextActive: {
    color: '#FFFFFF',
  },
  metaBar: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 6,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  legendRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 12,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  legendSwatch: {
    width: 10,
    height: 10,
    borderRadius: 3,
  },
  legendHazardRoad: {
    width: 14,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#DC2626',
  },
  legendRouteLine: {
    width: 14,
    height: 4,
    borderRadius: 2,
    backgroundColor: COLORS.primary,
  },
  legendDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
  },
  legendText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  disclosureText: {
    fontSize: 12,
    color: COLORS.textMuted,
    lineHeight: 17,
  },
  inspectorCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    padding: 16,
    gap: 12,
  },
  highContrastCard: {
    borderWidth: 2,
    borderColor: COLORS.textPrimary,
  },
  inspectorHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  inspectorTitleWrap: {
    flex: 1,
    gap: 5,
  },
  inspectorTagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  sevPill: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
  },
  sevPillText: {
    fontSize: 12,
    fontWeight: '700',
  },
  typeLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  sampleInline: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  inspectorTitle: {
    fontWeight: '800',
    color: COLORS.textPrimary,
    lineHeight: 22,
  },
  closeBtn: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.surfaceMuted,
  },
  impactBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    padding: 11,
    borderRadius: RADIUS.md,
  },
  impactDanger: {
    backgroundColor: COLORS.dangerBg,
  },
  impactSafe: {
    backgroundColor: COLORS.safeBg,
  },
  impactText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 18,
  },
  factsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  factItem: {
    flexGrow: 2,
    flexBasis: '54%',
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: RADIUS.sm,
    padding: 10,
    gap: 2,
  },
  factItemSmall: {
    flexGrow: 1,
    flexBasis: '20%',
    minWidth: 88,
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: RADIUS.sm,
    padding: 10,
    gap: 2,
  },
  factLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  factValue: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  inspectorBody: {
    color: COLORS.textSecondary,
    lineHeight: 19,
  },
  precautionBox: {
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: RADIUS.md,
    padding: 12,
    gap: 4,
  },
  precautionHead: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  precautionLine: {
    color: COLORS.textSecondary,
    lineHeight: 19,
  },
  sourceFooter: {
    fontSize: 12,
    color: COLORS.textMuted,
    lineHeight: 17,
  },
  listSection: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    gap: 10,
  },
  listHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  listTitle: {
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  listHint: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  emptyHazardsText: {
    fontSize: 13,
    color: COLORS.textSecondary,
    lineHeight: 19,
  },
  listRows: {
    gap: 8,
  },
  hazardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 11,
    paddingVertical: 10,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  hazardRowSelected: {
    backgroundColor: COLORS.primarySoft,
    borderColor: COLORS.primary,
  },
  hazardRowDot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hazardRowSym: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  hazardRowBody: {
    flex: 1,
    gap: 2,
  },
  hazardRowName: {
    fontWeight: '700',
    color: COLORS.textPrimary,
    lineHeight: 19,
  },
  hazardRowMeta: {
    fontSize: 12,
    color: COLORS.textSecondary,
    lineHeight: 17,
  },
});
