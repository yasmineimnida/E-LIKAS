import React, { useMemo, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Badge, SafetyDisclaimerCard, SectionCard } from '../../components/CommonUI';
import { useELikas } from '../../context/ELikasContext';
import { haversineDistanceKm } from '../../engine/aiRoutingEngine';
import {
  COLORS,
  DISASTER_META,
  formatCapacityDisplay,
  RADIUS,
  scaledFont,
  SHELTER_STATUS_META,
  SPACING,
  touchMinHeight,
} from '../../theme/tokens';
import type { DisasterType } from '../../types/models';

const DISASTER_FILTERS: ('all' | DisasterType)[] = [
  'all',
  'flood',
  'typhoon',
  'storm_surge',
  'earthquake',
  'fire',
  'heat',
];

/**
 * Screen 8: Shelters Locator
 * Searchable and filterable by disaster type and wheelchair accessibility,
 * always showing exact "Capacity information unavailable" when live figures are absent.
 */
export default function EvacuationCenterLocatorScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isWide = width >= 900;
  const {
    profile,
    centers,
    currentLocation,
    activeRoute,
    setPreferredCenterId,
    setActiveDisasterType,
  } = useELikas();

  const [search, setSearch] = useState('');
  const [disasterFilter, setDisasterFilter] = useState<'all' | DisasterType>('all');
  const [pwdOnly, setPwdOnly] = useState(false);

  const prefs = profile.accessibilityPrefs;
  const minH = touchMinHeight(prefs);
  const activeCenterId = activeRoute?.targetCenter.id ?? null;

  const filteredCenters = useMemo(() => {
    const q = search.trim().toLowerCase();
    return centers
      .filter((c) => {
        if (disasterFilter !== 'all' && !c.equippedFor.includes(disasterFilter)) {
          return false;
        }
        if (pwdOnly && !c.accessibility.pwdRamp) return false;
        if (q) {
          return (
            c.name.toLowerCase().includes(q) ||
            c.municipality.toLowerCase().includes(q) ||
            c.barangay.toLowerCase().includes(q) ||
            c.address.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .map((c) => ({
        center: c,
        distanceKm: currentLocation ? haversineDistanceKm(currentLocation, c) : null,
      }))
      .sort((a, b) => {
        const aRec = activeCenterId === a.center.id ? 0 : 1;
        const bRec = activeCenterId === b.center.id ? 0 : 1;
        if (aRec !== bRec) return aRec - bRec;
        const aOpen = a.center.operationalStatus === 'open' ? 0 : 1;
        const bOpen = b.center.operationalStatus === 'open' ? 0 : 1;
        if (aOpen !== bOpen) return aOpen - bOpen;
        return (a.distanceKm ?? 999) - (b.distanceKm ?? 999);
      });
  }, [centers, disasterFilter, pwdOnly, search, currentLocation, activeCenterId]);

  return (
    <ScrollView
      style={styles.page}
      contentContainerStyle={[styles.content, isWide && styles.contentWide]}
      showsVerticalScrollIndicator={false}
    >
      <SectionCard accessibilityPrefs={prefs} style={{ gap: 12, padding: 16 }}>
        <View style={styles.searchWrap}>
          <Ionicons name="search-outline" size={18} color={COLORS.textMuted} />
          <TextInput
            style={styles.input}
            value={search}
            onChangeText={setSearch}
            placeholder="Search shelter, barangay, or town"
            placeholderTextColor={COLORS.textMuted}
          />
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 8 }}
        >
          {DISASTER_FILTERS.map((f) => {
            const active = f === disasterFilter;
            return (
              <TouchableOpacity
                key={f}
                style={[styles.pill, active && styles.pillOn]}
                onPress={() => setDisasterFilter(f)}
              >
                <Text style={[styles.pillText, active && styles.pillTextOn]}>
                  {f === 'all' ? 'All types' : DISASTER_META[f].label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <TouchableOpacity
          style={styles.pwdToggle}
          onPress={() => setPwdOnly((v) => !v)}
        >
          <Ionicons
            name={pwdOnly ? 'checkbox' : 'square-outline'}
            size={20}
            color={COLORS.primary}
          />
          <Text style={styles.pwdToggleText}>Wheelchair-accessible ramps only</Text>
        </TouchableOpacity>
      </SectionCard>

      {filteredCenters.length === 0 ? (
        <SectionCard style={styles.emptyCard}>
          <Ionicons name="business-outline" size={28} color={COLORS.textMuted} />
          <Text style={styles.emptyTitle}>No shelters found</Text>
          <Text style={[styles.subText, { textAlign: 'center', maxWidth: 340 }]}>
            {centers.length === 0
              ? 'No shelter listings are loaded right now. Check back when connected or open Settings to explore sample data.'
              : 'Try clearing your search or choosing a different disaster filter.'}
          </Text>
        </SectionCard>
      ) : (
        <View style={[styles.grid, isWide && styles.gridWide]}>
          {filteredCenters.map(({ center, distanceKm }) => {
            const st = SHELTER_STATUS_META[center.operationalStatus];
            const isRec = activeCenterId === center.id;
            const capText = formatCapacityDisplay(center);
            const estWalk =
              distanceKm !== null ? Math.max(2, Math.round((distanceKm / 4.2) * 60)) : null;

            return (
              <SectionCard
                key={center.id}
                accessibilityPrefs={prefs}
                style={{
                  ...(isWide ? { width: '48.8%' } : {}),
                  borderColor: isRec ? COLORS.primary : COLORS.border,
                  borderWidth: isRec ? 1.5 : 1,
                  gap: 10,
                }}
              >
                <View style={styles.rowBetween}>
                  <View style={styles.rowGap}>
                    <Badge label={st.label} color={st.color} bg={st.bg} />
                    {isRec && (
                      <Badge
                        label="Safest route"
                        color={COLORS.primaryDark}
                        bg={COLORS.primarySoft}
                      />
                    )}
                  </View>
                  <Text style={styles.elev}>Elev {center.elevationMeters} m</Text>
                </View>

                <View style={{ gap: 3 }}>
                  <Text style={[styles.centerName, { fontSize: scaledFont(17, prefs) }]}>
                    {center.name}
                  </Text>
                  <Text style={styles.subText}>{center.address}</Text>
                </View>

                <Text style={styles.capLine}>{capText}</Text>

                <Text style={styles.metaText}>
                  {distanceKm !== null
                    ? `${distanceKm.toFixed(1)} km away · ~${estWalk} min walk · `
                    : ''}
                  Equipped for {center.equippedFor.map((d) => DISASTER_META[d].label).join(', ')}
                </Text>

                <View style={styles.rowGap}>
                  <TouchableOpacity
                    style={[styles.secondaryBtn, { flex: 1, minHeight: minH }]}
                    onPress={() =>
                      router.push({
                        pathname: '/center/[id]',
                        params: { id: center.id },
                      })
                    }
                  >
                    <Text style={styles.secondaryBtnText}>Details</Text>
                  </TouchableOpacity>
                  {center.operationalStatus === 'open' && (
                    <TouchableOpacity
                      style={[styles.primaryBtn, { flex: 1, minHeight: minH }]}
                      onPress={() => {
                        if (disasterFilter !== 'all') {
                          setActiveDisasterType(disasterFilter);
                        }
                        setPreferredCenterId(center.id);
                        router.push('/navigation');
                      }}
                    >
                      <Ionicons name="navigate-outline" size={16} color="#FFFFFF" />
                      <Text style={styles.primaryBtnText}>Directions</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </SectionCard>
            );
          })}
        </View>
      )}

      <SafetyDisclaimerCard accessibilityPrefs={prefs} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: SPACING.lg, paddingBottom: 36, gap: 14 },
  contentWide: { maxWidth: 1160, width: '100%', alignSelf: 'center', padding: SPACING.xxl },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 48,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 14,
  },
  input: {
    flex: 1,
    fontSize: 15,
    color: COLORS.textPrimary,
    paddingVertical: 10,
  },
  pill: {
    minHeight: 38,
    paddingHorizontal: 13,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surface,
    justifyContent: 'center',
  },
  pillOn: { backgroundColor: COLORS.primaryDark, borderColor: COLORS.primaryDark },
  pillText: { fontSize: 13, fontWeight: '600', color: COLORS.textSecondary },
  pillTextOn: { color: '#FFFFFF' },
  pwdToggle: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 36 },
  pwdToggleText: { fontSize: 13, fontWeight: '600', color: COLORS.textPrimary },
  emptyCard: { alignItems: 'center', paddingVertical: 32, gap: 8 },
  emptyTitle: { fontSize: 15, fontWeight: '700', color: COLORS.textPrimary },
  subText: { fontSize: 13, color: COLORS.textSecondary, lineHeight: 19 },
  grid: { gap: 12 },
  gridWide: { flexDirection: 'row', flexWrap: 'wrap', gap: 16 },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    flexWrap: 'wrap',
  },
  rowGap: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  elev: { fontSize: 12, fontWeight: '600', color: COLORS.primary },
  centerName: { fontWeight: '700', color: COLORS.textPrimary },
  capLine: { fontSize: 13, fontWeight: '600', color: COLORS.textPrimary },
  metaText: { fontSize: 12, color: COLORS.textMuted, lineHeight: 18 },
  primaryBtn: {
    backgroundColor: COLORS.primaryDark,
    borderRadius: RADIUS.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 14,
  },
  primaryBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '600' },
  secondaryBtn: {
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  secondaryBtnText: { color: COLORS.textPrimary, fontSize: 14, fontWeight: '600' },
});
