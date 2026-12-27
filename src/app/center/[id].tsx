import React from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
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

/**
 * Screen 9: Shelter Details
 */
export default function EvacuationCenterDetailsScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { centers, currentLocation, profile, setPreferredCenterId } = useELikas();

  const prefs = profile.accessibilityPrefs;
  const minH = touchMinHeight(prefs);
  const center = centers.find((c) => c.id === id);

  if (!center) {
    return (
      <View style={styles.emptyWrap}>
        <Text style={styles.emptyTitle}>Shelter record not found</Text>
        <TouchableOpacity style={[styles.primaryBtn, { minHeight: minH }]} onPress={() => router.back()}>
          <Text style={styles.btnText}>Go back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const st = SHELTER_STATUS_META[center.operationalStatus];
  const distKm = currentLocation ? haversineDistanceKm(currentLocation, center) : null;
  const estWalk = distKm !== null ? Math.max(2, Math.round((distKm / 4.2) * 60)) : null;

  const accessItems = [
    { label: 'Wheelchair ramp', ok: center.accessibility.pwdRamp },
    { label: 'Medical station', ok: center.accessibility.medicalStation },
    { label: 'Prenatal support', ok: center.accessibility.prenatalCare },
    { label: 'Elderly priority area', ok: center.accessibility.elderlyPriority },
    { label: 'Backup power', ok: center.accessibility.backupPower },
    { label: 'Clean water', ok: center.accessibility.cleanWater },
  ];

  return (
    <ScrollView
      style={styles.page}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <SectionCard accessibilityPrefs={prefs} style={{ gap: 14 }}>
        <View style={styles.rowBetween}>
          <Badge label={st.label} color={st.color} bg={st.bg} large={prefs.largeText} />
          <Text style={styles.elevText}>Elevation {center.elevationMeters} m</Text>
        </View>

        <View style={{ gap: 4 }}>
          <Text style={[styles.title, { fontSize: scaledFont(22, prefs) }]}>
            {center.name}
          </Text>
          <Text style={styles.subText}>
            {center.address} · {center.barangay}, {center.municipality}
          </Text>
          {distKm !== null && (
            <Text style={styles.distText}>
              {distKm.toFixed(1)} km straight-line · ~{estWalk} min walk
            </Text>
          )}
        </View>

        <View style={styles.infoBlock}>
          <Text style={styles.blockHeading}>Capacity &amp; verification</Text>
          <Text style={styles.capText}>{formatCapacityDisplay(center)}</Text>
          <Text style={styles.metaText}>
            Last verified:{' '}
            {center.lastVerifiedAt
              ? new Date(center.lastVerifiedAt).toLocaleString()
              : 'Unavailable'}
            {' · '}Source: {center.provenance.sourceName}
          </Text>
        </View>

        <View style={styles.infoBlock}>
          <Text style={styles.blockHeading}>Supported hazards</Text>
          <Text style={styles.subText}>
            {center.equippedFor.map((d) => DISASTER_META[d].label).join(' · ')}
          </Text>
        </View>

        <View style={styles.infoBlock}>
          <Text style={styles.blockHeading}>Accessibility &amp; amenities</Text>
          <View style={styles.accessGrid}>
            {accessItems.map((item) => (
              <View key={item.label} style={styles.accessRow}>
                <Ionicons
                  name={item.ok ? 'checkmark-circle-outline' : 'remove-circle-outline'}
                  size={17}
                  color={item.ok ? COLORS.primary : COLORS.textMuted}
                />
                <Text
                  style={[
                    styles.accessLabel,
                    !item.ok && { color: COLORS.textMuted },
                  ]}
                >
                  {item.label}
                </Text>
              </View>
            ))}
          </View>
        </View>

        {center.facilities.length > 0 && (
          <View style={styles.infoBlock}>
            <Text style={styles.blockHeading}>Facilities</Text>
            <Text style={styles.subText}>{center.facilities.join(' · ')}</Text>
            {center.notes && <Text style={styles.metaText}>{center.notes}</Text>}
          </View>
        )}

        <View style={styles.ctaRow}>
          {center.operationalStatus === 'open' && (
            <TouchableOpacity
              style={[styles.primaryBtn, { flex: 1, minHeight: minH }]}
              onPress={() => {
                setPreferredCenterId(center.id);
                router.push('/navigation');
              }}
            >
              <Ionicons name="navigate-outline" size={18} color="#FFFFFF" />
              <Text style={styles.btnText}>Get directions</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity
            style={[styles.secondaryBtn, { flex: 1, minHeight: minH }]}
            onPress={() =>
              router.push({ pathname: '/mark-safe', params: { centerId: center.id } })
            }
          >
            <Ionicons name="checkmark-circle-outline" size={18} color={COLORS.primaryDark} />
            <Text style={styles.secondaryBtnText}>I&apos;m safe here</Text>
          </TouchableOpacity>
        </View>
      </SectionCard>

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
    maxWidth: 780,
    width: '100%',
    alignSelf: 'center',
  },
  emptyWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14, padding: 24 },
  emptyTitle: { fontSize: 17, fontWeight: '700', color: COLORS.textPrimary },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  elevText: { fontSize: 13, fontWeight: '600', color: COLORS.primary },
  title: { fontWeight: '800', color: COLORS.textPrimary, letterSpacing: -0.4 },
  subText: { fontSize: 14, color: COLORS.textSecondary, lineHeight: 20 },
  distText: { fontSize: 13, fontWeight: '600', color: COLORS.primaryDark, marginTop: 2 },
  metaText: { fontSize: 12, color: COLORS.textMuted, lineHeight: 17 },
  infoBlock: {
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: RADIUS.md,
    padding: 14,
    gap: 6,
  },
  blockHeading: { fontSize: 13, fontWeight: '700', color: COLORS.textPrimary },
  capText: { fontSize: 15, fontWeight: '700', color: COLORS.textPrimary },
  accessGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 2 },
  accessRow: { flexDirection: 'row', alignItems: 'center', gap: 6, minWidth: 150 },
  accessLabel: { fontSize: 13, color: COLORS.textPrimary },
  ctaRow: { flexDirection: 'row', gap: 10, flexWrap: 'wrap', marginTop: 4 },
  primaryBtn: {
    backgroundColor: COLORS.primaryDark,
    paddingHorizontal: 16,
    borderRadius: RADIUS.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  secondaryBtn: {
    backgroundColor: COLORS.primarySoft,
    paddingHorizontal: 16,
    borderRadius: RADIUS.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  btnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '600' },
  secondaryBtnText: { color: COLORS.primaryDark, fontSize: 15, fontWeight: '600' },
});
