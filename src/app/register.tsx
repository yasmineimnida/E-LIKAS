import React, { useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { BrandWordmark, SectionCard } from '../components/CommonUI';
import { useELikas } from '../context/ELikasContext';
import { CAMARINES_NORTE_MUNICIPALITIES } from '../data/camarinesNorteReference';
import { ACCESSIBILITY_NEED_LABELS, COLORS, RADIUS, SPACING } from '../theme/tokens';
import type { AccessibilityNeed } from '../types/models';

const NEEDS: AccessibilityNeed[] = [
  'pwd_mobility',
  'pwd_visual',
  'pwd_hearing',
  'elderly',
  'pregnant',
  'chronic_illness',
  'mobility_assistance',
  'other',
];

/**
 * Screen 4: Create Account Screen
 * Single civilian account type only (no role selector).
 */
export default function RegisterScreen() {
  const router = useRouter();
  const { firebaseConfigured, registerCivilian, continueAsGuest } = useELikas();

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [municipality, setMunicipality] = useState('Daet');
  const [barangay, setBarangay] = useState('Bagasbas');
  const [homeAddress, setHomeAddress] = useState('');
  const [needs, setNeeds] = useState<AccessibilityNeed[]>([]);
  const [otherNote, setOtherNote] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const barangays = CAMARINES_NORTE_MUNICIPALITIES[municipality] || ['Poblacion'];

  const toggleNeed = (flag: AccessibilityNeed) => {
    setNeeds((prev) =>
      prev.includes(flag) ? prev.filter((f) => f !== flag) : [...prev, flag]
    );
  };

  const handleRegister = async () => {
    setErrorMsg(null);
    if (!fullName.trim() || !email.trim() || password.length < 6) {
      setErrorMsg(
        'Enter your full name, a valid email address, and a password of at least 6 characters.'
      );
      return;
    }
    setSubmitting(true);
    try {
      await registerCivilian({
        email,
        password,
        fullName,
        phone,
        homeAddress,
        municipality,
        barangay,
        accessibilityNeeds: needs,
        otherAccessibilityNote: otherNote,
      });
      setPassword('');
      router.replace('/(tabs)');
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Could not create your account. Check your connection and try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScrollView
      style={styles.page}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      <SectionCard style={styles.card}>
        <BrandWordmark size="sm" />
        <View style={styles.headingBlock}>
          <Text style={styles.title}>Create your account</Text>
          <Text style={styles.sub}>
            Your profile stays private and helps match accessible shelters and family sharing.
          </Text>
        </View>

        {!firebaseConfigured && (
          <View style={styles.quietNotice}>
            <Ionicons name="information-circle-outline" size={18} color={COLORS.textSecondary} />
            <Text style={styles.noticeText}>
              Account creation is unavailable on this build. Continue as guest to use evacuation routes and hotlines now.
            </Text>
          </View>
        )}

        {errorMsg && (
          <View style={styles.errBox}>
            <Ionicons name="alert-circle-outline" size={18} color={COLORS.danger} />
            <Text style={styles.errText}>{errorMsg}</Text>
          </View>
        )}

        <View style={styles.field}>
          <Text style={styles.label}>Full name</Text>
          <TextInput
            style={styles.input}
            value={fullName}
            onChangeText={setFullName}
            placeholder="Your full name"
            placeholderTextColor={COLORS.textMuted}
          />
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Contact number (optional)</Text>
          <TextInput
            style={styles.input}
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
            placeholder="09XX XXX XXXX"
            placeholderTextColor={COLORS.textMuted}
          />
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Email address</Text>
          <TextInput
            style={styles.input}
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            placeholder="you@example.com"
            placeholderTextColor={COLORS.textMuted}
          />
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Password (6+ characters)</Text>
          <TextInput
            style={styles.input}
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            placeholder="Create a password"
            placeholderTextColor={COLORS.textMuted}
          />
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Municipality</Text>
          <View style={styles.chipWrap}>
            {Object.keys(CAMARINES_NORTE_MUNICIPALITIES).map((m) => {
              const active = m === municipality;
              return (
                <TouchableOpacity
                  key={m}
                  style={[styles.chip, active && styles.chipActive]}
                  onPress={() => {
                    setMunicipality(m);
                    setBarangay(CAMARINES_NORTE_MUNICIPALITIES[m][0]);
                  }}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>
                    {m}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Barangay</Text>
          <View style={styles.chipWrap}>
            {barangays.map((b) => {
              const active = b === barangay;
              return (
                <TouchableOpacity
                  key={b}
                  style={[styles.chip, active && styles.chipActive]}
                  onPress={() => setBarangay(b)}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>
                    {b}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Home address (optional)</Text>
          <TextInput
            style={styles.input}
            value={homeAddress}
            onChangeText={setHomeAddress}
            placeholder="Street, purok, or landmark"
            placeholderTextColor={COLORS.textMuted}
          />
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Accessibility needs (optional)</Text>
          <View style={styles.chipWrap}>
            {NEEDS.map((n) => {
              const on = needs.includes(n);
              return (
                <TouchableOpacity
                  key={n}
                  style={[styles.needChip, on && styles.needChipActive]}
                  onPress={() => toggleNeed(n)}
                >
                  <Text style={[styles.needText, on && styles.needTextActive]}>
                    {ACCESSIBILITY_NEED_LABELS[n]}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {needs.includes('other') && (
          <TextInput
            style={styles.input}
            value={otherNote}
            onChangeText={setOtherNote}
            placeholder="Describe other accessibility requirement"
            placeholderTextColor={COLORS.textMuted}
          />
        )}

        <TouchableOpacity
          style={[styles.primaryBtn, submitting && { opacity: 0.7 }]}
          onPress={handleRegister}
          disabled={submitting}
        >
          {submitting ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.primaryBtnText}>Create account</Text>
          )}
        </TouchableOpacity>

        <View style={styles.footerRow}>
          <TouchableOpacity
            style={styles.ghostBtn}
            onPress={() => router.replace('/login')}
          >
            <Text style={styles.ghostText}>Sign in instead</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.ghostBtn}
            onPress={async () => {
              await continueAsGuest(false);
              router.replace('/(tabs)');
            }}
          >
            <Text style={styles.ghostText}>Continue as guest</Text>
          </TouchableOpacity>
        </View>
      </SectionCard>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: COLORS.bg },
  content: {
    padding: SPACING.xl,
    paddingBottom: 48,
    maxWidth: 560,
    width: '100%',
    alignSelf: 'center',
  },
  card: { gap: 14, borderRadius: RADIUS.xl, padding: 24 },
  headingBlock: { gap: 4 },
  title: {
    fontSize: 26,
    fontWeight: '800',
    color: COLORS.textPrimary,
    letterSpacing: -0.5,
  },
  sub: { fontSize: 14, color: COLORS.textSecondary, lineHeight: 20 },
  quietNotice: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: RADIUS.md,
    padding: 12,
  },
  noticeText: { flex: 1, fontSize: 13, color: COLORS.textSecondary, lineHeight: 18 },
  errBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: COLORS.dangerBg,
    borderRadius: RADIUS.md,
    padding: 12,
  },
  errText: { flex: 1, fontSize: 13, color: COLORS.danger, fontWeight: '600', lineHeight: 18 },
  field: { gap: 6 },
  label: { fontSize: 13, fontWeight: '600', color: COLORS.textPrimary },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: COLORS.textPrimary,
  },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    minHeight: 38,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surface,
    justifyContent: 'center',
  },
  chipActive: { backgroundColor: COLORS.primaryDark, borderColor: COLORS.primaryDark },
  chipText: { fontSize: 13, fontWeight: '600', color: COLORS.textSecondary },
  chipTextActive: { color: '#FFFFFF' },
  needChip: {
    minHeight: 38,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceMuted,
    justifyContent: 'center',
  },
  needChipActive: { backgroundColor: COLORS.primarySoft, borderColor: COLORS.primary },
  needText: { fontSize: 13, color: COLORS.textPrimary },
  needTextActive: { color: COLORS.primaryDark, fontWeight: '600' },
  primaryBtn: {
    marginTop: 6,
    backgroundColor: COLORS.primaryDark,
    minHeight: 52,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
    marginTop: 2,
  },
  ghostBtn: {
    minHeight: 44,
    paddingHorizontal: 8,
    justifyContent: 'center',
  },
  ghostText: { color: COLORS.primary, fontWeight: '600', fontSize: 14 },
});
