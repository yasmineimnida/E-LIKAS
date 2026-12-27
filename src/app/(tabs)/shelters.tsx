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
 * Screen 8: Evacuation Center Locator
 * Searchable, filterable by disaster type and accessibility, displays exact
 * "Capacity information unavailable" when live capacity is unknown, and links
 * to Evacuation Center Details and Turn-by-Turn Navigation.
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
    >
      <SectionCard accessibilityPrefs={prefs} style={{ gap: 10 }}>
        <Text style={[styles.title, { fontSize: scaledFont(17, prefs) }]}>
          Evacuation Center Locator
        </Text>
        <TextInput
          style={styles.input}
          value={search}
          onChangeText={setSearch}
          placeholder="Search shelter name, barangay, or municipality..."
        />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
          {DISASTER_FILTERS.map((f) => {
            const active = f === disasterFilter;
            return (
              <TouchableOpacity
                key={f}
                style={[styles.pill, active && styles.pillOn]}
                onPress={() => setDisasterFilter(f)}
              >
                <Text style={[styles.pillText, active && { color: '#FFFFFF' }]}>
                  {f === 'all' ? 'All Disasters' : DISASTER_META[f].label}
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
            size={18}
            color={COLORS.violet}
          />
          <Text style={styles.pwdToggleText}>Show PWD wheelchair-ramp shelters only</Text>
        </TouchableOpacity>
      </SectionCard>

      {filteredCenters.length === 0 ? (
        <SectionCard style={{ alignItems: 'center', paddingVertical: 26, gap: 6 }}>
          <Ionicons name="business-outline" size={28} color={COLORS.textMuted} />
          <Text style={styles.emptyTitle}>No Evacuation Centers Found</Text>
          <Text style={styles.subText}>
            {centers.length === 0
              ? 'No live shelter records are currently loaded. Configure your backend or switch to Isolated Demonstration Mode in Settings.'
              : 'Adjust your search or disaster filter.'}
          </Text>
        </SectionCard>
      ) : (
        <View style={[styles.grid, isWide && styles.gridWide]}>
          {filteredCenters.map(({ center, distanceKm }) => {
            const st = SHELTER_STATUS_META[center.operationalStatus];
            const isRec = activeRoute?.targetCenter.id === center.id;
            const capText = formatCapacityDisplay(center);
            const estWalk =
              distanceKm !== null ? Math.max(2, Math.round((distanceKm / 4.2) * 60)) : null;

            return (
              <SectionCard
                key={center.id}
                accessibilityPrefs={prefs}
                style={{
                  ...(isWide ? { width: '48.8%' } : {}),
                  borderColor: isRec ? COLORS.safe : COLORS.border,
                  borderWidth: isRec ? 2 : 1,
                  gap: 8,
                }}
              >
                <View style={styles.rowBetween}>
                  <View style={styles.rowGap}>
                    <Badge label={st.label} color={st.color} bg={st.bg} />
                    {isRec && (
                      <Badge label="★ SAFEST ROUTE" color="#FFFFFF" bg={COLORS.safe} />
                    )}
                    {center.provenance.dataOrigin === 'demonstration' && (
                      <Badge label="DEMO" color={COLORS.violet} bg={COLORS.violetBg} />
                    )}
                  </View>
                  <Text style={styles.elev}>▲ {center.elevationMeters}m</Text>
                </View>

                <Text style={[styles.centerName, { fontSize: scaledFont(15, prefs) }]}>
                  {center.name}
                </Text>
                <Text style={styles.subText}>
                  {center.address}
                </Text>

                <Text style={styles.capLine}>{capText}</Text>

                {distanceKm !== null && (
                  <Text style={styles.metaText}>
                    Approx. {distanceKm.toFixed(1)} km straight-line • Est. ~{estWalk} min walk
                  </Text>
                )}

                <View style={styles.rowGap}>
                  {center.equippedFor.map((d) => (
                    <Badge
                      key={d}
                      label={DISASTER_META[d].label}
                      color={DISASTER_META[d].color}
                      bg={DISASTER_META[d].bg}
                    />
                  ))}
                </View>

                <View style={styles.rowGap}>
                  <TouchableOpacity
                    style={[styles.primaryBtn, { flex: 1 }]}
                    onPress={() =>
                      router.push({
                        pathname: '/center/[id]',
                        params: { id: center.id },
                      })
                    }
                  >
                    <Text style={styles.primaryBtnText}>View Details</Text>
                  </TouchableOpacity>
                  {center.operationalStatus === 'open' && (
                    <TouchableOpacity
                      style={[styles.navBtn, { flex: 1 }]}
                      onPress={() => {
                        if (disasterFilter !== 'all') {
                          setActiveDisasterType(disasterFilter);
                        }
                        setPreferredCenterId(center.id);
                        router.push('/navigation');
                      }}
                    >
                      <Ionicons name="navigate" size={14} color="#FFFFFF" />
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
  content: { padding: SPACING.md, paddingBottom: 36, gap: 12 },
  contentWide: { maxWidth: 1200, width: '100%', alignSelf: 'center', padding: SPACING.lg },
  title: { fontWeight: '900', color: COLORS.textPrimary },
  input: {
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  pill: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surfaceMuted,
  },
  pillOn: { backgroundColor: COLORS.navy900, borderColor: COLORS.navy900 },
  pillText: { fontSize: 11, fontWeight: '700', color: COLORS.textSecondary },
  pwdToggle: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  pwdToggleText: { fontSize: 12, fontWeight: '700', color: COLORS.violet },
  emptyTitle: { fontSize: 15, fontWeight: '800', color: COLORS.textPrimary },
  subText: { fontSize: 12, color: COLORS.textSecondary, lineHeight: 17 },
  grid: { gap: 12 },
  gridWide: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' },
  rowGap: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  elev: { fontSize: 11, fontWeight: '800', color: COLORS.safe },
  centerName: { fontWeight: '800', color: COLORS.textPrimary },
  capLine: { fontSize: 12, fontWeight: '800', color: COLORS.navy800 },
  metaText: { fontSize: 11, color: COLORS.textMuted },
  primaryBtn: {
    backgroundColor: COLORS.navy900,
    paddingVertical: 10,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navBtn: {
    backgroundColor: COLORS.safe,
    paddingVertical: 10,
    borderRadius: RADIUS.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  primaryBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
});
