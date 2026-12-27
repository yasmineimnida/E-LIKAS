import React, { useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafetyDisclaimerCard, SectionCard } from '../components/CommonUI';
import { useELikas } from '../context/ELikasContext';
import { COLORS, RADIUS, SPACING } from '../theme/tokens';

/**
 * Screen 2: Civilian Onboarding Screen (Phase 1)
 * Explains e-Likas civilian-only mission, requests optional GPS & notification
 * permissions, offers offline map pre-caching, and provides Guest, Register,
 * and Sign In entry paths without requiring credentials or GPS.
 */
export default function OnboardingScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isWide = width >= 860;
  const {
    gpsPermission,
    notificationPermission,
    cacheSavedAt,
    requestDeviceGps,
    requestNotificationPermissions,
    downloadOfflineCacheNow,
    continueAsGuest,
  } = useELikas();

  const [caching, setCaching] = useState(false);

  const handleCacheMap = async () => {
    setCaching(true);
    try {
      await downloadOfflineCacheNow();
    } finally {
      setCaching(false);
    }
  };

  return (
    <ScrollView
      style={styles.page}
      contentContainerStyle={[styles.content, isWide && styles.contentWide]}
    >
      <View style={styles.hero}>
        <View style={styles.brandRow}>
          <Ionicons name="navigate-circle" size={32} color="#34D399" />
          <View style={{ flex: 1 }}>
            <Text style={styles.brandTitle}>e-Likas</Text>
            <Text style={styles.brandTag}>CIVILIAN SAFETY &amp; EVACUATION APP</Text>
          </View>
        </View>
        <Text style={styles.heroHeadline}>
          Hazard-avoiding evacuation routes and verified emergency hotlines for civilians.
        </Text>
      </View>

      {/* Primary Entry Paths — visible immediately at 390×844 without scrolling */}
      <SectionCard style={{ gap: 10 }}>
        <Text style={styles.sectionTitle}>Start Immediately</Text>

        <TouchableOpacity
          style={styles.guestBtn}
          onPress={async () => {
            await continueAsGuest(false);
            router.replace('/(tabs)');
          }}
        >
          <Ionicons name="shield-checkmark" size={20} color={COLORS.safe} />
          <View style={{ flex: 1 }}>
            <Text style={styles.guestTitle}>
              Continue as Guest (No Account or GPS Required)
            </Text>
            <Text style={styles.guestSub}>
              Offline hotlines, cached maps, and manual planning without signing in.
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={COLORS.safe} />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.demoBtn}
          onPress={async () => {
            await continueAsGuest(true);
            router.replace('/(tabs)');
          }}
        >
          <Ionicons name="flask" size={18} color={COLORS.violet} />
          <View style={{ flex: 1 }}>
            <Text style={styles.demoTitle}>
              Try Isolated Demonstration Mode
            </Text>
            <Text style={styles.guestSub}>
              Clearly labeled sample Camarines Norte hazards, shelters, and rerouting.
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={COLORS.violet} />
        </TouchableOpacity>

        <View style={styles.divider} />

        <View style={styles.authRow}>
          <TouchableOpacity
            style={[styles.primaryBtn, { flex: 1 }]}
            onPress={() => router.push('/register')}
          >
            <Ionicons name="person-add" size={18} color="#FFFFFF" />
            <Text style={styles.primaryBtnText}>Create Account</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.secondaryBtn, { flex: 1 }]}
            onPress={() => router.push('/login')}
          >
            <Ionicons name="log-in" size={18} color={COLORS.navy900} />
            <Text style={styles.secondaryBtnText}>Sign In</Text>
          </TouchableOpacity>
        </View>
      </SectionCard>

      {/* Permission & Offline Readiness Setup */}
      <SectionCard style={{ gap: 12 }}>
        <Text style={styles.sectionTitle}>Optional Pre-Disaster Readiness</Text>
        <Text style={styles.sectionSub}>
          You can skip any permission below and still browse emergency hotlines,
          shelters, and manual evacuation planning.
        </Text>

        <View style={styles.permRow}>
          <Ionicons name="locate" size={22} color={COLORS.info} />
          <View style={{ flex: 1 }}>
            <Text style={styles.permTitle}>Device GPS Location</Text>
            <Text style={styles.permSub}>
              Status: {gpsPermission.toUpperCase()} — Used to calculate safe routes from your
              real location. Never fabricated if denied.
            </Text>
          </View>
          <TouchableOpacity style={styles.permBtn} onPress={requestDeviceGps}>
            <Text style={styles.permBtnText}>
              {gpsPermission === 'granted' ? 'Locked' : 'Allow GPS'}
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.permRow}>
          <Ionicons name="notifications" size={22} color={COLORS.warning} />
          <View style={{ flex: 1 }}>
            <Text style={styles.permTitle}>Disaster Safety Alerts</Text>
            <Text style={styles.permSub}>
              Status: {notificationPermission.toUpperCase()} — Receive location-relevant hazard
              and route safety alerts.
            </Text>
          </View>
          <TouchableOpacity
            style={styles.permBtn}
            onPress={requestNotificationPermissions}
          >
            <Text style={styles.permBtnText}>
              {notificationPermission === 'granted' ? 'Enabled' : 'Enable'}
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.permRow}>
          <Ionicons name="download" size={22} color={COLORS.safe} />
          <View style={{ flex: 1 }}>
            <Text style={styles.permTitle}>Offline Camarines Norte Map &amp; Hotlines</Text>
            <Text style={styles.permSub}>
              {cacheSavedAt
                ? `Cached locally at ${new Date(cacheSavedAt).toLocaleTimeString()}`
                : 'Pre-save road network and verified emergency hotlines for low-connectivity outages.'}
            </Text>
          </View>
          <TouchableOpacity
            style={styles.permBtn}
            onPress={handleCacheMap}
            disabled={caching}
          >
            <Text style={styles.permBtnText}>
              {caching ? 'Saving...' : 'Cache Now'}
            </Text>
          </TouchableOpacity>
        </View>
      </SectionCard>

      <SafetyDisclaimerCard />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: SPACING.lg, paddingBottom: 44, gap: 16 },
  contentWide: { maxWidth: 820, width: '100%', alignSelf: 'center', paddingVertical: 28 },
  hero: {
    backgroundColor: COLORS.navy900,
    borderRadius: RADIUS.xl,
    padding: 16,
    gap: 8,
  },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  brandTitle: { color: '#FFFFFF', fontSize: 21, fontWeight: '900' },
  brandTag: { color: '#34D399', fontSize: 10, fontWeight: '800', letterSpacing: 1 },
  heroHeadline: { color: '#E2E8F0', fontSize: 15, fontWeight: '700', lineHeight: 21 },
  authRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  sectionTitle: { fontSize: 16, fontWeight: '800', color: COLORS.textPrimary },
  sectionSub: { fontSize: 13, color: COLORS.textSecondary, lineHeight: 18 },
  permRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: COLORS.surfaceMuted,
    padding: 12,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  permTitle: { fontSize: 14, fontWeight: '800', color: COLORS.textPrimary },
  permSub: { fontSize: 12, color: COLORS.textSecondary, marginTop: 2, lineHeight: 16 },
  permBtn: {
    backgroundColor: COLORS.navy900,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: RADIUS.sm,
  },
  permBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  primaryBtn: {
    backgroundColor: COLORS.navy900,
    paddingVertical: 15,
    borderRadius: RADIUS.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
  secondaryBtn: {
    backgroundColor: COLORS.navy100,
    paddingVertical: 14,
    borderRadius: RADIUS.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  secondaryBtnText: { color: COLORS.navy900, fontSize: 15, fontWeight: '800' },
  divider: { height: 1, backgroundColor: COLORS.border, marginVertical: 4 },
  guestBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.safeBg,
    borderColor: COLORS.safeBorder,
    borderWidth: 1.5,
    borderRadius: RADIUS.md,
    padding: 13,
  },
  guestTitle: { fontSize: 14, fontWeight: '800', color: COLORS.safe },
  guestSub: { fontSize: 12, color: COLORS.textSecondary, marginTop: 2, lineHeight: 16 },
  demoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.violetBg,
    borderColor: COLORS.violetBorder,
    borderWidth: 1.5,
    borderRadius: RADIUS.md,
    padding: 13,
  },
  demoTitle: { fontSize: 14, fontWeight: '800', color: COLORS.violet },
});
