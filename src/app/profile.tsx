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
import { Badge, SectionCard } from '../components/CommonUI';
import { useELikas } from '../context/ELikasContext';
import { CAMARINES_NORTE_MUNICIPALITIES } from '../data/camarinesNorteReference';
import {
  ACCESSIBILITY_NEED_LABELS,
  COLORS,
  RADIUS,
  scaledFont,
  SPACING,
  touchMinHeight,
} from '../theme/tokens';
import type { AccessibilityNeed } from '../types/models';

const ALL_NEEDS: AccessibilityNeed[] = [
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
 * Screen 14: Safety Profile
 */
export default function CivilianSafetyProfileScreen() {
  const router = useRouter();
  const {
    authSession,
    profile,
    updateCivilianProfile,
    sendVerificationEmail,
    refreshEmailVerification,
    signOutUser,
  } = useELikas();
  const prefs = profile.accessibilityPrefs;
  const minH = touchMinHeight(prefs);

  const [fullName, setFullName] = useState(profile.fullName);
  const [phone, setPhone] = useState(profile.phone);
  const [municipality, setMunicipality] = useState(profile.municipality);
  const [barangay, setBarangay] = useState(profile.barangay);
  const [homeAddress, setHomeAddress] = useState(profile.homeAddress);
  const [needs, setNeeds] = useState<AccessibilityNeed[]>(profile.accessibilityNeeds);
  const [otherNote, setOtherNote] = useState(profile.otherAccessibilityNote);
  const [verifying, setVerifying] = useState(false);

  const barangays = municipality ? CAMARINES_NORTE_MUNICIPALITIES[municipality] || [] : [];

  const toggleNeed = (flag: AccessibilityNeed) => {
    setNeeds((prev) =>
      prev.includes(flag) ? prev.filter((x) => x !== flag) : [...prev, flag]
    );
  };

  const handleSave = async () => {
    await updateCivilianProfile({
      fullName,
      phone,
      municipality,
      barangay,
      homeAddress,
      accessibilityNeeds: needs,
      otherAccessibilityNote: otherNote,
    });
  };

  return (
    <ScrollView
      style={styles.page}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <SectionCard accessibilityPrefs={prefs} style={{ gap: 14 }}>
        <View style={styles.rowBetween}>
          <Text style={[styles.subText, { flex: 1 }]}>
            Private to you. Used to match accessible shelters and relevant alerts.
          </Text>
          <Badge
            label={authSession.mode === 'authenticated' ? 'Signed in' : 'Guest'}
            color={authSession.mode === 'authenticated' ? COLORS.primaryDark : COLORS.textSecondary}
            bg={authSession.mode === 'authenticated' ? COLORS.primarySoft : COLORS.surfaceMuted}
          />
        </View>

        {authSession.mode === 'guest' && (
          <View style={styles.rowGap}>
            <TouchableOpacity
              style={[styles.primaryBtn, { flex: 1, minHeight: minH }]}
              onPress={() => router.push('/register')}
            >
              <Text style={styles.btnText}>Create account</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.outlineBtn, { flex: 1, minHeight: minH }]}
              onPress={() => router.push('/login')}
            >
              <Text style={styles.outlineBtnText}>Sign in</Text>
            </TouchableOpacity>
          </View>
        )}

        <View style={styles.field}>
          <Text style={styles.label}>Full name</Text>
          <TextInput
            style={styles.input}
            value={fullName}
            onChangeText={setFullName}
            placeholder="Your name"
            placeholderTextColor={COLORS.textMuted}
          />
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Contact number</Text>
          <TextInput
            style={styles.input}
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
            placeholder="09XX XXX XXXX"
            placeholderTextColor={COLORS.textMuted}
          />
        </View>

        {authSession.email && (
          <View style={styles.verifyCard}>
            <View style={styles.rowBetween}>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>Email address</Text>
                <Text style={styles.readOnly}>{authSession.email}</Text>
              </View>
              <Badge
                label={authSession.emailVerified ? 'Verified' : 'Unverified'}
                color={authSession.emailVerified ? COLORS.safe : COLORS.warning}
                bg={authSession.emailVerified ? COLORS.safeBg : COLORS.warningBg}
              />
            </View>
            {!authSession.emailVerified && (
              <>
                <Text style={styles.subText}>
                  Verify your email before accepting family location sharing invitations.
                </Text>
                <View style={styles.rowGap}>
                  <TouchableOpacity
                    style={styles.smallPrimaryBtn}
                    disabled={verifying}
                    onPress={async () => {
                      setVerifying(true);
                      try {
                        await sendVerificationEmail();
                      } finally {
                        setVerifying(false);
                      }
                    }}
                  >
                    <Text style={styles.btnText}>Send verification email</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.smallOutlineBtn}
                    disabled={verifying}
                    onPress={async () => {
                      setVerifying(true);
                      try {
                        await refreshEmailVerification();
                      } finally {
                        setVerifying(false);
                      }
                    }}
                  >
                    <Text style={styles.outlineBtnText}>Refresh status</Text>
                  </TouchableOpacity>
                </View>
              </>
            )}
          </View>
        )}

        <View style={styles.field}>
          <Text style={styles.label}>Municipality</Text>
          <View style={styles.chipWrap}>
            {Object.keys(CAMARINES_NORTE_MUNICIPALITIES).map((m) => (
              <TouchableOpacity
                key={m}
                style={[styles.chip, m === municipality && styles.chipOn]}
                onPress={() => {
                  setMunicipality(m);
                  setBarangay(CAMARINES_NORTE_MUNICIPALITIES[m][0]);
                }}
              >
                <Text style={[styles.chipText, m === municipality && styles.chipTextOn]}>
                  {m}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Barangay</Text>
          {barangays.length === 0 ? (
            <Text style={styles.subText}>Select a municipality above to choose your barangay.</Text>
          ) : (
            <View style={styles.chipWrap}>
              {barangays.map((b) => (
                <TouchableOpacity
                  key={b}
                  style={[styles.chip, b === barangay && styles.chipOn]}
                  onPress={() => setBarangay(b)}
                >
                  <Text style={[styles.chipText, b === barangay && styles.chipTextOn]}>
                    {b}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Home address</Text>
          <TextInput
            style={styles.input}
            value={homeAddress}
            onChangeText={setHomeAddress}
            placeholder="Street, purok, or landmark"
            placeholderTextColor={COLORS.textMuted}
          />
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Accessibility &amp; assistance needs</Text>
          <View style={styles.chipWrap}>
            {ALL_NEEDS.map((n) => {
              const on = needs.includes(n);
              return (
                <TouchableOpacity
                  key={n}
                  style={[styles.needChip, on && styles.needChipOn]}
                  onPress={() => toggleNeed(n)}
                >
                  <Text style={[styles.needText, on && styles.needTextOn]}>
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
            placeholder="Additional accessibility note"
            placeholderTextColor={COLORS.textMuted}
          />
        )}

        <TouchableOpacity style={[styles.primaryBtn, { minHeight: minH }]} onPress={handleSave}>
          <Text style={[styles.btnText, { fontSize: scaledFont(15, prefs) }]}>Save profile</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.outlineBtn, { minHeight: minH }]}
          onPress={() => router.push('/accessibility')}
        >
          <Text style={styles.outlineBtnText}>Display &amp; text size settings</Text>
        </TouchableOpacity>

        {authSession.mode === 'authenticated' && (
          <TouchableOpacity
            style={[styles.signOutBtn, { minHeight: minH }]}
            onPress={async () => {
              await signOutUser();
              router.replace('/onboarding');
            }}
          >
            <Text style={styles.signOutText}>Sign out</Text>
          </TouchableOpacity>
        )}
      </SectionCard>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: COLORS.bg },
  content: {
    padding: SPACING.lg,
    paddingBottom: 40,
    maxWidth: 740,
    width: '100%',
    alignSelf: 'center',
  },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  rowGap: { flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
  subText: { fontSize: 13, color: COLORS.textSecondary, lineHeight: 19 },
  field: { gap: 6 },
  label: { fontSize: 13, fontWeight: '600', color: COLORS.textPrimary },
  readOnly: { fontSize: 14, color: COLORS.textPrimary, fontWeight: '600', marginTop: 2 },
  verifyCard: {
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: RADIUS.md,
    padding: 14,
    gap: 10,
  },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 15,
    color: COLORS.textPrimary,
  },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    minHeight: 38,
    paddingHorizontal: 13,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surface,
    justifyContent: 'center',
  },
  chipOn: { backgroundColor: COLORS.primaryDark, borderColor: COLORS.primaryDark },
  chipText: { fontSize: 13, fontWeight: '600', color: COLORS.textSecondary },
  chipTextOn: { color: '#FFFFFF' },
  needChip: {
    minHeight: 38,
    paddingHorizontal: 12,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceMuted,
    justifyContent: 'center',
  },
  needChipOn: { backgroundColor: COLORS.primarySoft, borderColor: COLORS.primary },
  needText: { fontSize: 13, color: COLORS.textPrimary },
  needTextOn: { color: COLORS.primaryDark, fontWeight: '600' },
  primaryBtn: {
    backgroundColor: COLORS.primaryDark,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  smallPrimaryBtn: {
    minHeight: 40,
    backgroundColor: COLORS.primaryDark,
    paddingHorizontal: 14,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  smallOutlineBtn: {
    minHeight: 40,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    paddingHorizontal: 14,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '600' },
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
  signOutBtn: {
    backgroundColor: COLORS.dangerBg,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  signOutText: { color: COLORS.danger, fontSize: 14, fontWeight: '600' },
});
