import React, { useEffect } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BrandWordmark, SafetyDisclaimerCard } from '../components/CommonUI';
import { useELikas } from '../context/ELikasContext';
import { COLORS, RADIUS } from '../theme/tokens';

/**
 * Screen 1: Splash Screen
 * Restores user session and scoped local cache before routing cleanly
 * to Home or the coastal Welcome screen.
 */
export default function SplashScreen() {
  const router = useRouter();
  const { isHydrated, hasCompletedOnboarding, authSession } = useELikas();

  useEffect(() => {
    if (!isHydrated) return;
    const timer = setTimeout(() => {
      if (hasCompletedOnboarding || authSession.mode === 'authenticated') {
        router.replace('/(tabs)');
      } else {
        router.replace('/onboarding');
      }
    }, 550);
    return () => clearTimeout(timer);
  }, [isHydrated, hasCompletedOnboarding, authSession.mode, router]);

  return (
    <SafeAreaView style={styles.page}>
      <View style={styles.center}>
        <BrandWordmark size="lg" />
        <Text style={styles.subtitle}>
          Hazard-aware evacuation guidance for your community
        </Text>

        <View style={styles.loaderWrap}>
          <ActivityIndicator size="small" color={COLORS.primary} />
          <Text style={styles.statusText}>
            {isHydrated ? 'Opening workspace…' : 'Preparing local safety data…'}
          </Text>
        </View>

        {isHydrated && (
          <TouchableOpacity
            style={styles.continueBtn}
            onPress={() =>
              router.replace(hasCompletedOnboarding ? '/(tabs)' : '/onboarding')
            }
          >
            <Text style={styles.continueText}>Continue</Text>
          </TouchableOpacity>
        )}
      </View>

      <View style={styles.footer}>
        <SafetyDisclaimerCard />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: COLORS.bg,
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingVertical: 20,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
  },
  subtitle: {
    color: COLORS.textSecondary,
    fontSize: 15,
    textAlign: 'center',
    lineHeight: 22,
    maxWidth: 280,
  },
  loaderWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 12,
  },
  statusText: {
    color: COLORS.textMuted,
    fontSize: 13,
  },
  continueBtn: {
    marginTop: 8,
    backgroundColor: COLORS.primaryDark,
    paddingHorizontal: 24,
    minHeight: 48,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  continueText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 15,
  },
  footer: {
    paddingBottom: 6,
  },
});
