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
} from '../theme/tokens';
import type { SafetyStatus } from '../types/models';

const STATUS_CHOICES: SafetyStatus[] = ['safe', 'sheltering', 'evacuating', 'need_help'];

/**
 * Screen 17: Mark as Safe Screen (Phase 5)
 * - Manual, timestamped, editable civilian status recorded to personal history.
 * - NO GPS attached unless the civilian explicitly enables the separate GPS consent toggle.
 * - Keeps active hazard monitoring running after check-in.
 */
export default function MarkAsSafeScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ centerId?: string }>();
  const {
    profile,
    centers,
    contacts,
    currentLocation,
    activeRoute,
    submitPersonalCheckIn,
  } = useELikas();

  const prefs = profile.accessibilityPrefs;

  const [status, setStatus] = useState<SafetyStatus>('safe');
  const [selectedCenterId, setSelectedCenterId] = useState<string | null>(
    params.centerId ?? activeRoute?.targetCenter.id ?? null
  );
  // Default OFF: separate explicit GPS consent required!
  const [includeLocationConsent, setIncludeLocationConsent] = useState(false);
  const [note, setNote] = useState('');
  const [selectedContacts, setSelectedContacts] = useState<string[]>([]);
  const [composeSms, setComposeSms] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const toggleContact = (id: string) => {
    setSelectedContacts((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleConfirm = async () => {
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
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <SectionCard accessibilityPrefs={prefs} style={{ gap: 12 }}>
        <Text style={[styles.title, { fontSize: scaledFont(19, prefs) }]}>
          Post-Disaster Safety Check-In
        </Text>
        <Text style={styles.subText}>
          Manually confirm your personal safety status, optionally notify selected emergency contacts, and keep receiving ongoing disaster advisories until official all-clear.
        </Text>

        <Text style={styles.label}>Select Status</Text>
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
                <Text
                  style={[
                    styles.statusChipText,
                    active && { color: '#FFFFFF', fontWeight: '800' },
                  ]}
                >
                  {meta.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {centers.length > 0 && (
          <>
            <Text style={styles.label}>Evacuation Center (Optional)</Text>
            <View style={styles.chipWrap}>
              <TouchableOpacity
                style={[styles.selChip, selectedCenterId === null && styles.selChipOn]}
                onPress={() => setSelectedCenterId(null)}
              >
                <Text
                  style={[
                    styles.selChipText,
                    selectedCenterId === null && { color: '#FFFFFF' },
                  ]}
                >
                  Other Safe Location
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
                    <Text style={[styles.selChipText, on && { color: '#FFFFFF' }]}>
                      {c.name.split(' ').slice(0, 3).join(' ')}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </>
        )}

        {/* Separate Explicit GPS Consent Toggle */}
        <View style={styles.consentBox}>
          <View style={{ flex: 1 }}>
            <Text style={styles.consentTitle}>
              Attach Coordinates to This Check-In (Separate Consent)
            </Text>
            <Text style={styles.subText}>
              Off by default. When off, NO coordinates are saved in your check-in record.
              {currentLocation
                ? ` Available fix: ${currentLocation.lat.toFixed(4)}, ${currentLocation.lng.toFixed(4)}`
                : ' No current location fix available.'}
            </Text>
          </View>
          <Switch
            value={includeLocationConsent}
            onValueChange={setIncludeLocationConsent}
            disabled={!currentLocation}
            trackColor={{ false: COLORS.borderStrong, true: COLORS.safe }}
          />
        </View>

        <Text style={styles.label}>Personal Note (Optional)</Text>
        <TextInput
          style={[styles.input, { minHeight: 72, textAlignVertical: 'top' }]}
          value={note}
          onChangeText={setNote}
          multiline
          placeholder="e.g., Reached Lag-on Hub with family; phone battery at 60%."
        />

        <Text style={styles.label}>
          Emergency Contacts to Notify ({selectedContacts.length} selected)
        </Text>
        {contacts.length === 0 ? (
          <Text style={styles.subText}>
            No personal emergency contacts saved yet. You can add them on the Family tab.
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
                  <Text style={[styles.selChipText, on && { color: '#FFFFFF' }]}>
                    {on ? '✓ ' : ''}
                    {ct.name}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {selectedContacts.length > 0 && (
          <View style={styles.consentBox}>
            <View style={{ flex: 1 }}>
              <Text style={styles.consentTitle}>Also Open SMS Composer</Text>
              <Text style={styles.subText}>
                Drafts a safety check-in SMS for selected contacts on supported mobile devices.
              </Text>
            </View>
            <Switch
              value={composeSms}
              onValueChange={setComposeSms}
              trackColor={{ false: COLORS.borderStrong, true: COLORS.info }}
            />
          </View>
        )}

        <TouchableOpacity
          style={[
            styles.confirmBtn,
            { backgroundColor: SAFETY_STATUS_META[status].color },
            submitting && { opacity: 0.7 },
          ]}
          onPress={handleConfirm}
          disabled={submitting}
        >
          <Ionicons name="checkmark-done-circle" size={20} color="#FFFFFF" />
          <Text style={styles.confirmBtnText}>
            {status === 'safe' ? 'CONFIRM: MARK AS SAFE' : `SAVE STATUS: ${SAFETY_STATUS_META[status].label}`}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.historyLink}
          onPress={() => router.push('/history')}
        >
          <Text style={styles.historyLinkText}>View Personal Evacuation History</Text>
        </TouchableOpacity>
      </SectionCard>

      <SafetyDisclaimerCard accessibilityPrefs={prefs} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: SPACING.md, paddingBottom: 40, gap: 12, maxWidth: 740, width: '100%', alignSelf: 'center' },
  title: { fontWeight: '900', color: COLORS.textPrimary },
  subText: { fontSize: 12, color: COLORS.textSecondary, lineHeight: 17 },
  label: { fontSize: 12, fontWeight: '800', color: COLORS.textPrimary, marginTop: 2 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  statusChip: {
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: RADIUS.md,
    borderWidth: 1.5,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surfaceMuted,
  },
  statusChipText: { fontSize: 12, fontWeight: '700', color: COLORS.textSecondary },
  selChip: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surfaceMuted,
  },
  selChipOn: { backgroundColor: COLORS.navy900, borderColor: COLORS.navy900 },
  selChipText: { fontSize: 12, fontWeight: '700', color: COLORS.textSecondary },
  consentBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    padding: 11,
  },
  consentTitle: { fontSize: 13, fontWeight: '800', color: COLORS.textPrimary },
  input: {
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 11,
    paddingVertical: 10,
    fontSize: 13,
  },
  confirmBtn: {
    paddingVertical: 15,
    borderRadius: RADIUS.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  confirmBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '900' },
  historyLink: { alignItems: 'center', paddingVertical: 6 },
  historyLinkText: { color: COLORS.info, fontWeight: '700', fontSize: 13 },
});
