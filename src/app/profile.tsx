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
 * Screen 14: Civilian Safety Profile
 * Owner-only personal safety & accessibility profile (no role field).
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
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <SectionCard accessibilityPrefs={prefs} style={{ gap: 10 }}>
        <View style={styles.rowBetween}>
          <Text style={[styles.title, { fontSize: scaledFont(17, prefs) }]}>
            Civilian Safety Profile
          </Text>
          <Badge
            label={authSession.mode === 'authenticated' ? 'REGISTERED' : 'GUEST MODE'}
            color={authSession.mode === 'authenticated' ? COLORS.safe : COLORS.info}
            bg={authSession.mode === 'authenticated' ? COLORS.safeBg : COLORS.infoBg}
          />
        </View>
        <Text style={styles.subText}>
          Strictly private to your account. Used to personalize shelter accessibility matches and emergency alert relevance.
        </Text>

        {authSession.mode === 'guest' && (
          <View style={styles.rowGap}>
            <TouchableOpacity
              style={styles.smallBtn}
              onPress={() => router.push('/register')}
            >
              <Text style={styles.btnText}>Create Account</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.outlineBtn}
              onPress={() => router.push('/login')}
            >
              <Text style={styles.outlineBtnText}>Sign In</Text>
            </TouchableOpacity>
          </View>
        )}

        <Text style={styles.label}>Full Name</Text>
        <TextInput style={styles.input} value={fullName} onChangeText={setFullName} />

        <Text style={styles.label}>Contact Number</Text>
        <TextInput
          style={styles.input}
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
        />

        {authSession.email && (
          <View style={styles.verifyCard}>
            <View style={styles.rowBetween}>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>Email Address</Text>
                <Text style={styles.readOnly}>{authSession.email}</Text>
              </View>
              <Badge
                label={authSession.emailVerified ? 'EMAIL VERIFIED' : 'UNVERIFIED'}
                color={authSession.emailVerified ? COLORS.safe : COLORS.warning}
                bg={authSession.emailVerified ? COLORS.safeBg : COLORS.warningBg}
              />
            </View>
            {!authSession.emailVerified && (
              <>
                <Text style={styles.subText}>
                  Verify your email address before accepting email-matched family location sharing invitations.
                </Text>
                <View style={styles.rowGap}>
                  <TouchableOpacity
                    style={styles.smallBtn}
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
                    <Text style={styles.btnText}>Send Verification Email</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.outlineBtn}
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
                    <Text style={styles.outlineBtnText}>Refresh Status</Text>
                  </TouchableOpacity>
                </View>
              </>
            )}
          </View>
        )}

        <Text style={styles.label}>Municipality (Camarines Norte)</Text>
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
              <Text style={[styles.chipText, m === municipality && { color: '#FFFFFF' }]}>
                {m}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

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
                <Text style={[styles.chipText, b === barangay && { color: '#FFFFFF' }]}>
                  {b}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        <Text style={styles.label}>Home Address</Text>
        <TextInput
          style={styles.input}
          value={homeAddress}
          onChangeText={setHomeAddress}
        />

        <Text style={styles.label}>Optional Accessibility &amp; Assistance Needs</Text>
        <View style={styles.chipWrap}>
          {ALL_NEEDS.map((n) => {
            const on = needs.includes(n);
            return (
              <TouchableOpacity
                key={n}
                style={[styles.needChip, on && styles.needChipOn]}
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
            placeholder="Additional accessibility note"
          />
        )}

        <TouchableOpacity style={styles.saveBtn} onPress={handleSave}>
          <Text style={styles.btnText}>Save Safety Profile</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.outlineBtn}
          onPress={() => router.push('/accessibility')}
        >
          <Text style={styles.outlineBtnText}>Open Display &amp; Accessibility Settings</Text>
        </TouchableOpacity>

        {authSession.mode === 'authenticated' && (
          <TouchableOpacity
            style={styles.signOutBtn}
            onPress={async () => {
              await signOutUser();
              router.replace('/onboarding');
            }}
          >
            <Text style={styles.signOutText}>Sign Out</Text>
          </TouchableOpacity>
        )}
      </SectionCard>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: SPACING.md, paddingBottom: 40, maxWidth: 740, width: '100%', alignSelf: 'center' },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  rowGap: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { fontWeight: '900', color: COLORS.textPrimary },
  subText: { fontSize: 12, color: COLORS.textSecondary, lineHeight: 17 },
  label: { fontSize: 12, fontWeight: '700', color: COLORS.textPrimary, marginTop: 4 },
  readOnly: { fontSize: 13, color: COLORS.textSecondary, fontWeight: '700' },
  verifyCard: {
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    padding: 10,
    gap: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 11,
    paddingVertical: 10,
    fontSize: 14,
  },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surfaceMuted,
  },
  chipOn: { backgroundColor: COLORS.navy900, borderColor: COLORS.navy900 },
  chipText: { fontSize: 12, fontWeight: '700', color: COLORS.textSecondary },
  needChip: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceMuted,
  },
  needChipOn: { backgroundColor: COLORS.violetBg, borderColor: COLORS.violet },
  needText: { fontSize: 12, color: COLORS.textPrimary },
  smallBtn: { backgroundColor: COLORS.navy900, paddingHorizontal: 12, paddingVertical: 9, borderRadius: RADIUS.sm },
  saveBtn: { backgroundColor: COLORS.safe, paddingVertical: 13, borderRadius: RADIUS.md, alignItems: 'center', marginTop: 6 },
  btnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  outlineBtn: {
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    paddingVertical: 11,
    paddingHorizontal: 12,
    borderRadius: RADIUS.md,
    alignItems: 'center',
  },
  outlineBtnText: { color: COLORS.navy900, fontSize: 13, fontWeight: '800' },
  signOutBtn: {
    backgroundColor: COLORS.dangerBg,
    borderColor: COLORS.dangerBorder,
    borderWidth: 1,
    paddingVertical: 12,
    borderRadius: RADIUS.md,
    alignItems: 'center',
  },
  signOutText: { color: COLORS.danger, fontSize: 13, fontWeight: '800' },
});
