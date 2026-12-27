import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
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
    exitDemoMode,
    profile,
  } = useELikas();

  const hasStatusStrip =
    dataSourceMode === 'demo' || !deviceOnline || manualOfflineMode;

  const handleExitDemoToHome = () => {
    exitDemoMode();
    try {
      if (router.canDismiss()) {
        router.dismissAll();
      }
    } catch {
      // Safe no-op when already at stack root
    }
    router.replace('/(tabs)');
  };

  return (
    <View style={styles.container}>
      <StatusBar style="dark" />
      {hasStatusStrip && (
        <SafeAreaView
          edges={['top']}
          style={{
            backgroundColor:
              dataSourceMode === 'demo' ? COLORS.demoBg : COLORS.offlineBg,
          }}
        >
          <DataModeStatusStrip
            dataSourceMode={dataSourceMode}
            deviceOnline={deviceOnline}
            manualOfflineMode={manualOfflineMode}
            lastFetchedAt={lastLiveDataFetchedAt}
            pendingWritesCount={offlineWriteQueue.length}
            onPressOffline={() => router.push('/offline')}
            onExitDemo={handleExitDemoToHome}
          />
        </SafeAreaView>
      )}
      <ToastNotificationBar
        toast={activeToast}
        onDismiss={dismissToast}
        accessibilityPrefs={profile.accessibilityPrefs}
      />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: COLORS.surface },
          headerTintColor: COLORS.primary,
          headerTitleStyle: {
            color: COLORS.textPrimary,
            fontWeight: '700',
            fontSize: 17,
          },
          headerShadowVisible: false,
          contentStyle: { backgroundColor: COLORS.bg },
        }}
      >
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="onboarding" options={{ headerShown: false }} />
        <Stack.Screen name="login" options={{ title: 'Sign in' }} />
        <Stack.Screen name="register" options={{ title: 'Create account' }} />
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="center/[id]" options={{ title: 'Shelter details' }} />
        <Stack.Screen name="navigation" options={{ title: 'Evacuation route' }} />
        <Stack.Screen
          name="route-alert"
          options={{
            title: 'Route update',
            presentation: 'modal',
          }}
        />
        <Stack.Screen name="hotlines" options={{ title: 'Emergency hotlines' }} />
        <Stack.Screen name="profile" options={{ title: 'Safety profile' }} />
        <Stack.Screen name="accessibility" options={{ title: 'Accessibility' }} />
        <Stack.Screen name="offline" options={{ title: 'Offline & cache' }} />
        <Stack.Screen name="mark-safe" options={{ title: "I'm safe" }} />
        <Stack.Screen name="history" options={{ title: 'Evacuation history' }} />
        <Stack.Screen name="notification-settings" options={{ title: 'Notifications' }} />
        <Stack.Screen name="settings" options={{ title: 'Settings' }} />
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
  container: { flex: 1, backgroundColor: COLORS.bg },
});
