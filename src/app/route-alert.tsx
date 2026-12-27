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
import { Badge, SectionCard } from '../components/CommonUI';
import { useELikas } from '../context/ELikasContext';
import { COLORS, RADIUS, scaledFont, SPACING } from '../theme/tokens';

/**
 * Screen 11: Route Recalculation Alert
 * Explains explicitly WHY the previous active route was flagged (new hazard
 * intersection, verified road closure, or missing coverage), shows whether the
 * original destination was preserved or explicitly changed, or displays clear
 * uncertainty when no safe alternative exists.
 */
export default function RouteRecalculationAlertScreen() {
  const router = useRouter();
  const { profile, routeChangeAssessment, acknowledgeRouteChange } = useELikas();
  const prefs = profile.accessibilityPrefs;

  if (!routeChangeAssessment || routeChangeAssessment.status === 'unchanged') {
    return (
      <View style={styles.emptyWrap}>
        <Ionicons name="checkmark-circle" size={44} color={COLORS.safe} />
        <Text style={styles.emptyTitle}>No Active Route Recalculation Warnings</Text>
        <Text style={styles.subText}>
          Your active route is not currently flagged against loaded hazards or road updates.
        </Text>
        <TouchableOpacity style={styles.primaryBtn} onPress={() => router.back()}>
          <Text style={styles.btnText}>Return to Navigation</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const {
    status,
    reasons,
    previousDestinationName,
    newDestinationName,
    destinationChangedExplicitly,
    previousRoute,
    newRoute,
    uncertaintyWarning,
  } = routeChangeAssessment;

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <SectionCard
        accessibilityPrefs={prefs}
        style={{ borderColor: COLORS.danger, borderWidth: 2, gap: 12 }}
      >
        <View style={styles.rowGap}>
          <Ionicons name="warning" size={26} color={COLORS.danger} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.title, { fontSize: scaledFont(18, prefs) }]}>
              {status === 'no_safe_alternative'
                ? 'Previous Route Unsafe — No Confirmed Alternative'
                : destinationChangedExplicitly
                ? 'Destination Changed for Your Safety'
                : 'Alternative Route Calculated (Same Destination)'}
            </Text>
            <Text style={styles.metaText}>
              Evaluated at {new Date(routeChangeAssessment.evaluatedAt).toLocaleTimeString()}
            </Text>
          </View>
        </View>

        <View style={styles.reasonBox}>
          <Text style={styles.boxHead}>Why Previous Route Was Flagged</Text>
          {reasons.map((r, i) => (
            <Text key={i} style={styles.reasonText}>
              • {r}
            </Text>
          ))}
        </View>

        <View style={styles.compareRow}>
          <View style={styles.compareBox}>
            <Text style={styles.compareKicker}>PREVIOUS ROUTE</Text>
            <Text style={styles.compareTitle}>{previousDestinationName}</Text>
            <Text style={styles.subText}>
              {previousRoute.totalDistanceKm} km • {previousRoute.steps.length} segment(s)
            </Text>
          </View>
          <View style={[styles.compareBox, { borderColor: newRoute ? COLORS.safe : COLORS.danger }]}>
            <Text style={[styles.compareKicker, { color: newRoute ? COLORS.safe : COLORS.danger }]}>
              {newRoute ? 'UPDATED ROUTE' : 'NO CONFIRMED PATH'}
            </Text>
            <Text style={styles.compareTitle}>
              {newDestinationName || 'Manual Assessment Required'}
            </Text>
            {newRoute ? (
              <Text style={styles.subText}>
                {newRoute.totalDistanceKm} km • Risk: {newRoute.riskLevel.toUpperCase()}
              </Text>
            ) : (
              <Text style={styles.subText}>No unobstructed mapped route available.</Text>
            )}
          </View>
        </View>

        {destinationChangedExplicitly && (
          <Badge
            label={`DESTINATION CHANGED: ${previousDestinationName} → ${newDestinationName}`}
            color={COLORS.warning}
            bg={COLORS.warningBg}
          />
        )}

        {uncertaintyWarning && (
          <View style={styles.warnBox}>
            <Text style={styles.warnText}>{uncertaintyWarning}</Text>
          </View>
        )}

        <View style={styles.rowGap}>
          <TouchableOpacity
            style={[styles.primaryBtn, { flex: 1 }]}
            onPress={() => {
              acknowledgeRouteChange();
              router.replace('/navigation');
            }}
          >
            <Text style={styles.btnText}>
              {newRoute ? 'Accept Updated Route' : 'Acknowledge Warning'}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.outlineBtn}
            onPress={() => router.push('/hotlines')}
          >
            <Text style={styles.outlineBtnText}>Emergency Hotlines</Text>
          </TouchableOpacity>
        </View>
      </SectionCard>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: SPACING.lg, maxWidth: 760, width: '100%', alignSelf: 'center' },
  emptyWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28, gap: 10 },
  emptyTitle: { fontSize: 17, fontWeight: '800', color: COLORS.textPrimary },
  rowGap: { flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
  title: { fontWeight: '900', color: COLORS.danger },
  metaText: { fontSize: 11, color: COLORS.textMuted },
  subText: { fontSize: 12, color: COLORS.textSecondary, lineHeight: 17 },
  reasonBox: {
    backgroundColor: COLORS.dangerBg,
    borderColor: COLORS.dangerBorder,
    borderWidth: 1,
    borderRadius: RADIUS.md,
    padding: 12,
    gap: 5,
  },
  boxHead: { fontSize: 12, fontWeight: '900', color: COLORS.danger },
  reasonText: { fontSize: 13, color: COLORS.textPrimary, lineHeight: 18 },
  compareRow: { flexDirection: 'row', gap: 10, flexWrap: 'wrap' },
  compareBox: {
    flex: 1,
    minWidth: 200,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    padding: 11,
    gap: 3,
  },
  compareKicker: { fontSize: 10, fontWeight: '800', color: COLORS.textMuted },
  compareTitle: { fontSize: 14, fontWeight: '800', color: COLORS.textPrimary },
  warnBox: {
    backgroundColor: COLORS.warningBg,
    borderColor: COLORS.warningBorder,
    borderWidth: 1,
    borderRadius: RADIUS.md,
    padding: 11,
  },
  warnText: { fontSize: 12, color: '#92400E', fontWeight: '700', lineHeight: 17 },
  primaryBtn: {
    backgroundColor: COLORS.navy900,
    paddingVertical: 13,
    paddingHorizontal: 14,
    borderRadius: RADIUS.md,
    alignItems: 'center',
  },
  btnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  outlineBtn: {
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surface,
    paddingHorizontal: 12,
    paddingVertical: 13,
    borderRadius: RADIUS.md,
  },
  outlineBtnText: { color: COLORS.navy900, fontSize: 12, fontWeight: '800' },
});
