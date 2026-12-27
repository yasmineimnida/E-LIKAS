import React, { useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Badge, SectionCard } from '../components/CommonUI';
import { useELikas } from '../context/ELikasContext';
import {
  COLORS,
  RADIUS,
  SAFETY_STATUS_META,
  scaledFont,
  SPACING,
  touchMinHeight,
} from '../theme/tokens';
import type { SafetyStatus } from '../types/models';

const STATUS_LIST: SafetyStatus[] = ['safe', 'sheltering', 'evacuating', 'need_help'];

/**
 * Screen 18: Personal Evacuation History
 */
export default function PersonalEvacuationHistoryScreen() {
  const router = useRouter();
  const { dataSourceMode, profile, checkIns, updatePersonalCheckIn } = useELikas();
  const prefs = profile.accessibilityPrefs;
  const minH = touchMinHeight(prefs);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editStatus, setEditStatus] = useState<SafetyStatus>('safe');
  const [editNote, setEditNote] = useState('');

  return (
    <ScrollView
      style={styles.page}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {dataSourceMode === 'demo' && (
        <SectionCard accessibilityPrefs={prefs} style={{ gap: 6 }}>
          <Text style={[styles.title, { fontSize: scaledFont(16, prefs) }]}>
            Practice-only preview
          </Text>
          <Text style={styles.subText}>
            Your real check-in history stays separate from sample data. Use Exit above to view or record real check-ins.
          </Text>
        </SectionCard>
      )}

      <SectionCard accessibilityPrefs={prefs} style={{ gap: 10 }}>
        <View style={styles.rowBetween}>
          <Text style={[styles.title, { fontSize: scaledFont(17, prefs) }]}>
            Check-ins ({checkIns.length})
          </Text>
          <TouchableOpacity
            style={styles.newBtn}
            onPress={() => router.push('/mark-safe')}
          >
            <Ionicons name="add" size={17} color="#FFFFFF" />
            <Text style={styles.btnText}>New check-in</Text>
          </TouchableOpacity>
        </View>
        <Text style={styles.subText}>
          Private to you. Update any entry if your situation changes; hazard monitoring continues automatically.
        </Text>
      </SectionCard>

      {checkIns.length === 0 ? (
        <SectionCard style={styles.emptyCard}>
          <Ionicons name="time-outline" size={28} color={COLORS.textMuted} />
          <Text style={styles.emptyTitle}>No check-ins recorded yet</Text>
          <Text style={[styles.subText, { textAlign: 'center', maxWidth: 320 }]}>
            Use I&apos;m safe whenever you arrive at a safe zone or want to save a personal status update.
          </Text>
        </SectionCard>
      ) : (
        checkIns.map((ci) => {
          const meta = SAFETY_STATUS_META[ci.status];
          const isEditing = editingId === ci.id;
          return (
            <SectionCard
              key={ci.id}
              accessibilityPrefs={prefs}
              style={{ borderLeftWidth: 4, borderLeftColor: meta.color, gap: 10 }}
            >
              <View style={styles.rowBetween}>
                <View style={styles.rowGap}>
                  <Badge label={meta.label} color={meta.color} bg={meta.bg} />
                  <Text style={styles.syncLabel}>
                    {ci.syncStatus === 'synced'
                      ? 'Synced'
                      : ci.syncStatus === 'pending_sync'
                      ? 'Pending sync'
                      : 'Saved locally'}
                  </Text>
                </View>
                <Text style={styles.metaText}>
                  {new Date(ci.createdAt).toLocaleString()}
                </Text>
              </View>

              {ci.centerName && (
                <Text style={styles.centerLine}>{ci.centerName}</Text>
              )}
              {ci.note ? <Text style={styles.subText}>{ci.note}</Text> : null}

              <Text style={styles.metaText}>
                Coordinates:{' '}
                {ci.includeLocationConsent && ci.location
                  ? `${ci.location.lat.toFixed(5)}, ${ci.location.lng.toFixed(5)}`
                  : 'Not attached'}
              </Text>

              {isEditing ? (
                <View style={styles.editBox}>
                  <View style={styles.rowGap}>
                    {STATUS_LIST.map((st) => (
                      <TouchableOpacity
                        key={st}
                        style={[
                          styles.pill,
                          editStatus === st && {
                            backgroundColor: SAFETY_STATUS_META[st].color,
                            borderColor: SAFETY_STATUS_META[st].color,
                          },
                        ]}
                        onPress={() => setEditStatus(st)}
                      >
                        <Text
                          style={[
                            styles.pillText,
                            editStatus === st && { color: '#FFFFFF' },
                          ]}
                        >
                          {SAFETY_STATUS_META[st].label}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                  <TextInput
                    style={styles.input}
                    value={editNote}
                    onChangeText={setEditNote}
                    placeholder="Update note"
                    placeholderTextColor={COLORS.textMuted}
                  />
                  <View style={styles.rowGap}>
                    <TouchableOpacity
                      style={[styles.newBtn, { minHeight: minH }]}
                      onPress={async () => {
                        await updatePersonalCheckIn(ci.id, {
                          status: editStatus,
                          note: editNote,
                        });
                        setEditingId(null);
                      }}
                    >
                      <Text style={styles.btnText}>Save update</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.outlineBtn, { minHeight: minH }]}
                      onPress={() => setEditingId(null)}
                    >
                      <Text style={styles.outlineBtnText}>Cancel</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ) : (
                <TouchableOpacity
                  style={styles.outlineBtn}
                  onPress={() => {
                    setEditingId(ci.id);
                    setEditStatus(ci.status);
                    setEditNote(ci.note);
                  }}
                >
                  <Text style={styles.outlineBtnText}>Edit status or note</Text>
                </TouchableOpacity>
              )}
            </SectionCard>
          );
        })
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: COLORS.bg },
  content: {
    padding: SPACING.lg,
    paddingBottom: 40,
    gap: 14,
    maxWidth: 760,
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
  rowGap: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  title: { fontWeight: '700', color: COLORS.textPrimary },
  emptyCard: { alignItems: 'center', paddingVertical: 32, gap: 8 },
  emptyTitle: { fontSize: 15, fontWeight: '700', color: COLORS.textPrimary },
  subText: { fontSize: 13, color: COLORS.textSecondary, lineHeight: 19 },
  syncLabel: { fontSize: 12, color: COLORS.textMuted, fontWeight: '600' },
  centerLine: { fontSize: 15, fontWeight: '700', color: COLORS.textPrimary },
  metaText: { fontSize: 12, color: COLORS.textMuted },
  newBtn: {
    minHeight: 40,
    backgroundColor: COLORS.primaryDark,
    paddingHorizontal: 14,
    borderRadius: RADIUS.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  btnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '600' },
  outlineBtn: {
    alignSelf: 'flex-start',
    minHeight: 40,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surface,
    paddingHorizontal: 13,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  outlineBtnText: { fontSize: 13, fontWeight: '600', color: COLORS.textPrimary },
  editBox: { gap: 10, marginTop: 4 },
  pill: {
    minHeight: 36,
    paddingHorizontal: 12,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surface,
    justifyContent: 'center',
  },
  pillText: { fontSize: 12, fontWeight: '600', color: COLORS.textSecondary },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: COLORS.textPrimary,
  },
});
