import React from 'react';
import {
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Badge, SectionCard } from '../components/CommonUI';
import { useELikas } from '../context/ELikasContext';
import { COLORS, RADIUS, scaledFont, SPACING } from '../theme/tokens';

/**
 * Screen 16: Offline Mode Screen / Indicator
 * Separates real device connectivity from cached data source age, clearly states
 * what IS available offline vs what CANNOT work offline, and manages the
 * deduplicated civilian offline write queue.
 */
export default function OfflineModeScreen() {
  const {
    profile,
    deviceOnline,
    manualOfflineMode,
    isEffectivelyOffline,
    lastLiveDataFetchedAt,
    cacheSavedAt,
    offlineWriteQueue,
    hazards,
    centers,
    hotlines,
    activeRoute,
    currentLocation,
    storageSecurityNotice,
    storageError,
    toggleManualOfflineMode,
    downloadOfflineCacheNow,
    flushOfflineWriteQueue,
  } = useELikas();

  const prefs = profile.accessibilityPrefs;

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <SectionCard accessibilityPrefs={prefs} style={{ gap: 10 }}>
        <View style={styles.rowBetween}>
          <Text style={[styles.title, { fontSize: scaledFont(18, prefs) }]}>
            Offline &amp; Connectivity Status
          </Text>
          <Badge
            label={deviceOnline ? 'DEVICE CONNECTED' : 'NO INTERNET'}
            color={deviceOnline ? COLORS.safe : COLORS.danger}
            bg={deviceOnline ? COLORS.safeBg : COLORS.dangerBg}
          />
        </View>

        <View style={styles.statRow}>
          <View style={styles.statBox}>
            <Text style={styles.statKicker}>DEVICE NETWORK</Text>
            <Text style={styles.statVal}>{deviceOnline ? 'Online' : 'Offline'}</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statKicker}>LAST LIVE FETCH (SOURCE AGE)</Text>
            <Text style={styles.statVal}>
              {lastLiveDataFetchedAt
                ? new Date(lastLiveDataFetchedAt).toLocaleTimeString()
                : 'Never fetched'}
            </Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statKicker}>LOCAL CACHE SAVED</Text>
            <Text style={styles.statVal}>
              {cacheSavedAt ? new Date(cacheSavedAt).toLocaleTimeString() : 'Not saved'}
            </Text>
          </View>
        </View>

        <View style={styles.toggleRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.rowTitle}>Manual Offline Mode</Text>
            <Text style={styles.subText}>
              Forces offline vector map &amp; local-only mode to conserve bandwidth or verify zero-signal readiness.
            </Text>
          </View>
          <Switch
            value={manualOfflineMode}
            onValueChange={toggleManualOfflineMode}
            trackColor={{ false: COLORS.borderStrong, true: COLORS.warning }}
          />
        </View>

        <TouchableOpacity style={styles.primaryBtn} onPress={downloadOfflineCacheNow}>
          <Ionicons name="download" size={18} color="#FFFFFF" />
          <Text style={styles.btnText}>Save / Refresh Offline Safety Cache Now</Text>
        </TouchableOpacity>
      </SectionCard>

      <SectionCard accessibilityPrefs={prefs} style={{ gap: 8 }}>
        <Text style={styles.sectionHead}>Available Offline on This Device</Text>
        <Text style={styles.subText}>
          • Local Camarines Norte road network &amp; zero-CDN vector map ({centers.length} cached shelter record(s))
          {'\n'}• Device GPS tracking (when hardware GPS has sky view)
          {'\n'}• Previously retrieved hazard advisories with original timestamps ({hazards.length} active)
          {'\n'}• Verified public emergency hotline directory ({hotlines.length} entries)
          {'\n'}• Last computed route ({activeRoute ? activeRoute.targetCenter.name : 'None saved'})
          {'\n'}• Last-known location ({currentLocation ? `${currentLocation.lat.toFixed(4)}, ${currentLocation.lng.toFixed(4)}` : 'None'})
        </Text>
      </SectionCard>

      <SectionCard
        accessibilityPrefs={prefs}
        style={{ backgroundColor: COLORS.warningBg, borderColor: COLORS.warningBorder, gap: 6 }}
      >
        <Text style={[styles.sectionHead, { color: '#92400E' }]}>
          What Does NOT Work Offline (Honest Limits)
        </Text>
        <Text style={[styles.subText, { color: '#78350F' }]}>
          • Real-time PAGASA / PHIVOLCS / NDRRMC hazard detection
          {'\n'}• Live evacuation center occupancy or operational status updates
          {'\n'}• Server-side route recalculation and optional server AI interpretation
          {'\n'}• Starting new live in-app GPS sharing or confirming immediate server revocation
        </Text>
      </SectionCard>

      <SectionCard accessibilityPrefs={prefs} style={{ gap: 8 }}>
        <View style={styles.rowBetween}>
          <Text style={styles.sectionHead}>
            Pending Offline Sync Queue ({offlineWriteQueue.length})
          </Text>
          {offlineWriteQueue.length > 0 && !isEffectivelyOffline && (
            <TouchableOpacity style={styles.smallBtn} onPress={flushOfflineWriteQueue}>
              <Text style={styles.btnText}>Retry Sync</Text>
            </TouchableOpacity>
          )}
        </View>
        {offlineWriteQueue.length === 0 ? (
          <Text style={styles.subText}>No pending offline writes queued for sync.</Text>
        ) : (
          offlineWriteQueue.map((op) => (
            <View key={op.id} style={styles.queueItem}>
              <Text style={styles.rowTitle}>{op.payloadSummary}</Text>
              <Text style={styles.subText}>
                Type: {op.type} • Status: {op.status.toUpperCase()} • Retries: {op.retryCount}
                {op.lastError ? `\nLast error: ${op.lastError}` : ''}
              </Text>
            </View>
          ))
        )}
      </SectionCard>

      <SectionCard accessibilityPrefs={prefs} style={{ gap: 6 }}>
        <Text style={styles.sectionHead}>Personal Data Protection Notice</Text>
        <Text style={styles.subText}>{storageSecurityNotice}</Text>
        {storageError && <Text style={styles.errText}>{storageError}</Text>}
      </SectionCard>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: SPACING.md, paddingBottom: 40, gap: 12, maxWidth: 820, width: '100%', alignSelf: 'center' },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' },
  title: { fontWeight: '900', color: COLORS.textPrimary },
  sectionHead: { fontSize: 14, fontWeight: '800', color: COLORS.navy900 },
  subText: { fontSize: 12, color: COLORS.textSecondary, lineHeight: 18 },
  statRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  statBox: {
    flex: 1,
    minWidth: 140,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    padding: 10,
  },
  statKicker: { fontSize: 10, fontWeight: '800', color: COLORS.textMuted },
  statVal: { fontSize: 14, fontWeight: '900', color: COLORS.navy900, marginTop: 2 },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.surfaceMuted,
    padding: 12,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  rowTitle: { fontSize: 13, fontWeight: '800', color: COLORS.textPrimary },
  primaryBtn: {
    backgroundColor: COLORS.navy900,
    paddingVertical: 13,
    borderRadius: RADIUS.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  smallBtn: { backgroundColor: COLORS.safe, paddingHorizontal: 11, paddingVertical: 7, borderRadius: RADIUS.sm },
  btnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  queueItem: {
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    padding: 9,
  },
  errText: { fontSize: 12, color: COLORS.danger, fontWeight: '700' },
});
