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
import { COLORS, RADIUS, SPACING } from '../theme/tokens';

/**
 * Screen 3: Login Screen (Civilian Only)
 * Connects to real Firebase Email/Password Auth. Never stores passwords or
 * simulates authentication on error.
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
      setErrorMsg('Please enter both your email address and password.');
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
          : 'Unable to sign in. Verify your credentials and internet connection.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <SectionCard style={{ gap: 14 }}>
        <View style={styles.headerRow}>
          <Ionicons name="shield-checkmark" size={28} color={COLORS.navy900} />
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>Sign In to e-Likas</Text>
            <Text style={styles.sub}>
              Access your personal safety profile, emergency contacts, and evacuation history.
            </Text>
          </View>
        </View>

        {!firebaseConfigured && (
          <View style={styles.warnBox}>
            <Ionicons name="warning" size={18} color={COLORS.warning} />
            <Text style={styles.warnText}>
              Firebase Authentication is not configured in .env yet. Sign-in requires real
              Firebase credentials. You can continue immediately in Guest Mode below.
            </Text>
          </View>
        )}

        {errorMsg && (
          <View style={styles.errBox}>
            <Ionicons name="alert-circle" size={18} color={COLORS.danger} />
            <Text style={styles.errText}>{errorMsg}</Text>
          </View>
        )}

        <View style={styles.field}>
          <Text style={styles.label}>Email Address</Text>
          <TextInput
            style={styles.input}
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            autoComplete="email"
            placeholder="you@example.com"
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
            <Text style={styles.primaryBtnText}>Sign In</Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.linkBtn}
          onPress={() => router.replace('/register')}
        >
          <Text style={styles.linkText}>
            Need an account? Create Civilian Account
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.guestBtn}
          onPress={async () => {
            await continueAsGuest(false);
            router.replace('/(tabs)');
          }}
        >
          <Text style={styles.guestBtnText}>
            Continue Without Account (Guest Mode)
          </Text>
        </TouchableOpacity>
      </SectionCard>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: SPACING.lg, maxWidth: 520, width: '100%', alignSelf: 'center' },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { fontSize: 20, fontWeight: '900', color: COLORS.textPrimary },
  sub: { fontSize: 13, color: COLORS.textSecondary, marginTop: 2 },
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
  field: { gap: 5 },
  label: { fontSize: 13, fontWeight: '700', color: COLORS.textPrimary },
  input: {
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 14,
    color: COLORS.textPrimary,
  },
  primaryBtn: {
    backgroundColor: COLORS.navy900,
    paddingVertical: 14,
    borderRadius: RADIUS.md,
    alignItems: 'center',
  },
  primaryBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
  linkBtn: { alignItems: 'center', paddingVertical: 6 },
  linkText: { color: COLORS.info, fontWeight: '700', fontSize: 13 },
  guestBtn: {
    backgroundColor: COLORS.safeBg,
    borderColor: COLORS.safeBorder,
    borderWidth: 1,
    paddingVertical: 12,
    borderRadius: RADIUS.md,
    alignItems: 'center',
  },
  guestBtnText: { color: COLORS.safe, fontWeight: '800', fontSize: 13 },
});
