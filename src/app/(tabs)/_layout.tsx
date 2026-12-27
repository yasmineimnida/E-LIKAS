import React from 'react';
import { Platform, StyleSheet, TouchableOpacity } from 'react-native';
import { Tabs, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BrandWordmark } from '../../components/CommonUI';
import { useELikas } from '../../context/ELikasContext';
import { COLORS } from '../../theme/tokens';

export default function CivilianTabsLayout() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { alerts } = useELikas();
  const unreadCount = alerts.filter((a) => !a.read).length;

  const bottomPad = Math.max(insets.bottom, Platform.OS === 'web' ? 10 : 8);

  return (
    <Tabs
      screenOptions={{
        headerStyle: {
          backgroundColor: COLORS.surface,
          borderBottomWidth: 1,
          borderBottomColor: COLORS.border,
        },
        headerShadowVisible: false,
        headerTintColor: COLORS.textPrimary,
        headerTitleStyle: {
          fontWeight: '700',
          fontSize: 18,
          color: COLORS.textPrimary,
        },
        tabBarActiveTintColor: COLORS.primary,
        tabBarInactiveTintColor: COLORS.textMuted,
        tabBarLabelPosition: 'below-icon',
        tabBarLabelStyle: {
          fontSize: 11,
          lineHeight: 16,
          minHeight: 16,
          fontWeight: '600',
          flexShrink: 0,
          marginTop: 2,
          marginBottom: 0,
        },
        tabBarIconStyle: {
          marginTop: 2,
          marginBottom: 0,
        },
        tabBarItemStyle: {
          paddingVertical: 2,
          paddingHorizontal: 0,
          justifyContent: 'center',
        },
        tabBarStyle: {
          backgroundColor: COLORS.surface,
          borderTopWidth: 1,
          borderTopColor: COLORS.border,
          height: 66 + bottomPad,
          paddingBottom: bottomPad,
          paddingTop: 6,
        },
        headerRight: () => (
          <TouchableOpacity
            onPress={() => router.push('/settings')}
            accessibilityLabel="Open settings"
            style={styles.settingsBtn}
          >
            <Ionicons name="settings-outline" size={22} color={COLORS.textPrimary} />
          </TouchableOpacity>
        ),
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          headerTitle: () => <BrandWordmark size="sm" />,
          headerTitleAlign: 'left',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? 'home' : 'home-outline'}
              size={22}
              color={typeof color === 'string' ? color : COLORS.primary}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="map"
        options={{
          title: 'Map',
          headerTitle: 'Evacuation map',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? 'map' : 'map-outline'}
              size={22}
              color={typeof color === 'string' ? color : COLORS.primary}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="alerts"
        options={{
          title: 'Alerts',
          headerTitle: 'Alerts',
          tabBarBadge: unreadCount > 0 ? unreadCount : undefined,
          tabBarBadgeStyle: {
            backgroundColor: COLORS.danger,
            color: '#FFFFFF',
            fontSize: 10,
            fontWeight: '700',
          },
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? 'notifications' : 'notifications-outline'}
              size={22}
              color={typeof color === 'string' ? color : COLORS.primary}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="shelters"
        options={{
          title: 'Shelters',
          headerTitle: 'Shelters',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? 'business' : 'business-outline'}
              size={22}
              color={typeof color === 'string' ? color : COLORS.primary}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="family"
        options={{
          title: 'Family',
          headerTitle: 'Family',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? 'people' : 'people-outline'}
              size={22}
              color={typeof color === 'string' ? color : COLORS.primary}
            />
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  settingsBtn: {
    width: 44,
    height: 44,
    marginRight: 8,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
