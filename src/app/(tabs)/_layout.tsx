import React from 'react';
import { TouchableOpacity } from 'react-native';
import { Tabs, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useELikas } from '../../context/ELikasContext';
import { COLORS } from '../../theme/tokens';

export default function CivilianTabsLayout() {
  const router = useRouter();
  const { alerts } = useELikas();
  const unreadCount = alerts.filter((a) => !a.read).length;

  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: COLORS.navy900 },
        headerTintColor: '#FFFFFF',
        headerTitleStyle: { fontWeight: '800' },
        tabBarActiveTintColor: COLORS.navy900,
        tabBarInactiveTintColor: COLORS.textMuted,
        tabBarStyle: {
          backgroundColor: COLORS.surface,
          borderTopColor: COLORS.border,
          height: 62,
          paddingBottom: 6,
          paddingTop: 6,
        },
        headerRight: () => (
          <TouchableOpacity
            onPress={() => router.push('/settings')}
            accessibilityLabel="Open General Settings"
            style={{ marginRight: 14, padding: 4 }}
          >
            <Ionicons name="settings-outline" size={22} color="#FFFFFF" />
          </TouchableOpacity>
        ),
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Dashboard',
          headerTitle: 'e-Likas Civilian Safety',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="home" size={size} color={typeof color === 'string' ? color : COLORS.navy900} />
          ),
        }}
      />
      <Tabs.Screen
        name="map"
        options={{
          title: 'AI Map',
          headerTitle: 'AI Geo-Mapping',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="map" size={size} color={typeof color === 'string' ? color : COLORS.navy900} />
          ),
        }}
      />
      <Tabs.Screen
        name="alerts"
        options={{
          title: 'Alerts',
          headerTitle: 'Hazard Alerts',
          tabBarBadge: unreadCount > 0 ? unreadCount : undefined,
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="notifications" size={size} color={typeof color === 'string' ? color : COLORS.navy900} />
          ),
        }}
      />
      <Tabs.Screen
        name="shelters"
        options={{
          title: 'Shelters',
          headerTitle: 'Evacuation Centers',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="business" size={size} color={typeof color === 'string' ? color : COLORS.navy900} />
          ),
        }}
      />
      <Tabs.Screen
        name="family"
        options={{
          title: 'Family',
          headerTitle: 'Family & Location Sharing',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="people" size={size} color={typeof color === 'string' ? color : COLORS.navy900} />
          ),
        }}
      />
    </Tabs>
  );
}
