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
import { Badge, SafetyDisclaimerCard, SectionCard } from '../components/CommonUI';
import { useELikas } from '../context/ELikasContext';
import { OFFICIAL_AGENCY_REFERENCE_LINKS } from '../data/camarinesNorteReference';
import { COLORS, RADIUS, scaledFont, SPACING } from '../theme/tokens';

/**
 * Screen 20: General Settings
 * Hub connecting all civilian settings screens, explicit Live vs Isolated Demonstration
 * Mode toggle, backend/auth configuration status, official policy links, cache clear, and sign-out.
 */
export default function GeneralSettingsScreen() {
  const router = useRouter();
  const {
    authSession,
    profile,
    firebaseConfigured,
    backendConfigured,
    dataSourceMode,
    setDataSourceMode,
    storageSecurityNotice,
    clearCurrentUserCache,
    signOutUser,
  } = useELikas();

  const prefs = profile.accessibilityPrefs;

  const navLinks = [
    { label: 'Civilian Safety Profile', icon: 'person-outline' as const, path: '/profile' as const },
    { label: 'Accessibility Settings', icon: 'accessibility-outline' as const, path: '/accessibility' as const },
    { label: 'Notification Settings', icon: 'notifications-outline' as const, path: '/notification-settings' as const },
    { label: 'Offline Mode & Cached Data', icon: 'cloud-offline-outline' as const, path: '/offline' as const },
    { label: 'Personal Evacuation History', icon: 'time-outline' as const, path: '/history' as const },
    { label: 'Emergency Hotline Directory', icon: 'call-outline' as const, path: '/hotlines' as const },
    { label: 'Mark as Safe Check-In', icon: 'checkmark-done-circle-outline' as const, path: '/mark-safe' as const },
    { label: 'View Onboarding Guide', icon: 'book-outline' as const, path: '/onboarding' as const },
  ];

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      {/* Data Source Mode Selector */}
      <SectionCard accessibilityPrefs={prefs} style={{ gap: 10 }}>
        <View style={styles.rowBetween}>
          <Text style={[styles.title, { fontSize: scaledFont(16, prefs) }]}>
            Data Source Mode
          </Text>
          <Badge
            label={dataSourceMode === 'demo' ? 'ISOLATED DEMO' : 'LIVE MODE'}
            color={dataSourceMode === 'demo' ? COLORS.violet : COLORS.safe}
            bg={dataSourceMode === 'demo' ? COLORS.violetBg : COLORS.safeBg}
          />
        </View>
        <Text style={styles.subText}>
          Live Mode connects only to configured authoritative backend feeds and never invents data. Isolated Demonstration Mode loads clearly labeled sample Camarines Norte hazards and shelters for testing.
        </Text>
        <View style={styles.rowGap}>
          <TouchableOpacity
            style={[
              styles.modeBtn,
              dataSourceMode === 'live' && styles.modeBtnActive,
            ]}
            onPress={() => setDataSourceMode('live')}
          >
            <Text
              style={[
                styles.modeBtnText,
                dataSourceMode === 'live' && { color: '#FFFFFF' },
              ]}
            >
              Live Backend Mode
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.modeBtn,
              dataSourceMode === 'demo' && {
                backgroundColor: COLORS.violet,
                borderColor: COLORS.violet,
              },
            ]}
            onPress={() => setDataSourceMode('demo')}
          >
            <Text
              style={[
                styles.modeBtnText,
                dataSourceMode === 'demo' && { color: '#FFFFFF' },
              ]}
            >
              Isolated Demonstration Mode
            </Text>
          </TouchableOpacity>
        </View>
      </SectionCard>

      {/* Navigation Hub */}
      <SectionCard accessibilityPrefs={prefs} style={{ gap: 4 }}>
        <Text style={[styles.title, { fontSize: scaledFont(16, prefs), marginBottom: 6 }]}>
          Account &amp; Safety Settings
        </Text>
        {navLinks.map((item) => (
          <TouchableOpacity
            key={item.path}
            style={styles.navRow}
            onPress={() => router.push(item.path)}
          >
            <Ionicons name={item.icon} size={19} color={COLORS.navy900} />
            <Text style={[styles.navLabel, { fontSize: scaledFont(14, prefs) }]}>
              {item.label}
            </Text>
            <Ionicons name="chevron-forward" size={18} color={COLORS.textMuted} />
          </TouchableOpacity>
        ))}
      </SectionCard>

      {/* Environment & Official Policies */}
      <SectionCard accessibilityPrefs={prefs} style={{ gap: 8 }}>
        <Text style={[styles.title, { fontSize: scaledFont(15, prefs) }]}>
          Backend &amp; Data Attribution
        </Text>
        <Text style={styles.subText}>
          • Firebase Authentication: {firebaseConfigured ? 'Configured' : 'Not configured in .env'}
          {'\n'}• Authoritative Express/PostgreSQL API: {backendConfigured ? 'Configured' : 'Not configured in .env'}
          {'\n'}• {storageSecurityNotice}
        </Text>
        <TouchableOpacity
          onPress={() =>
            Linking.openURL(OFFICIAL_AGENCY_REFERENCE_LINKS.osmTilePolicy.url)
          }
        >
          <Text style={styles.linkText}>OpenStreetMap Tile Usage Policy ↗</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() =>
            Linking.openURL(OFFICIAL_AGENCY_REFERENCE_LINKS.pagasaCapFeed.wmoUrl)
          }
        >
          <Text style={styles.linkText}>WMO Alerting Authority Register (#127 PAGASA) ↗</Text>
        </TouchableOpacity>
      </SectionCard>

      {/* Account & Cache Controls */}
      <SectionCard accessibilityPrefs={prefs} style={{ gap: 8 }}>
        {authSession.mode === 'authenticated' ? (
          <TouchableOpacity
            style={styles.dangerBtn}
            onPress={async () => {
              await signOutUser();
              router.replace('/onboarding');
            }}
          >
            <Text style={styles.dangerBtnText}>
              Sign Out ({authSession.email})
            </Text>
          </TouchableOpacity>
        ) : (
          <View style={styles.rowGap}>
            <TouchableOpacity
              style={[styles.primaryBtn, { flex: 1 }]}
              onPress={() => router.push('/login')}
            >
              <Text style={styles.btnText}>Sign In</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.outlineBtn, { flex: 1 }]}
              onPress={() => router.push('/register')}
            >
              <Text style={styles.outlineBtnText}>Create Account</Text>
            </TouchableOpacity>
          </View>
        )}

        <TouchableOpacity style={styles.outlineBtn} onPress={clearCurrentUserCache}>
          <Text style={styles.outlineBtnText}>Clear Scoped Local Cache</Text>
        </TouchableOpacity>
      </SectionCard>

      <SafetyDisclaimerCard accessibilityPrefs={prefs} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: SPACING.md, paddingBottom: 40, gap: 12, maxWidth: 780, width: '100%', alignSelf: 'center' },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  rowGap: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  title: { fontWeight: '900', color: COLORS.textPrimary },
  subText: { fontSize: 12, color: COLORS.textSecondary, lineHeight: 18 },
  modeBtn: {
    flex: 1,
    minWidth: 150,
    paddingVertical: 11,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surfaceMuted,
    alignItems: 'center',
  },
  modeBtnActive: { backgroundColor: COLORS.navy900, borderColor: COLORS.navy900 },
  modeBtnText: { fontSize: 12, fontWeight: '800', color: COLORS.textPrimary },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  navLabel: { flex: 1, fontWeight: '700', color: COLORS.textPrimary },
  linkText: { fontSize: 12, fontWeight: '800', color: COLORS.info },
  primaryBtn: { backgroundColor: COLORS.navy900, paddingVertical: 12, borderRadius: RADIUS.md, alignItems: 'center' },
  btnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  outlineBtn: {
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    paddingVertical: 11,
    borderRadius: RADIUS.md,
    alignItems: 'center',
  },
  outlineBtnText: { color: COLORS.navy900, fontSize: 13, fontWeight: '800' },
  dangerBtn: {
    backgroundColor: COLORS.dangerBg,
    borderColor: COLORS.dangerBorder,
    borderWidth: 1,
    paddingVertical: 12,
    borderRadius: RADIUS.md,
    alignItems: 'center',
  },
  dangerBtnText: { color: COLORS.danger, fontSize: 13, fontWeight: '800' },
});
