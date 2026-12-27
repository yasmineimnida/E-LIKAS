import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import {
  DataModeStatusStrip,
  ToastNotificationBar,
} from '../components/CommonUI';
import { ELikasProvider, useELikas } from '../context/ELikasContext';
import { COLORS } from '../theme/tokens';

function RootNavigatorShell() {
  const router = useRouter();
  const {
    dataSourceMode,
    deviceOnline,
    manualOfflineMode,
    lastLiveDataFetchedAt,
    offlineWriteQueue,
    activeToast,
    dismissToast,
    profile,
  } = useELikas();

  return (
    <View style={styles.container}>
      <StatusBar style="light" />
      <DataModeStatusStrip
        dataSourceMode={dataSourceMode}
        deviceOnline={deviceOnline}
        manualOfflineMode={manualOfflineMode}
        lastFetchedAt={lastLiveDataFetchedAt}
        pendingWritesCount={offlineWriteQueue.length}
        onPressOffline={() => router.push('/offline')}
        onPressSettings={() => router.push('/settings')}
      />
      <ToastNotificationBar
        toast={activeToast}
        onDismiss={dismissToast}
        accessibilityPrefs={profile.accessibilityPrefs}
      />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: COLORS.navy900 },
          headerTintColor: '#FFFFFF',
          headerTitleStyle: { fontWeight: '800' },
          contentStyle: { backgroundColor: COLORS.bg },
        }}
      >
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="onboarding" options={{ headerShown: false }} />
        <Stack.Screen name="login" options={{ title: 'Civilian Sign In' }} />
        <Stack.Screen name="register" options={{ title: 'Create Civilian Account' }} />
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="center/[id]" options={{ title: 'Evacuation Center Details' }} />
        <Stack.Screen name="navigation" options={{ title: 'Evacuation Navigation' }} />
        <Stack.Screen
          name="route-alert"
          options={{
            title: 'Route Recalculation Alert',
            presentation: 'modal',
            headerStyle: { backgroundColor: COLORS.danger },
          }}
        />
        <Stack.Screen name="hotlines" options={{ title: 'Emergency Hotline Directory' }} />
        <Stack.Screen name="profile" options={{ title: 'Civilian Safety Profile' }} />
        <Stack.Screen name="accessibility" options={{ title: 'Accessibility Settings' }} />
        <Stack.Screen name="offline" options={{ title: 'Offline & Cached Data' }} />
        <Stack.Screen name="mark-safe" options={{ title: 'Mark as Safe' }} />
        <Stack.Screen name="history" options={{ title: 'Personal Evacuation History' }} />
        <Stack.Screen name="notification-settings" options={{ title: 'Notification Settings' }} />
        <Stack.Screen name="settings" options={{ title: 'General Settings' }} />
      </Stack>
    </View>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <ELikasProvider>
        <RootNavigatorShell />
      </ELikasProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.navy900 },
});
