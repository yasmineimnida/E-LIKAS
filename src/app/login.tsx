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
import { COLORS, RADIUS, SPACING } from '../theme/tokens';

/**
 * Screen 3: Sign In Screen
 * Connects to real Firebase Email/Password authentication.
 * Never stores passwords or fakes authentication on error.
 */
export default function LoginScreen() {
  const router = useRouter();
  const { firebaseConfigured, signInWithEmail, continueAsGuest } = useELikas();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSignIn = async () => {
    setErrorMsg(null);
    if (!email.trim() || !password) {
      setErrorMsg('Enter both your email address and password.');
      return;
    }
    setSubmitting(true);
    try {
      await signInWithEmail(email, password);
      setPassword('');
      router.replace('/(tabs)');
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Could not sign in. Check your details and connection.'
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
          <Text style={styles.title}>Welcome back</Text>
          <Text style={styles.sub}>
            Access your safety profile, family sharing, and personal check-in history.
          </Text>
        </View>

        {!firebaseConfigured && (
          <View style={styles.quietNotice}>
            <Ionicons name="information-circle-outline" size={18} color={COLORS.textSecondary} />
            <Text style={styles.noticeText}>
              Account sign-in is unavailable on this build. Continue as guest to browse routes, shelters, and hotlines.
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
          <Text style={styles.label}>Email address</Text>
          <TextInput
            style={styles.input}
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            autoComplete="email"
            placeholder="you@example.com"
            placeholderTextColor={COLORS.textMuted}
          />
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Password</Text>
          <TextInput
            style={styles.input}
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoComplete="password"
            placeholder="Enter password"
            placeholderTextColor={COLORS.textMuted}
          />
        </View>

        <TouchableOpacity
          style={[styles.primaryBtn, submitting && { opacity: 0.7 }]}
          onPress={handleSignIn}
          disabled={submitting}
        >
          {submitting ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.primaryBtnText}>Sign in</Text>
          )}
        </TouchableOpacity>

        <View style={styles.divider} />

        <View style={styles.footerActions}>
          <TouchableOpacity
            style={styles.secondaryBtn}
            onPress={() => router.replace('/register')}
          >
            <Text style={styles.secondaryBtnText}>Create account</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.ghostBtn}
            onPress={async () => {
              await continueAsGuest(false);
              router.replace('/(tabs)');
            }}
          >
            <Text style={styles.ghostBtnText}>Continue as guest</Text>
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
    paddingVertical: 28,
    maxWidth: 480,
    width: '100%',
    alignSelf: 'center',
  },
  card: { gap: 16, borderRadius: RADIUS.xl, padding: 24 },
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
  primaryBtn: {
    backgroundColor: COLORS.primaryDark,
    minHeight: 52,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  primaryBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  divider: { height: 1, backgroundColor: COLORS.border },
  footerActions: { gap: 10 },
  secondaryBtn: {
    minHeight: 48,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: { color: COLORS.textPrimary, fontSize: 15, fontWeight: '600' },
  ghostBtn: {
    minHeight: 48,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ghostBtnText: { color: COLORS.primary, fontSize: 14, fontWeight: '600' },
});
