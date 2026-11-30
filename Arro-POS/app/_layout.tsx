/**
 * Root layout — bootstraps the database, i18n and the shell.
 * No splash spinner blocks billing: once SQLite opens we render immediately.
 */

import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View, Platform } from 'react-native';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useTranslation } from 'react-i18next';
import '../src/i18n';
import { useAppStore } from '../src/state/useAppStore';
import { useTheme } from '../src/theme';
import '../src/i18n';

export default function RootLayout() {
  const theme = useTheme();
  const ready = useAppStore((s) => s.ready);
  const business = useAppStore((s) => s.business);
  const init = useAppStore((s) => s.init);
  const [bootError, setBootError] = useState<string | null>(null);
  const router = useRouter();
  const segments = useSegments();
  const language = useAppStore((s) => s.language);

  useEffect(() => {
    init().catch((e) => setBootError(String(e)));
  }, [init]);

  useEffect(() => {
    if (!ready) return;
    const inOnboarding = segments[0] === 'onboarding';
    if (!business && !inOnboarding) {
      router.replace('/onboarding');
    } else if (business && inOnboarding) {
      router.replace('/(tabs)');
    }
  }, [ready, business, segments, router]);

  if (bootError) {
    return (
      <View style={[styles.center, { backgroundColor: theme.bg }]}>
        <Text style={{ color: theme.danger, fontSize: 15, textAlign: 'center', padding: 24 }}>{bootError}</Text>
      </View>
    );
  }

  if (!ready) {
    return (
      <View style={[styles.center, { backgroundColor: theme.bg }]}>
        <ActivityIndicator size="large" color={theme.primary} />
        <Text style={{ color: theme.textMuted, marginTop: 12, fontSize: 13 }}>Arro POS</Text>
      </View>
    );
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <StatusBar style={theme.dark ? 'light' : 'dark'} />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: theme.bg },
            animation: Platform.OS === 'web' ? 'none' : 'slide_from_right',
          }}
        >
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="onboarding" options={{ gestureEnabled: false }} />
          <Stack.Screen name="billing" options={{ presentation: 'card' }} />
          <Stack.Screen name="payment" options={{ presentation: Platform.OS === 'ios' ? 'modal' : 'card' }} />
          <Stack.Screen name="receipt/[id]" />
        </Stack>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
