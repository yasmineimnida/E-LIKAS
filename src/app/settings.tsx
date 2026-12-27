import React from 'react';
import {
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafetyDisclaimerCard, SectionCard } from '../components/CommonUI';
import { useELikas } from '../context/ELikasContext';
import { OFFICIAL_AGENCY_REFERENCE_LINKS } from '../data/camarinesNorteReference';
import { COLORS, RADIUS, scaledFont, SPACING, touchMinHeight } from '../theme/tokens';

/**
 * Screen 20: Settings
 * Clean grouped menu for profile, permissions, offline readiness, one-tap Try demo / Exit demo,
 * data policies, local cache clearing, and sign in / sign out.
 */
export default function GeneralSettingsScreen() {
  const router = useRouter();
  const {
    authSession,
    profile,
    gpsPermission,
    notificationPermission,
    cacheSavedAt,
    dataSourceMode,
    enterDemoMode,
    requestDeviceGps,
    storageSecurityNotice,
    clearCurrentUserCache,
    signOutUser,
  } = useELikas();

  const prefs = profile.accessibilityPrefs;
  const minH = touchMinHeight(prefs);

  const navLinks = [
    { label: 'Safety profile', icon: 'person-outline' as const, path: '/profile' as const },
    { label: 'Accessibility & text size', icon: 'accessibility-outline' as const, path: '/accessibility' as const },
    { label: 'Notifications', icon: 'notifications-outline' as const, path: '/notification-settings' as const },
    { label: 'Offline & cached data', icon: 'cloud-offline-outline' as const, path: '/offline' as const },
    { label: 'Evacuation history', icon: 'time-outline' as const, path: '/history' as const },
    { label: 'Emergency hotlines', icon: 'call-outline' as const, path: '/hotlines' as const },
    { label: 'Welcome screen', icon: 'book-outline' as const, path: '/onboarding' as const },
  ];

  const goHomeCleanly = () => {
    try {
      if (router.canDismiss()) {
        router.dismissAll();
      }
    } catch {
      // Safe no-op when already at root
    }
    router.replace('/(tabs)');
  };

  const handleEnterDemo = async () => {
    await enterDemoMode();
    goHomeCleanly();
  };

  return (
    <ScrollView
      style={styles.page}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* Personal & Safety Preferences */}
      <SectionCard accessibilityPrefs={prefs} style={styles.listCard}>
        <Text style={[styles.sectionTitle, { fontSize: scaledFont(15, prefs) }]}>
          Account &amp; safety
        </Text>
        {navLinks.map((item, idx) => (
          <TouchableOpacity
            key={item.path}
            style={[
              styles.navRow,
              { minHeight: minH },
              idx > 0 && styles.rowBorder,
            ]}
            onPress={() => router.push(item.path)}
          >
            <Ionicons name={item.icon} size={20} color={COLORS.primary} />
            <Text style={[styles.navLabel, { fontSize: scaledFont(15, prefs) }]}>
              {item.label}
            </Text>
            <Ionicons name="chevron-forward" size={18} color={COLORS.textMuted} />
          </TouchableOpacity>
        ))}

        {dataSourceMode !== 'demo' && (
          <TouchableOpacity
            style={[styles.navRow, styles.rowBorder, { minHeight: minH }]}
            onPress={handleEnterDemo}
          >
            <Ionicons name="play-circle-outline" size={20} color={COLORS.primary} />
            <Text style={[styles.navLabel, { fontSize: scaledFont(15, prefs) }]}>
              Try demo
            </Text>
            <Ionicons name="chevron-forward" size={18} color={COLORS.textMuted} />
          </TouchableOpacity>
        )}
      </SectionCard>

      {/* Device Permissions & Readiness (moved cleanly out of Welcome first impression) */}
      <SectionCard accessibilityPrefs={prefs} style={styles.listCard}>
        <Text style={[styles.sectionTitle, { fontSize: scaledFont(15, prefs) }]}>
          Device readiness
        </Text>

        <TouchableOpacity
          style={[styles.navRow, { minHeight: minH }]}
          onPress={requestDeviceGps}
        >
          <Ionicons name="locate-outline" size={20} color={COLORS.primary} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.navLabel, { fontSize: scaledFont(15, prefs) }]}>
              Location access
            </Text>
            <Text style={styles.rowSub}>
              {gpsPermission === 'granted'
                ? 'Allowed for device GPS routing'
                : gpsPermission === 'denied'
                ? 'Denied — using manual pins only'
                : 'Tap to allow device GPS'}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={COLORS.textMuted} />
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.navRow, styles.rowBorder, { minHeight: minH }]}
          onPress={() => router.push('/notification-settings')}
        >
          <Ionicons name="notifications-outline" size={20} color={COLORS.primary} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.navLabel, { fontSize: scaledFont(15, prefs) }]}>
              Alert permissions
            </Text>
            <Text style={styles.rowSub}>
              {notificationPermission === 'granted' ? 'Enabled' : 'Not enabled yet'}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={COLORS.textMuted} />
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.navRow, styles.rowBorder, { minHeight: minH }]}
          onPress={() => router.push('/offline')}
        >
          <Ionicons name="download-outline" size={20} color={COLORS.primary} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.navLabel, { fontSize: scaledFont(15, prefs) }]}>
              Offline pack
            </Text>
            <Text style={styles.rowSub}>
              {cacheSavedAt
                ? `Saved at ${new Date(cacheSavedAt).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}`
                : 'Save local road network and hotlines'}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={COLORS.textMuted} />
        </TouchableOpacity>
      </SectionCard>

      {/* Account & Storage */}
      <SectionCard accessibilityPrefs={prefs} style={{ gap: 10 }}>
        <Text style={[styles.sectionTitle, { fontSize: scaledFont(15, prefs) }]}>
          Account &amp; storage
        </Text>
        <Text style={styles.rowSub}>{storageSecurityNotice}</Text>

        {authSession.mode === 'authenticated' ? (
          <TouchableOpacity
            style={[styles.dangerBtn, { minHeight: minH }]}
            onPress={async () => {
              await signOutUser();
              router.replace('/onboarding');
            }}
          >
            <Text style={styles.dangerBtnText}>
              Sign out ({authSession.email})
            </Text>
          </TouchableOpacity>
        ) : (
          <View style={styles.rowGap}>
            <TouchableOpacity
              style={[styles.primaryBtn, { flex: 1, minHeight: minH }]}
              onPress={() => router.push('/login')}
            >
              <Text style={styles.btnText}>Sign in</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.outlineBtn, { flex: 1, minHeight: minH }]}
              onPress={() => router.push('/register')}
            >
              <Text style={styles.outlineBtnText}>Create account</Text>
            </TouchableOpacity>
          </View>
        )}

        <TouchableOpacity
          style={[styles.outlineBtn, { minHeight: minH }]}
          onPress={clearCurrentUserCache}
        >
          <Text style={styles.outlineBtnText}>Clear saved local cache</Text>
        </TouchableOpacity>

        <View style={styles.policyLinks}>
          <TouchableOpacity
            onPress={() =>
              Linking.openURL(OFFICIAL_AGENCY_REFERENCE_LINKS.osmTilePolicy.url)
            }
          >
            <Text style={styles.linkText}>OpenStreetMap tile policy</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() =>
              Linking.openURL(OFFICIAL_AGENCY_REFERENCE_LINKS.pagasaCapFeed.wmoUrl)
            }
          >
            <Text style={styles.linkText}>WMO PAGASA register</Text>
          </TouchableOpacity>
        </View>
      </SectionCard>

      <SafetyDisclaimerCard accessibilityPrefs={prefs} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: COLORS.bg },
  content: {
    padding: SPACING.lg,
    paddingBottom: 40,
    gap: 14,
    maxWidth: 740,
    width: '100%',
    alignSelf: 'center',
  },
  listCard: { paddingVertical: 16, paddingHorizontal: 18, gap: 2 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  rowGap: { flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
  sectionTitle: { fontWeight: '700', color: COLORS.textPrimary, marginBottom: 4 },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 8,
  },
  rowBorder: {
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  navLabel: { flex: 1, fontWeight: '600', color: COLORS.textPrimary },
  rowSub: { fontSize: 13, color: COLORS.textSecondary, lineHeight: 18, marginTop: 1 },
  demoActionBtn: {
    backgroundColor: COLORS.primarySoft,
    borderRadius: RADIUS.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 16,
  },
  demoActionText: { color: COLORS.primaryDark, fontSize: 15, fontWeight: '600' },
  primaryBtn: {
    backgroundColor: COLORS.primaryDark,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  btnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '600' },
  outlineBtn: {
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 16,
  },
  outlineBtnText: { color: COLORS.textPrimary, fontSize: 14, fontWeight: '600' },
  dangerBtn: {
    backgroundColor: COLORS.dangerBg,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  dangerBtnText: { color: COLORS.danger, fontSize: 14, fontWeight: '600' },
  policyLinks: {
    flexDirection: 'row',
    gap: 16,
    paddingTop: 4,
    flexWrap: 'wrap',
  },
  linkText: { fontSize: 13, fontWeight: '600', color: COLORS.primary },
});
