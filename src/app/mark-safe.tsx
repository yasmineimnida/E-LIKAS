import React, { useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafetyDisclaimerCard, SectionCard } from '../components/CommonUI';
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

const STATUS_CHOICES: SafetyStatus[] = ['safe', 'sheltering', 'evacuating', 'need_help'];

/**
 * Screen 17: Mark as Safe Check-In
 * Manual, timestamped, editable personal check-in with separate GPS consent
 * (OFF by default). Disabled during Demo mode so no real actions fire.
 */
export default function MarkAsSafeScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ centerId?: string }>();
  const {
    dataSourceMode,
    profile,
    centers,
    contacts,
    currentLocation,
    activeRoute,
    submitPersonalCheckIn,
  } = useELikas();

  const prefs = profile.accessibilityPrefs;
  const minH = touchMinHeight(prefs);

  const [status, setStatus] = useState<SafetyStatus>('safe');
  const [selectedCenterId, setSelectedCenterId] = useState<string | null>(
    params.centerId ?? activeRoute?.targetCenter.id ?? null
  );
  const [includeLocationConsent, setIncludeLocationConsent] = useState(false);
  const [note, setNote] = useState('');
  const [selectedContacts, setSelectedContacts] = useState<string[]>([]);
  const [composeSms, setComposeSms] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [practiceRecorded, setPracticeRecorded] = useState(false);

  const toggleContact = (id: string) => {
    setSelectedContacts((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleConfirm = async () => {
    if (dataSourceMode === 'demo') {
      await submitPersonalCheckIn({
        status,
        centerId: selectedCenterId,
        includeLocationConsent: false,
        note,
        notifyContactIds: [],
        composeSmsForContacts: false,
      });
      setPracticeRecorded(true);
      return;
    }
    setSubmitting(true);
    try {
      await submitPersonalCheckIn({
        status,
        centerId: selectedCenterId,
        includeLocationConsent,
        note,
        notifyContactIds: selectedContacts,
        composeSmsForContacts: composeSms,
      });
      router.replace('/history');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScrollView
      style={styles.page}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {dataSourceMode === 'demo' && (
        <SectionCard style={styles.demoNotice}>
          <Text style={styles.demoNoticeTitle}>Practice-only preview</Text>
          <Text style={styles.subText}>
            Real check-ins, family alerts, and SMS messages are not sent while viewing sample data. Use Exit above to record a real status.
          </Text>
          {practiceRecorded && (
            <Text style={styles.practiceDoneText}>
              Practice status previewed ({SAFETY_STATUS_META[status].label}) — nothing was saved to your real history or sent to contacts.
            </Text>
          )}
        </SectionCard>
      )}

      <SectionCard accessibilityPrefs={prefs} style={{ gap: 14 }}>
        <View style={{ gap: 4 }}>
          <Text style={[styles.title, { fontSize: scaledFont(20, prefs) }]}>
            Confirm your safety status
          </Text>
          <Text style={styles.subText}>
            Record a personal timestamped status, optionally notify chosen contacts, and keep receiving hazard alerts.
          </Text>
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Status</Text>
          <View style={styles.chipWrap}>
            {STATUS_CHOICES.map((st) => {
              const meta = SAFETY_STATUS_META[st];
              const active = st === status;
              return (
                <TouchableOpacity
                  key={st}
                  style={[
                    styles.statusChip,
                    active && { backgroundColor: meta.color, borderColor: meta.color },
                  ]}
                  onPress={() => setStatus(st)}
                >
                  <Text style={[styles.statusChipText, active && { color: '#FFFFFF' }]}>
                    {meta.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {centers.length > 0 && (
          <View style={styles.field}>
            <Text style={styles.label}>Shelter (optional)</Text>
            <View style={styles.chipWrap}>
              <TouchableOpacity
                style={[styles.selChip, selectedCenterId === null && styles.selChipOn]}
                onPress={() => setSelectedCenterId(null)}
              >
                <Text
                  style={[
                    styles.selChipText,
                    selectedCenterId === null && styles.selChipTextOn,
                  ]}
                >
                  Other safe location
                </Text>
              </TouchableOpacity>
              {centers.slice(0, 6).map((c) => {
                const on = selectedCenterId === c.id;
                return (
                  <TouchableOpacity
                    key={c.id}
                    style={[styles.selChip, on && styles.selChipOn]}
                    onPress={() => setSelectedCenterId(c.id)}
                  >
                    <Text style={[styles.selChipText, on && styles.selChipTextOn]}>
                      {c.name.split(' ').slice(0, 3).join(' ')}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        )}

        {/* Separate Explicit GPS Consent Toggle */}
        <View style={styles.consentBox}>
          <View style={{ flex: 1 }}>
            <Text style={styles.consentTitle}>Attach coordinates to this check-in</Text>
            <Text style={styles.subText}>
              Off by default. Leave off to keep coordinates out of this check-in record.
              {currentLocation && currentLocation.source !== 'demo_preset'
                ? ` Available: ${currentLocation.lat.toFixed(4)}, ${currentLocation.lng.toFixed(4)}`
                : ''}
            </Text>
          </View>
          <Switch
            value={includeLocationConsent}
            onValueChange={setIncludeLocationConsent}
            disabled={!currentLocation || currentLocation.source === 'demo_preset'}
            trackColor={{ false: COLORS.borderStrong, true: COLORS.primary }}
          />
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Personal note (optional)</Text>
          <TextInput
            style={[styles.input, { minHeight: 80, textAlignVertical: 'top' }]}
            value={note}
            onChangeText={setNote}
            multiline
            placeholder="e.g., Reached Lag-on Hub with family; phone battery at 60%."
            placeholderTextColor={COLORS.textMuted}
          />
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>
            Notify emergency contacts ({selectedContacts.length} selected)
          </Text>
          {contacts.length === 0 ? (
            <Text style={styles.subText}>
              Add emergency contacts on the Family tab to notify them when you check in.
            </Text>
          ) : (
            <View style={styles.chipWrap}>
              {contacts.map((ct) => {
                const on = selectedContacts.includes(ct.id);
                return (
                  <TouchableOpacity
                    key={ct.id}
                    style={[styles.selChip, on && styles.selChipOn]}
                    onPress={() => toggleContact(ct.id)}
                  >
                    <Text style={[styles.selChipText, on && styles.selChipTextOn]}>
                      {ct.name}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
        </View>

        {selectedContacts.length > 0 && (
          <View style={styles.consentBox}>
            <View style={{ flex: 1 }}>
              <Text style={styles.consentTitle}>Open SMS draft as well</Text>
              <Text style={styles.subText}>
                Prepares a text message for selected contacts on supported phones.
              </Text>
            </View>
            <Switch
              value={composeSms}
              onValueChange={setComposeSms}
              trackColor={{ false: COLORS.borderStrong, true: COLORS.primary }}
            />
          </View>
        )}

        <TouchableOpacity
          style={[
            styles.confirmBtn,
            {
              backgroundColor:
                dataSourceMode === 'demo'
                  ? COLORS.primaryDark
                  : SAFETY_STATUS_META[status].color,
              minHeight: Math.max(minH, 52),
            },
            submitting && { opacity: 0.6 },
          ]}
          onPress={handleConfirm}
          disabled={submitting}
        >
          <Ionicons name="checkmark-circle-outline" size={20} color="#FFFFFF" />
          <Text style={styles.confirmBtnText}>
            {dataSourceMode === 'demo'
              ? 'Preview practice check-in'
              : status === 'safe'
              ? 'Mark as safe'
              : `Save status: ${SAFETY_STATUS_META[status].label}`}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.historyLink}
          onPress={() => router.push('/history')}
        >
          <Text style={styles.historyLinkText}>View personal evacuation history</Text>
        </TouchableOpacity>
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
    maxWidth: 740,
    width: '100%',
    alignSelf: 'center',
  },
  demoNotice: { gap: 8, backgroundColor: COLORS.surfaceMuted },
  demoNoticeTitle: { fontSize: 15, fontWeight: '700', color: COLORS.textPrimary },
  practiceDoneText: { fontSize: 13, fontWeight: '600', color: COLORS.primaryDark, lineHeight: 19 },
  title: { fontWeight: '800', color: COLORS.textPrimary, letterSpacing: -0.3 },
  subText: { fontSize: 13, color: COLORS.textSecondary, lineHeight: 19 },
  field: { gap: 8 },
  label: { fontSize: 13, fontWeight: '600', color: COLORS.textPrimary },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  statusChip: {
    minHeight: 42,
    paddingHorizontal: 14,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surface,
    justifyContent: 'center',
  },
  statusChipText: { fontSize: 14, fontWeight: '600', color: COLORS.textSecondary },
  selChip: {
    minHeight: 38,
    paddingHorizontal: 13,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surface,
    justifyContent: 'center',
  },
  selChipOn: { backgroundColor: COLORS.primaryDark, borderColor: COLORS.primaryDark },
  selChipText: { fontSize: 13, fontWeight: '600', color: COLORS.textSecondary },
  selChipTextOn: { color: '#FFFFFF' },
  consentBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: RADIUS.md,
    padding: 14,
  },
  consentTitle: { fontSize: 14, fontWeight: '600', color: COLORS.textPrimary },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 14,
    color: COLORS.textPrimary,
  },
  confirmBtn: {
    borderRadius: RADIUS.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 4,
  },
  confirmBtnText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  outlineBtn: {
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surface,
    paddingHorizontal: 14,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'flex-start',
  },
  outlineBtnText: { color: COLORS.textPrimary, fontSize: 13, fontWeight: '600' },
  historyLink: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  historyLinkText: { color: COLORS.primary, fontWeight: '600', fontSize: 14 },
});
