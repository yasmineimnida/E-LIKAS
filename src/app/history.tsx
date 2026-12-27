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
} from '../theme/tokens';
import type { SafetyStatus } from '../types/models';

const STATUS_LIST: SafetyStatus[] = ['safe', 'sheltering', 'evacuating', 'need_help'];

/**
 * Screen 18: Personal Evacuation History
 * Strictly owner-only timeline of the civilian's personal safety check-ins,
 * with inline editing when their situation changes.
 */
export default function PersonalEvacuationHistoryScreen() {
  const router = useRouter();
  const { profile, checkIns, updatePersonalCheckIn } = useELikas();
  const prefs = profile.accessibilityPrefs;

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editStatus, setEditStatus] = useState<SafetyStatus>('safe');
  const [editNote, setEditNote] = useState('');

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <SectionCard accessibilityPrefs={prefs} style={{ gap: 8 }}>
        <View style={styles.rowBetween}>
          <Text style={[styles.title, { fontSize: scaledFont(17, prefs) }]}>
            My Personal Evacuation History ({checkIns.length})
          </Text>
          <TouchableOpacity
            style={styles.newBtn}
            onPress={() => router.push('/mark-safe')}
          >
            <Text style={styles.btnText}>+ New Check-In</Text>
          </TouchableOpacity>
        </View>
        <Text style={styles.subText}>
          Private to your account. Tap Edit on any entry if your safety situation changes. Ongoing hazard monitoring remains active after checking in.
        </Text>
      </SectionCard>

      {checkIns.length === 0 ? (
        <SectionCard style={{ alignItems: 'center', paddingVertical: 28, gap: 6 }}>
          <Ionicons name="time-outline" size={28} color={COLORS.textMuted} />
          <Text style={styles.emptyTitle}>No Check-Ins Recorded Yet</Text>
          <Text style={styles.subText}>
            Use &quot;Mark as Safe&quot; whenever you reach a safe zone or want to log your status.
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
              style={{ borderLeftWidth: 5, borderLeftColor: meta.color, gap: 8 }}
            >
              <View style={styles.rowBetween}>
                <View style={styles.rowGap}>
                  <Badge label={meta.label} color={meta.color} bg={meta.bg} />
                  <Badge
                    label={ci.syncStatus.replace('_', ' ').toUpperCase()}
                    color={ci.syncStatus === 'synced' ? COLORS.safe : COLORS.textSecondary}
                    bg={ci.syncStatus === 'synced' ? COLORS.safeBg : COLORS.surfaceMuted}
                  />
                </View>
                <Text style={styles.metaText}>
                  {new Date(ci.createdAt).toLocaleString()}
                </Text>
              </View>

              {ci.centerName && (
                <Text style={styles.centerLine}>Location: {ci.centerName}</Text>
              )}
              {ci.note ? <Text style={styles.subText}>{ci.note}</Text> : null}

              <Text style={styles.metaText}>
                GPS attached:{' '}
                {ci.includeLocationConsent && ci.location
                  ? `${ci.location.lat.toFixed(5)}, ${ci.location.lng.toFixed(5)} (consented)`
                  : 'No (omitted per privacy preference)'}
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
                  />
                  <View style={styles.rowGap}>
                    <TouchableOpacity
                      style={styles.newBtn}
                      onPress={async () => {
                        await updatePersonalCheckIn(ci.id, {
                          status: editStatus,
                          note: editNote,
                        });
                        setEditingId(null);
                      }}
                    >
                      <Text style={styles.btnText}>Save Update</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.outlineBtn}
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
                  <Text style={styles.outlineBtnText}>Update Status / Edit Note</Text>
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
  content: { padding: SPACING.md, paddingBottom: 40, gap: 12, maxWidth: 780, width: '100%', alignSelf: 'center' },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' },
  rowGap: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  title: { fontWeight: '900', color: COLORS.textPrimary },
  emptyTitle: { fontSize: 15, fontWeight: '800', color: COLORS.textPrimary },
  subText: { fontSize: 12, color: COLORS.textSecondary, lineHeight: 17 },
  centerLine: { fontSize: 13, fontWeight: '800', color: COLORS.navy900 },
  metaText: { fontSize: 11, color: COLORS.textMuted },
  newBtn: { backgroundColor: COLORS.safe, paddingHorizontal: 12, paddingVertical: 8, borderRadius: RADIUS.sm },
  btnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  outlineBtn: {
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: RADIUS.sm,
  },
  outlineBtnText: { fontSize: 12, fontWeight: '700', color: COLORS.navy900 },
  editBox: { gap: 8, marginTop: 4 },
  pill: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surfaceMuted,
  },
  pillText: { fontSize: 11, fontWeight: '700', color: COLORS.textSecondary },
  input: {
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 13,
  },
});
