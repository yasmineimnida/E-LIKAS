import React, { useEffect } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useELikas } from '../context/ELikasContext';
import { COLORS, OFFICIAL_SAFETY_DISCLAIMER, RADIUS } from '../theme/tokens';

/**
 * Screen 1: Splash Screen
 * Restores user session and scoped offline cache before navigating cleanly
 * to either the Civilian Dashboard or Phase 1 Onboarding.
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
    }, 650);
    return () => clearTimeout(timer);
  }, [isHydrated, hasCompletedOnboarding, authSession.mode, router]);

  return (
    <View style={styles.page}>
      <View style={styles.logoWrap}>
        <Ionicons name="navigate-circle" size={64} color="#34D399" />
        <Text style={styles.title}>e-Likas</Text>
        <Text style={styles.subtitle}>
          Civilian Disaster Evacuation &amp; Safety Companion
        </Text>
      </View>

      <View style={styles.loaderBox}>
        <ActivityIndicator size="large" color="#34D399" />
        <Text style={styles.statusText}>
          {isHydrated
            ? 'Ready — loading your civilian safety workspace...'
            : 'Restoring encrypted local cache and session...'}
        </Text>
      </View>

      {isHydrated && (
        <TouchableOpacity
          style={styles.continueBtn}
          onPress={() =>
            router.replace(hasCompletedOnboarding ? '/(tabs)' : '/onboarding')
          }
        >
          <Text style={styles.continueText}>Continue Now</Text>
        </TouchableOpacity>
      )}

      <Text style={styles.disclaimer}>{OFFICIAL_SAFETY_DISCLAIMER}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: COLORS.navy900,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 28,
    gap: 24,
  },
  logoWrap: { alignItems: 'center', gap: 8 },
  title: { color: '#FFFFFF', fontSize: 36, fontWeight: '900', letterSpacing: -0.5 },
  subtitle: { color: '#BAE6FD', fontSize: 15, fontWeight: '600', textAlign: 'center' },
  loaderBox: { alignItems: 'center', gap: 10 },
  statusText: { color: '#CBD5E1', fontSize: 13, textAlign: 'center' },
  continueBtn: {
    backgroundColor: COLORS.safe,
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: RADIUS.pill,
  },
  continueText: { color: '#FFFFFF', fontWeight: '800', fontSize: 14 },
  disclaimer: {
    position: 'absolute',
    bottom: 24,
    left: 24,
    right: 24,
    color: '#94A3B8',
    fontSize: 11,
    textAlign: 'center',
    lineHeight: 16,
  },
});
