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
import { SectionCard } from '../components/CommonUI';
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
 * Screen 4: Civilian Registration Screen
 * Single civilian account type only (no role picker).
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
        'Enter your full name, valid email address, and a password of at least 6 characters.'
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
          : 'Account registration failed. Check Firebase configuration and try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <SectionCard style={{ gap: 12 }}>
        <Text style={styles.title}>Civilian Account Registration</Text>
        <Text style={styles.sub}>
          Your profile stays strictly private to your account and helps recommend accessible evacuation destinations.
        </Text>

        {!firebaseConfigured && (
          <View style={styles.warnBox}>
            <Ionicons name="warning" size={18} color={COLORS.warning} />
            <Text style={styles.warnText}>
              Firebase Authentication is not configured in .env. Account creation requires live Firebase credentials; you can continue in Guest Mode below.
            </Text>
          </View>
        )}

        {errorMsg && (
          <View style={styles.errBox}>
            <Ionicons name="alert-circle" size={18} color={COLORS.danger} />
            <Text style={styles.errText}>{errorMsg}</Text>
          </View>
        )}

        <Text style={styles.label}>Full Name *</Text>
        <TextInput
          style={styles.input}
          value={fullName}
          onChangeText={setFullName}
          placeholder="Full Name"
        />

        <Text style={styles.label}>Contact Number</Text>
        <TextInput
          style={styles.input}
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
          placeholder="09XX-XXX-XXXX"
        />

        <Text style={styles.label}>Email Address *</Text>
        <TextInput
          style={styles.input}
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
          placeholder="you@example.com"
        />

        <Text style={styles.label}>Password (min. 6 characters) *</Text>
        <TextInput
          style={styles.input}
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          placeholder="Create a secure password"
        />

        <Text style={styles.label}>Municipality (Camarines Norte)</Text>
        <View style={styles.chipWrap}>
          {Object.keys(CAMARINES_NORTE_MUNICIPALITIES).map((m) => (
            <TouchableOpacity
              key={m}
              style={[styles.chip, m === municipality && styles.chipActive]}
              onPress={() => {
                setMunicipality(m);
                setBarangay(CAMARINES_NORTE_MUNICIPALITIES[m][0]);
              }}
            >
              <Text style={[styles.chipText, m === municipality && { color: '#FFFFFF' }]}>
                {m}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.label}>Barangay</Text>
        <View style={styles.chipWrap}>
          {barangays.map((b) => (
            <TouchableOpacity
              key={b}
              style={[styles.chip, b === barangay && styles.chipActive]}
              onPress={() => setBarangay(b)}
            >
              <Text style={[styles.chipText, b === barangay && { color: '#FFFFFF' }]}>
                {b}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.label}>Home Address</Text>
        <TextInput
          style={styles.input}
          value={homeAddress}
          onChangeText={setHomeAddress}
          placeholder="Street / Purok / Landmark"
        />

        <Text style={styles.label}>Optional Accessibility &amp; Assistance Needs</Text>
        <View style={styles.chipWrap}>
          {NEEDS.map((n) => {
            const on = needs.includes(n);
            return (
              <TouchableOpacity
                key={n}
                style={[styles.needChip, on && styles.needChipActive]}
                onPress={() => toggleNeed(n)}
              >
                <Text
                  style={[
                    styles.needText,
                    on && { color: COLORS.violet, fontWeight: '800' },
                  ]}
                >
                  {on ? '✓ ' : ''}
                  {ACCESSIBILITY_NEED_LABELS[n]}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {needs.includes('other') && (
          <TextInput
            style={styles.input}
            value={otherNote}
            onChangeText={setOtherNote}
            placeholder="Describe other accessibility requirement"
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
            <Text style={styles.primaryBtnText}>Create Account</Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.guestBtn}
          onPress={async () => {
            await continueAsGuest(false);
            router.replace('/(tabs)');
          }}
        >
          <Text style={styles.guestText}>Or Continue as Guest</Text>
        </TouchableOpacity>
      </SectionCard>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: SPACING.lg, paddingBottom: 48, maxWidth: 680, width: '100%', alignSelf: 'center' },
  title: { fontSize: 20, fontWeight: '900', color: COLORS.textPrimary },
  sub: { fontSize: 13, color: COLORS.textSecondary, lineHeight: 18 },
  warnBox: {
    flexDirection: 'row',
    gap: 8,
    backgroundColor: COLORS.warningBg,
    borderColor: COLORS.warningBorder,
    borderWidth: 1,
    borderRadius: RADIUS.md,
    padding: 10,
  },
  warnText: { flex: 1, fontSize: 12, color: '#92400E', lineHeight: 17 },
  errBox: {
    flexDirection: 'row',
    gap: 8,
    backgroundColor: COLORS.dangerBg,
    borderColor: COLORS.dangerBorder,
    borderWidth: 1,
    borderRadius: RADIUS.md,
    padding: 10,
  },
  errText: { flex: 1, fontSize: 12, color: COLORS.danger, fontWeight: '700' },
  label: { fontSize: 12, fontWeight: '700', color: COLORS.textPrimary, marginTop: 4 },
  input: {
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: COLORS.textPrimary,
  },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  chip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surfaceMuted,
  },
  chipActive: { backgroundColor: COLORS.navy900, borderColor: COLORS.navy900 },
  chipText: { fontSize: 12, fontWeight: '700', color: COLORS.textSecondary },
  needChip: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceMuted,
  },
  needChipActive: { backgroundColor: COLORS.violetBg, borderColor: COLORS.violet },
  needText: { fontSize: 12, color: COLORS.textPrimary },
  primaryBtn: {
    marginTop: 8,
    backgroundColor: COLORS.safe,
    paddingVertical: 14,
    borderRadius: RADIUS.md,
    alignItems: 'center',
  },
  primaryBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
  guestBtn: { alignItems: 'center', paddingVertical: 10 },
  guestText: { color: COLORS.info, fontWeight: '700', fontSize: 13 },
});
