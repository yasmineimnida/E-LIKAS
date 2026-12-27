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
import { SectionCard } from '../components/CommonUI';
import { useELikas } from '../context/ELikasContext';
import { COLORS, RADIUS, scaledFont, SPACING, touchMinHeight } from '../theme/tokens';

/**
 * Screen 11: Route Update Modal
 */
export default function RouteRecalculationAlertScreen() {
  const router = useRouter();
  const { profile, routeChangeAssessment, acknowledgeRouteChange } = useELikas();
  const prefs = profile.accessibilityPrefs;
  const minH = touchMinHeight(prefs);

  if (!routeChangeAssessment || routeChangeAssessment.status === 'unchanged') {
    return (
      <View style={styles.emptyWrap}>
        <Ionicons name="checkmark-circle-outline" size={44} color={COLORS.primary} />
        <Text style={styles.emptyTitle}>Your route is clear</Text>
        <Text style={[styles.subText, { textAlign: 'center', maxWidth: 320 }]}>
          No new hazards or road changes are currently flagging your active route.
        </Text>
        <TouchableOpacity
          style={[styles.primaryBtn, { minHeight: minH, marginTop: 8 }]}
          onPress={() => router.back()}
        >
          <Text style={styles.btnText}>Back to directions</Text>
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
      <SectionCard accessibilityPrefs={prefs} style={{ gap: 14 }}>
        <View style={styles.rowGap}>
          <View style={styles.warnIconCircle}>
            <Ionicons name="warning-outline" size={22} color={COLORS.danger} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.title, { fontSize: scaledFont(19, prefs) }]}>
              {status === 'no_safe_alternative'
                ? 'Previous route flagged — no confirmed alternative'
                : destinationChangedExplicitly
                ? 'Safer destination selected'
                : 'Safer path found to your destination'}
            </Text>
            <Text style={styles.metaText}>
              Checked at {new Date(routeChangeAssessment.evaluatedAt).toLocaleTimeString()}
            </Text>
          </View>
        </View>

        <View style={styles.reasonBox}>
          <Text style={styles.boxHead}>Why your previous route was flagged</Text>
          {reasons.map((r, i) => (
            <Text key={i} style={styles.reasonText}>
              • {r}
            </Text>
          ))}
        </View>

        <View style={styles.compareRow}>
          <View style={styles.compareBox}>
            <Text style={styles.compareKicker}>Previous route</Text>
            <Text style={styles.compareTitle}>{previousDestinationName}</Text>
            <Text style={styles.subText}>
              {previousRoute.totalDistanceKm} km · {previousRoute.steps.length} segment(s)
            </Text>
          </View>
          <View
            style={[
              styles.compareBox,
              { borderColor: newRoute ? COLORS.primary : COLORS.danger },
            ]}
          >
            <Text
              style={[
                styles.compareKicker,
                { color: newRoute ? COLORS.primary : COLORS.danger },
              ]}
            >
              {newRoute ? 'Updated route' : 'No confirmed path'}
            </Text>
            <Text style={styles.compareTitle}>
              {newDestinationName || 'Check local conditions carefully'}
            </Text>
            {newRoute ? (
              <Text style={styles.subText}>
                {newRoute.totalDistanceKm} km ·{' '}
                {newRoute.riskLevel === 'low'
                  ? 'Low risk'
                  : newRoute.riskLevel === 'moderate'
                  ? 'Moderate risk'
                  : newRoute.riskLevel === 'high'
                  ? 'Higher risk'
                  : 'Unconfirmed'}
              </Text>
            ) : (
              <Text style={styles.subText}>No unobstructed mapped route available.</Text>
            )}
          </View>
        </View>

        {destinationChangedExplicitly && (
          <View style={styles.changeNote}>
            <Ionicons name="swap-horizontal-outline" size={18} color={COLORS.warning} />
            <Text style={styles.changeNoteText}>
              Destination updated from {previousDestinationName} to {newDestinationName}.
            </Text>
          </View>
        )}

        {uncertaintyWarning && (
          <View style={styles.warnBox}>
            <Text style={styles.warnText}>{uncertaintyWarning}</Text>
          </View>
        )}

        <View style={styles.rowGap}>
          <TouchableOpacity
            style={[styles.primaryBtn, { flex: 1, minHeight: minH }]}
            onPress={() => {
              acknowledgeRouteChange();
              router.replace('/navigation');
            }}
          >
            <Text style={styles.btnText}>
              {newRoute ? 'Use updated route' : 'Acknowledge'}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.outlineBtn, { minHeight: minH }]}
            onPress={() => router.push('/hotlines')}
          >
            <Text style={styles.outlineBtnText}>Hotlines</Text>
          </TouchableOpacity>
        </View>
      </SectionCard>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: COLORS.bg },
  content: {
    padding: SPACING.lg,
    maxWidth: 740,
    width: '100%',
    alignSelf: 'center',
  },
  emptyWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28, gap: 10 },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: COLORS.textPrimary },
  rowGap: { flexDirection: 'row', alignItems: 'center', gap: 12, flexWrap: 'wrap' },
  warnIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.dangerBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontWeight: '800', color: COLORS.textPrimary, letterSpacing: -0.3 },
  metaText: { fontSize: 12, color: COLORS.textMuted, marginTop: 2 },
  subText: { fontSize: 13, color: COLORS.textSecondary, lineHeight: 19 },
  reasonBox: {
    backgroundColor: COLORS.dangerBg,
    borderRadius: RADIUS.md,
    padding: 14,
    gap: 5,
  },
  boxHead: { fontSize: 13, fontWeight: '700', color: COLORS.danger },
  reasonText: { fontSize: 13, color: COLORS.textPrimary, lineHeight: 19 },
  compareRow: { flexDirection: 'row', gap: 10, flexWrap: 'wrap' },
  compareBox: {
    flex: 1,
    minWidth: 200,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    padding: 14,
    gap: 4,
  },
  compareKicker: { fontSize: 12, fontWeight: '600', color: COLORS.textMuted },
  compareTitle: { fontSize: 15, fontWeight: '700', color: COLORS.textPrimary },
  changeNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.warningBg,
    borderRadius: RADIUS.md,
    padding: 12,
  },
  changeNoteText: { flex: 1, fontSize: 13, fontWeight: '600', color: '#7C2D12' },
  warnBox: {
    backgroundColor: COLORS.warningBg,
    borderRadius: RADIUS.md,
    padding: 12,
  },
  warnText: { fontSize: 13, color: '#7C2D12', lineHeight: 18 },
  primaryBtn: {
    backgroundColor: COLORS.primaryDark,
    paddingHorizontal: 18,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '600' },
  outlineBtn: {
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surface,
    paddingHorizontal: 16,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  outlineBtnText: { color: COLORS.textPrimary, fontSize: 14, fontWeight: '600' },
});
