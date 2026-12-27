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
} from '../../theme/tokens';

/**
 * Screen 9: Evacuation Center Details
 * Shows address, distance & travel estimate (when location known), facilities,
 * accessibility attributes, supported disasters, last verified operational status,
 * honest capacity or "Capacity information unavailable", and navigation / Mark as Safe links.
 */
export default function EvacuationCenterDetailsScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { centers, currentLocation, profile, setPreferredCenterId } = useELikas();

  const prefs = profile.accessibilityPrefs;
  const center = centers.find((c) => c.id === id);

  if (!center) {
    return (
      <View style={styles.emptyWrap}>
        <Text style={styles.emptyTitle}>Evacuation center record not found.</Text>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Text style={styles.btnText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const st = SHELTER_STATUS_META[center.operationalStatus];
  const distKm = currentLocation ? haversineDistanceKm(currentLocation, center) : null;
  const estWalk = distKm !== null ? Math.max(2, Math.round((distKm / 4.2) * 60)) : null;

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <SectionCard accessibilityPrefs={prefs} style={{ gap: 10 }}>
        <View style={styles.rowGap}>
          <Badge label={st.label} color={st.color} bg={st.bg} large={prefs.largeText} />
          {center.provenance.dataOrigin === 'demonstration' && (
            <Badge label="DEMONSTRATION DATA" color={COLORS.violet} bg={COLORS.violetBg} />
          )}
          <Badge
            label={`Elevation ${center.elevationMeters}m`}
            color={COLORS.safe}
            bg={COLORS.safeBg}
          />
        </View>

        <Text style={[styles.title, { fontSize: scaledFont(20, prefs) }]}>
          {center.name}
        </Text>
        <Text style={styles.subText}>
          {center.address} ({center.barangay}, {center.municipality})
        </Text>
        <Text style={styles.metaText}>
          Coordinates: {center.lat.toFixed(5)}, {center.lng.toFixed(5)}
        </Text>

        {distKm !== null && (
          <View style={styles.metricStrip}>
            <Text style={styles.metricText}>
              Straight-line distance: {distKm.toFixed(2)} km • Est. walk: ~{estWalk} min
            </Text>
          </View>
        )}

        <View style={styles.infoBlock}>
          <Text style={styles.blockHeading}>Capacity &amp; Operational Verification</Text>
          <Text style={styles.capText}>{formatCapacityDisplay(center)}</Text>
          <Text style={styles.metaText}>
            Last verified status:{' '}
            {center.lastVerifiedAt
              ? new Date(center.lastVerifiedAt).toLocaleString()
              : 'Timestamp unavailable'}
            {'\n'}Source: {center.provenance.sourceName}
          </Text>
        </View>

        <View style={styles.infoBlock}>
          <Text style={styles.blockHeading}>Supported Disaster Types</Text>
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
        </View>

        <View style={styles.infoBlock}>
          <Text style={styles.blockHeading}>Accessibility Features</Text>
          <Text style={styles.subText}>
            • Wheelchair / PWD Ramp: {center.accessibility.pwdRamp ? 'Yes' : 'Not listed'}
            {'\n'}• Medical / First-Aid Station: {center.accessibility.medicalStation ? 'Yes' : 'Not listed'}
            {'\n'}• Prenatal / Maternal Support: {center.accessibility.prenatalCare ? 'Yes' : 'Not listed'}
            {'\n'}• Elderly Priority Area: {center.accessibility.elderlyPriority ? 'Yes' : 'Not listed'}
            {'\n'}• Backup Power: {center.accessibility.backupPower ? 'Yes' : 'Not listed'}
            {'\n'}• Clean Water: {center.accessibility.cleanWater ? 'Yes' : 'Not listed'}
          </Text>
        </View>

        <View style={styles.infoBlock}>
          <Text style={styles.blockHeading}>Available Facilities</Text>
          <Text style={styles.subText}>{center.facilities.join(' • ')}</Text>
          {center.notes && <Text style={styles.metaText}>{center.notes}</Text>}
        </View>

        <View style={styles.rowGap}>
          {center.operationalStatus === 'open' && (
            <TouchableOpacity
              style={[styles.primaryBtn, { flex: 1 }]}
              onPress={() => {
                setPreferredCenterId(center.id);
                router.push('/navigation');
              }}
            >
              <Ionicons name="navigate" size={18} color="#FFFFFF" />
              <Text style={styles.btnText}>Navigate to This Shelter</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity
            style={[styles.safeBtn, { flex: 1 }]}
            onPress={() =>
              router.push({ pathname: '/mark-safe', params: { centerId: center.id } })
            }
          >
            <Ionicons name="checkmark-done-circle" size={18} color="#FFFFFF" />
            <Text style={styles.btnText}>Mark as Safe Here</Text>
          </TouchableOpacity>
        </View>
      </SectionCard>

      <SafetyDisclaimerCard accessibilityPrefs={prefs} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: SPACING.md, paddingBottom: 40, gap: 12, maxWidth: 820, width: '100%', alignSelf: 'center' },
  emptyWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24 },
  emptyTitle: { fontSize: 16, fontWeight: '800', color: COLORS.textPrimary },
  backBtn: { backgroundColor: COLORS.navy900, paddingHorizontal: 16, paddingVertical: 10, borderRadius: RADIUS.md },
  rowGap: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  title: { fontWeight: '900', color: COLORS.textPrimary },
  subText: { fontSize: 13, color: COLORS.textSecondary, lineHeight: 19 },
  metaText: { fontSize: 11, color: COLORS.textMuted, lineHeight: 16 },
  metricStrip: {
    backgroundColor: COLORS.infoBg,
    borderColor: COLORS.infoBorder,
    borderWidth: 1,
    borderRadius: RADIUS.sm,
    padding: 10,
  },
  metricText: { fontSize: 12, fontWeight: '800', color: COLORS.navy900 },
  infoBlock: {
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: RADIUS.md,
    padding: 11,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 5,
  },
  blockHeading: { fontSize: 12, fontWeight: '800', color: COLORS.navy900 },
  capText: { fontSize: 14, fontWeight: '900', color: COLORS.textPrimary },
  primaryBtn: {
    backgroundColor: COLORS.navy900,
    paddingVertical: 13,
    borderRadius: RADIUS.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  safeBtn: {
    backgroundColor: COLORS.safe,
    paddingVertical: 13,
    borderRadius: RADIUS.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  btnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
});
