import React, { useState } from 'react';
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { ELikasProvider, useELikas } from './src/context/ELikasContext';
import {
  OfflineBanner,
  ToastNotificationBar,
} from './src/components/CommonUI';
import { OnboardingScreen } from './src/screens/OnboardingScreen';
import { CivilianMapTab } from './src/screens/civilian/CivilianMapTab';
import { CivilianSheltersTab } from './src/screens/civilian/CivilianSheltersTab';
import { CivilianAlertsTab } from './src/screens/civilian/CivilianAlertsTab';
import { CivilianSafetyTab } from './src/screens/civilian/CivilianSafetyTab';
import { AdminDashboard, AdminTabKey } from './src/screens/admin/AdminDashboard';
import { COLORS, RADIUS } from './src/theme/tokens';

type CivilianTabKey = 'map' | 'shelters' | 'alerts' | 'safety';

const CIVILIAN_TABS: Array<{
  key: CivilianTabKey;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
}> = [
  { key: 'map', label: 'AI Map', icon: 'navigate' },
  { key: 'shelters', label: 'Safe Zones', icon: 'business' },
  { key: 'alerts', label: 'Alerts', icon: 'notifications' },
  { key: 'safety', label: 'Family & SOS', icon: 'shield-checkmark' },
];

const ADMIN_TABS: Array<{
  key: AdminTabKey;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
}> = [
  { key: 'command', label: 'Command Map', icon: 'map' },
  { key: 'feeds', label: 'Feeds & Alerts', icon: 'radio' },
  { key: 'shelters', label: 'Shelters', icon: 'home' },
  { key: 'checkins', label: 'Check-Ins & SAR', icon: 'people' },
];

const ELikasAppShell: React.FC = () => {
  const { width } = useWindowDimensions();
  const isWide = width >= 900;

  const {
    hasCompletedLaunch,
    activeRole,
    switchRole,
    profile,
    alerts,
    agencyFeed,
    checkIns,
    isOfflineMode,
    offlineCachedAt,
    syncQueue,
    toggleOfflineMode,
    toggleAccessibilityMode,
    activeToast,
    dismissToast,
  } = useELikas();

  const [civTab, setCivTab] = useState<CivilianTabKey>('map');
  const [adminTab, setAdminTab] = useState<AdminTabKey>('command');

  if (!hasCompletedLaunch) {
    return (
      <SafeAreaView style={styles.root}>
        <StatusBar style="light" />
        <OnboardingScreen />
      </SafeAreaView>
    );
  }

  const unreadAlerts = alerts.filter((a) => !a.read).length;
  const pendingFeeds = agencyFeed.filter(
    (f) => f.status === 'pending_review'
  ).length;
  const sosCount = checkIns.filter(
    (c) => c.status === 'needs_assistance'
  ).length;

  const renderBody = () => {
    if (activeRole === 'admin') {
      return <AdminDashboard activeTab={adminTab} />;
    }
    if (civTab === 'map') return <CivilianMapTab />;
    if (civTab === 'shelters')
      return <CivilianSheltersTab onNavigateToMap={() => setCivTab('map')} />;
    if (civTab === 'alerts') return <CivilianAlertsTab />;
    return <CivilianSafetyTab />;
  };

  const navItems =
    activeRole === 'admin'
      ? ADMIN_TABS.map((t) => ({
          ...t,
          active: adminTab === t.key,
          badge:
            t.key === 'feeds'
              ? pendingFeeds
              : t.key === 'checkins'
              ? sosCount
              : 0,
          onPress: () => setAdminTab(t.key),
        }))
      : CIVILIAN_TABS.map((t) => ({
          ...t,
          active: civTab === t.key,
          badge: t.key === 'alerts' ? unreadAlerts : 0,
          onPress: () => setCivTab(t.key),
        }));

  return (
    <SafeAreaView style={styles.root}>
      <StatusBar style="light" />

      {/* Global Top Command Bar */}
      <View style={styles.header}>
        <View style={styles.brandRow}>
          <Ionicons name="navigate-circle" size={26} color="#34D399" />
          <View>
            <Text style={styles.brandTitle}>e-Likas</Text>
            <Text style={styles.brandSubtitle}>
              {activeRole === 'admin'
                ? 'PDRRMO / MDRRMO CAMARINES NORTE'
                : `${profile.barangay}, ${profile.municipality}`}
            </Text>
          </View>
        </View>

        <View style={styles.headerControls}>
          {/* Dual User Level Switcher */}
          <View style={styles.roleSwitcher}>
            <TouchableOpacity
              style={[
                styles.roleBtn,
                activeRole === 'civilian' && styles.roleBtnActive,
              ]}
              onPress={() => switchRole('civilian')}
            >
              <Text
                style={[
                  styles.roleBtnText,
                  activeRole === 'civilian' && styles.roleBtnTextActive,
                ]}
              >
                Civilian
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.roleBtn,
                activeRole === 'admin' && styles.roleBtnActive,
              ]}
              onPress={() => switchRole('admin')}
            >
              <Text
                style={[
                  styles.roleBtnText,
                  activeRole === 'admin' && styles.roleBtnTextActive,
                ]}
              >
                LGU Admin
              </Text>
            </TouchableOpacity>
          </View>

          {/* Offline Mode Quick Toggle */}
          <TouchableOpacity
            style={[
              styles.iconPill,
              isOfflineMode && {
                backgroundColor: COLORS.offlineAccent,
                borderColor: COLORS.offlineAccent,
              },
            ]}
            onPress={toggleOfflineMode}
            accessibilityLabel="Toggle Offline Mode"
          >
            <Ionicons
              name={isOfflineMode ? 'cloud-offline' : 'wifi'}
              size={15}
              color={isOfflineMode ? '#18181B' : '#E2E8F0'}
            />
            {isWide && (
              <Text
                style={[
                  styles.iconPillText,
                  isOfflineMode && { color: '#18181B' },
                ]}
              >
                {isOfflineMode ? 'Offline' : 'Online'}
              </Text>
            )}
          </TouchableOpacity>

          {/* Accessible High-Contrast Text Toggle (Civilian Mode) */}
          {activeRole === 'civilian' && (
            <TouchableOpacity
              style={[
                styles.iconPill,
                profile.accessibilityMode && {
                  backgroundColor: COLORS.violet,
                  borderColor: COLORS.violet,
                },
              ]}
              onPress={toggleAccessibilityMode}
              accessibilityLabel="Toggle Accessible High Contrast Mode"
            >
              <Text style={styles.iconPillText}>Aa</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Offline Status Strip */}
      <OfflineBanner
        isOfflineMode={isOfflineMode}
        syncQueueCount={syncQueue.length}
        cachedAt={offlineCachedAt}
        onToggleOffline={toggleOfflineMode}
      />

      {/* Live Toast Notification Banner */}
      <ToastNotificationBar
        toast={activeToast}
        onDismiss={dismissToast}
        accessibilityMode={activeRole === 'civilian' && profile.accessibilityMode}
      />

      {/* Responsive Workspace Shell: Sidebar on Desktop/Tablet, Bottom Tabs on Mobile */}
      <View style={styles.workspace}>
        {isWide && (
          <View style={styles.sidebar}>
            <Text style={styles.sidebarSection}>
              {activeRole === 'admin'
                ? 'LGU COMMAND OPERATIONS'
                : 'CIVILIAN EVACUATION'}
            </Text>
            {navItems.map((item) => (
              <TouchableOpacity
                key={item.key}
                style={[styles.sideItem, item.active && styles.sideItemActive]}
                onPress={item.onPress}
              >
                <Ionicons
                  name={item.icon}
                  size={19}
                  color={item.active ? '#34D399' : '#94A3B8'}
                />
                <Text
                  style={[
                    styles.sideLabel,
                    item.active && styles.sideLabelActive,
                  ]}
                >
                  {item.label}
                </Text>
                {item.badge > 0 && (
                  <View style={styles.badgeCount}>
                    <Text style={styles.badgeCountText}>{item.badge}</Text>
                  </View>
                )}
              </TouchableOpacity>
            ))}

            <View style={styles.sidebarFooter}>
              <Text style={styles.sidebarFootTitle}>SDGs Aligned</Text>
              <Text style={styles.sidebarFootSub}>
                SDG 11.5 • SDG 13 • SDG 9
              </Text>
              <Text style={styles.sidebarFootSub}>
                Camarines Norte GIS Pilot
              </Text>
            </View>
          </View>
        )}

        <View style={styles.mainArea}>{renderBody()}</View>
      </View>

      {/* Mobile Bottom Tab Bar */}
      {!isWide && (
        <View style={styles.bottomBar}>
          {navItems.map((item) => (
            <TouchableOpacity
              key={item.key}
              style={styles.bottomTab}
              onPress={item.onPress}
            >
              <View style={{ position: 'relative' }}>
                <Ionicons
                  name={item.icon}
                  size={22}
                  color={item.active ? COLORS.navy900 : COLORS.textMuted}
                />
                {item.badge > 0 && (
                  <View style={styles.mobileBadge}>
                    <Text style={styles.mobileBadgeText}>{item.badge}</Text>
                  </View>
                )}
              </View>
              <Text
                style={[
                  styles.bottomLabel,
                  item.active && { color: COLORS.navy900, fontWeight: '800' },
                ]}
              >
                {item.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      )}
    </SafeAreaView>
  );
};

export default function App() {
  return (
    <SafeAreaProvider>
      <ELikasProvider>
        <ELikasAppShell />
      </ELikasProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.navy900,
  },
  header: {
    backgroundColor: COLORS.navy900,
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.1)',
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  brandTitle: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '900',
    letterSpacing: -0.2,
  },
  brandSubtitle: {
    color: '#93C5FD',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  headerControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  roleSwitcher: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: RADIUS.pill,
    padding: 3,
  },
  roleBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.pill,
  },
  roleBtnActive: {
    backgroundColor: '#FFFFFF',
  },
  roleBtnText: {
    color: '#CBD5E1',
    fontSize: 11,
    fontWeight: '700',
  },
  roleBtnTextActive: {
    color: COLORS.navy900,
    fontWeight: '900',
  },
  iconPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
  },
  iconPillText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
  workspace: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: COLORS.bg,
  },
  sidebar: {
    width: 230,
    backgroundColor: COLORS.navy950,
    paddingVertical: 16,
    paddingHorizontal: 12,
    gap: 6,
  },
  sidebarSection: {
    color: '#64748B',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.9,
    paddingHorizontal: 10,
    marginBottom: 4,
  },
  sideItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 11,
    paddingHorizontal: 12,
    borderRadius: RADIUS.md,
  },
  sideItemActive: {
    backgroundColor: 'rgba(52, 211, 153, 0.14)',
  },
  sideLabel: {
    color: '#CBD5E1',
    fontSize: 13,
    fontWeight: '700',
    flex: 1,
  },
  sideLabelActive: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  badgeCount: {
    backgroundColor: COLORS.danger,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 5,
  },
  badgeCountText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
  sidebarFooter: {
    marginTop: 'auto',
    padding: 12,
    borderRadius: RADIUS.md,
    backgroundColor: 'rgba(255,255,255,0.06)',
    gap: 2,
  },
  sidebarFootTitle: {
    color: '#34D399',
    fontSize: 11,
    fontWeight: '800',
  },
  sidebarFootSub: {
    color: '#94A3B8',
    fontSize: 11,
  },
  mainArea: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  bottomBar: {
    flexDirection: 'row',
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 8,
    paddingBottom: 8,
  },
  bottomTab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  bottomLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  mobileBadge: {
    position: 'absolute',
    top: -4,
    right: -8,
    backgroundColor: COLORS.danger,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  mobileBadgeText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '800',
  },
});
