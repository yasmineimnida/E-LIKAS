import React from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Badge, SectionCard } from '../../components/CommonUI';
import { useELikas } from '../../context/ELikasContext';
import { callEmergencyNumber } from '../../services/notificationAndSmsService';
import {
  COLORS,
  DISASTER_META,
  fontSize,
  RADIUS,
  SHELTER_STATUS_META,
  SPACING,
} from '../../theme/tokens';

export const CivilianSheltersTab: React.FC<{ onNavigateToMap: () => void }> = ({
  onNavigateToMap,
}) => {
  const { width } = useWindowDimensions();
  const isWide = width >= 900;
  const {
    profile,
    activeDisasterType,
    calculatedRoute,
    setPreferredCenterId,
  } = useELikas();

  const acc = profile.accessibilityMode;
  const alternatives = calculatedRoute?.alternatives ?? [];

  return (
    <ScrollView
      style={styles.page}
      contentContainerStyle={[styles.content, isWide && styles.contentWide]}
    >
      <SectionCard accessibilityMode={acc} style={{ gap: 6 }}>
        <View style={styles.rowBetween}>
          <Text style={[styles.headerTitle, { fontSize: fontSize(17, acc) }]}>
            Nearest Verified Safe Zones — Camarines Norte
          </Text>
          <Badge
            label={`Filter: ${DISASTER_META[activeDisasterType].label}`}
            color={DISASTER_META[activeDisasterType].color}
            bg={DISASTER_META[activeDisasterType].bg}
          />
        </View>
        <Text style={[styles.headerSub, { fontSize: fontSize(12, acc) }]}>
          AI Geo-Mapping automatically filters out FULL, CLOSED, DAMAGED, and disaster-unsuitable shelters, prioritizing PWD/medical centers matching your profile.
        </Text>
      </SectionCard>

      <View style={[styles.listGrid, isWide && styles.listGridWide]}>
        {alternatives.map((alt) => {
          const { center, eligible, exclusionReason } = alt;
          const statusMeta = SHELTER_STATUS_META[center.status];
          const isBest = calculatedRoute?.targetCenter.id === center.id;
          const pct = Math.round((center.currentOccupancy / center.capacity) * 100);

          return (
            <SectionCard
              key={center.id}
              accessibilityMode={acc}
              style={{
                ...(isWide ? { width: '48.8%' } : {}),
                borderColor: isBest
                  ? COLORS.safe
                  : !eligible
                  ? COLORS.border
                  : COLORS.borderStrong,
                borderWidth: isBest ? 2 : 1,
                opacity: eligible ? 1 : 0.78,
                gap: 10,
              }}
            >
              <View style={styles.rowBetween}>
                <View style={styles.rowGap}>
                  <Badge
                    label={statusMeta.label}
                    color={statusMeta.color}
                    bg={statusMeta.bg}
                  />
                  {isBest && (
                    <Badge
                      label="★ AI RECOMMENDED"
                      color="#FFFFFF"
                      bg={COLORS.safe}
                    />
                  )}
                </View>
                <Text style={styles.elevBadge}>▲ {center.elevationMeters}m</Text>
              </View>

              <View>
                <Text style={[styles.name, { fontSize: fontSize(16, acc) }]}>
                  {center.name}
                </Text>
                <Text style={[styles.addr, { fontSize: fontSize(12, acc) }]}>
                  {center.address} • {center.municipality}
                </Text>
              </View>

              {/* Occupancy Progress */}
              <View style={{ gap: 4 }}>
                <View style={styles.rowBetween}>
                  <Text style={styles.metaText}>
                    Occupancy: {center.currentOccupancy} / {center.capacity} ({pct}%)
                  </Text>
                  <Text style={styles.metaText}>
                    {alt.routeDistanceKm
                      ? `${alt.routeDistanceKm} km road`
                      : `${alt.straightLineKm.toFixed(1)} km straight`}
                  </Text>
                </View>
                <View style={styles.track}>
                  <View
                    style={[
                      styles.fill,
                      {
                        width: `${Math.min(100, pct)}%`,
                        backgroundColor:
                          pct >= 95
                            ? COLORS.danger
                            : pct >= 75
                            ? COLORS.warning
                            : COLORS.safe,
                      },
                    ]}
                  />
                </View>
              </View>

              {/* Equipped Disaster Chips */}
              <View style={styles.chipWrap}>
                {center.equippedFor.map((d) => (
                  <View
                    key={d}
                    style={[
                      styles.miniChip,
                      d === activeDisasterType && {
                        backgroundColor: DISASTER_META[d].bg,
                        borderColor: DISASTER_META[d].color,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.miniChipText,
                        d === activeDisasterType && {
                          color: DISASTER_META[d].color,
                          fontWeight: '800',
                        },
                      ]}
                    >
                      {DISASTER_META[d].label}
                    </Text>
                  </View>
                ))}
              </View>

              {/* Accessibility Amenities */}
              <View style={styles.amenitiesRow}>
                {center.accessibility.pwdRamp && (
                  <Text style={styles.amenity}>♿ PWD Ramp</Text>
                )}
                {center.accessibility.medicalStation && (
                  <Text style={styles.amenity}>✚ Medical Desk</Text>
                )}
                {center.accessibility.prenatalCare && (
                  <Text style={styles.amenity}>♥ Prenatal</Text>
                )}
                {center.accessibility.elderlyPriority && (
                  <Text style={styles.amenity}>★ Senior Priority</Text>
                )}
                {center.accessibility.backupPower && (
                  <Text style={styles.amenity}>⚡ Generator</Text>
                )}
              </View>

              {!eligible && exclusionReason && (
                <View style={styles.exclBox}>
                  <Ionicons name="close-circle" size={16} color={COLORS.danger} />
                  <Text style={styles.exclText}>
                    AI Filtered Out: {exclusionReason}
                  </Text>
                </View>
              )}

              {eligible && (
                <View style={styles.rowGap}>
                  <TouchableOpacity
                    style={[
                      styles.routeBtn,
                      isBest && { backgroundColor: COLORS.navy900 },
                    ]}
                    onPress={() => {
                      setPreferredCenterId(center.id);
                      onNavigateToMap();
                    }}
                  >
                    <Ionicons name="navigate" size={15} color="#FFFFFF" />
                    <Text style={styles.routeBtnText}>
                      {isBest
                        ? `Active AI Route (Safety ${alt.safetyScore}/100)`
                        : `Route Here (Safety ${alt.safetyScore}/100)`}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.callBtn}
                    onPress={() => callEmergencyNumber(center.contactNumber)}
                  >
                    <Ionicons name="call" size={16} color={COLORS.navy900} />
                  </TouchableOpacity>
                </View>
              )}
            </SectionCard>
          );
        })}
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: SPACING.md, paddingBottom: 32, gap: 12 },
  contentWide: {
    maxWidth: 1300,
    width: '100%',
    alignSelf: 'center',
    padding: SPACING.lg,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    flexWrap: 'wrap',
  },
  rowGap: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  headerTitle: { fontWeight: '900', color: COLORS.textPrimary },
  headerSub: { color: COLORS.textSecondary, lineHeight: 18 },
  listGrid: { gap: 12 },
  listGridWide: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  elevBadge: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.safe,
    backgroundColor: COLORS.safeBg,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.pill,
  },
  name: { fontWeight: '800', color: COLORS.textPrimary },
  addr: { color: COLORS.textSecondary, marginTop: 2 },
  metaText: { fontSize: 12, fontWeight: '700', color: COLORS.textSecondary },
  track: {
    height: 7,
    backgroundColor: COLORS.border,
    borderRadius: RADIUS.pill,
    overflow: 'hidden',
  },
  fill: { height: '100%', borderRadius: RADIUS.pill },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  miniChip: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  miniChipText: { fontSize: 11, color: COLORS.textSecondary, fontWeight: '600' },
  amenitiesRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  amenity: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.violet,
    backgroundColor: COLORS.violetBg,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: RADIUS.sm,
  },
  exclBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.dangerBg,
    padding: 8,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.dangerBorder,
  },
  exclText: { fontSize: 12, color: COLORS.danger, fontWeight: '700', flex: 1 },
  routeBtn: {
    flex: 1,
    backgroundColor: COLORS.safe,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: RADIUS.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  routeBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  callBtn: {
    backgroundColor: COLORS.navy100,
    padding: 10,
    borderRadius: RADIUS.md,
  },
});
