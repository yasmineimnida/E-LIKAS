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
import { COLORS, RADIUS, scaledFont, SPACING, touchMinHeight } from '../theme/tokens';

/**
 * Screen 16: Offline & Cached Data
 * Separates device connectivity from source data age, explains offline availability
 * and honest limits clearly, and manages queued offline writes.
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
  const minH = touchMinHeight(prefs);

  return (
    <ScrollView
      style={styles.page}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <SectionCard accessibilityPrefs={prefs} style={{ gap: 14 }}>
        <View style={styles.rowBetween}>
          <Text style={[styles.title, { fontSize: scaledFont(18, prefs) }]}>
            Connection &amp; offline pack
          </Text>
          <Badge
            label={deviceOnline ? 'Connected' : 'No signal'}
            color={deviceOnline ? COLORS.safe : COLORS.danger}
            bg={deviceOnline ? COLORS.safeBg : COLORS.dangerBg}
          />
        </View>

        <View style={styles.statRow}>
          <View style={styles.statBox}>
            <Text style={styles.statKicker}>Device network</Text>
            <Text style={styles.statVal}>{deviceOnline ? 'Online' : 'Offline'}</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statKicker}>Last live update</Text>
            <Text style={styles.statVal}>
              {lastLiveDataFetchedAt
                ? new Date(lastLiveDataFetchedAt).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })
                : 'None yet'}
            </Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statKicker}>Saved locally</Text>
            <Text style={styles.statVal}>
              {cacheSavedAt
                ? new Date(cacheSavedAt).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })
                : 'Not saved'}
            </Text>
          </View>
        </View>

        <View style={styles.toggleRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.rowTitle}>Manual offline mode</Text>
            <Text style={styles.subText}>
              Use the local road map and saved data without making network requests.
            </Text>
          </View>
          <Switch
            value={manualOfflineMode}
            onValueChange={toggleManualOfflineMode}
            trackColor={{ false: COLORS.borderStrong, true: COLORS.primary }}
          />
        </View>

        <TouchableOpacity
          style={[styles.primaryBtn, { minHeight: minH }]}
          onPress={downloadOfflineCacheNow}
        >
          <Ionicons name="download-outline" size={18} color="#FFFFFF" />
          <Text style={styles.btnText}>Save offline map &amp; hotlines now</Text>
        </TouchableOpacity>
      </SectionCard>

      <SectionCard accessibilityPrefs={prefs} style={{ gap: 8 }}>
        <Text style={styles.sectionHead}>Available without internet</Text>
        <Text style={styles.subText}>
          • Local road network and offline vector map ({centers.length} saved shelter record(s))
          {'\n'}• Device GPS positioning when hardware signal is available
          {'\n'}• Previously loaded advisories with their original timestamps ({hazards.length} active)
          {'\n'}• Verified emergency hotline directory ({hotlines.length} entries)
          {'\n'}• Last calculated route ({activeRoute ? activeRoute.targetCenter.name : 'None saved'})
          {'\n'}• Last location ({currentLocation ? `${currentLocation.lat.toFixed(4)}, ${currentLocation.lng.toFixed(4)}` : 'None'})
        </Text>
      </SectionCard>

      <SectionCard accessibilityPrefs={prefs} style={{ gap: 8 }}>
        <Text style={styles.sectionHead}>Requires an internet connection</Text>
        <Text style={styles.subText}>
          • New PAGASA, PHIVOLCS, or NDRRMC hazard bulletins
          {'\n'}• Live shelter occupancy or status changes
          {'\n'}• Starting new live in-app GPS sharing or confirming immediate server revocation
        </Text>
      </SectionCard>

      <SectionCard accessibilityPrefs={prefs} style={{ gap: 10 }}>
        <View style={styles.rowBetween}>
          <Text style={styles.sectionHead}>
            Pending sync queue ({offlineWriteQueue.length})
          </Text>
          {offlineWriteQueue.length > 0 && !isEffectivelyOffline && (
            <TouchableOpacity style={styles.smallBtn} onPress={flushOfflineWriteQueue}>
              <Text style={styles.smallBtnText}>Retry sync</Text>
            </TouchableOpacity>
          )}
        </View>
        {offlineWriteQueue.length === 0 ? (
          <Text style={styles.subText}>All changes are up to date.</Text>
        ) : (
          offlineWriteQueue.map((op) => (
            <View key={op.id} style={styles.queueItem}>
              <Text style={styles.rowTitle}>{op.payloadSummary}</Text>
              <Text style={styles.subText}>
                Status: {op.status} · Attempts: {op.retryCount}
                {op.lastError ? `\n${op.lastError}` : ''}
              </Text>
            </View>
          ))
        )}
      </SectionCard>

      <SectionCard accessibilityPrefs={prefs} style={{ gap: 6 }}>
        <Text style={styles.sectionHead}>Data privacy on this device</Text>
        <Text style={styles.subText}>{storageSecurityNotice}</Text>
        {storageError && <Text style={styles.errText}>{storageError}</Text>}
      </SectionCard>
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
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    flexWrap: 'wrap',
  },
  title: { fontWeight: '700', color: COLORS.textPrimary },
  sectionHead: { fontSize: 15, fontWeight: '700', color: COLORS.textPrimary },
  subText: { fontSize: 13, color: COLORS.textSecondary, lineHeight: 20 },
  statRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  statBox: {
    flex: 1,
    minWidth: 120,
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: RADIUS.md,
    padding: 12,
  },
  statKicker: { fontSize: 12, color: COLORS.textMuted },
  statVal: { fontSize: 15, fontWeight: '700', color: COLORS.textPrimary, marginTop: 3 },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: COLORS.surfaceMuted,
    padding: 14,
    borderRadius: RADIUS.md,
  },
  rowTitle: { fontSize: 14, fontWeight: '600', color: COLORS.textPrimary },
  primaryBtn: {
    backgroundColor: COLORS.primaryDark,
    borderRadius: RADIUS.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 16,
  },
  btnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '600' },
  smallBtn: {
    minHeight: 36,
    backgroundColor: COLORS.primarySoft,
    paddingHorizontal: 12,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  smallBtnText: { color: COLORS.primaryDark, fontSize: 13, fontWeight: '600' },
  queueItem: {
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: RADIUS.md,
    padding: 12,
  },
  errText: { fontSize: 13, color: COLORS.danger, fontWeight: '600' },
});
