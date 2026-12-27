import React, { useEffect } from 'react';
import { StatusBar } from 'expo-status-bar';
import { Stack } from 'expo-router';
import * as Notifications from 'expo-notifications';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { asyncStoragePersister, queryClient } from '@/lib/queryClient';
import { ThemeProvider, useTheme } from '@/theme/ThemeProvider';
import { AuthProvider, useAuth } from '@/features/auth/AuthProvider';
import {
  handleNotificationTapData,
  registerForPushNotificationsAsync,
} from '@/features/notifications/pushService';

function NotificationBridge() {
  const { user } = useAuth();

  useEffect(() => {
    if (user?.id) {
      registerForPushNotificationsAsync(user.id).catch(() => undefined);
    }
  }, [user?.id]);

  useEffect(() => {
    const sub = Notifications.addNotificationResponseReceivedListener((response) => {
      const data = response.notification.request.content.data as Record<string, unknown> | undefined;
      handleNotificationTapData(data);
    });
    return () => sub.remove();
  }, []);

  return null;
}

function RootNavigator() {
  const { colors, isDark } = useTheme();
  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <NotificationBridge />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.surface },
          headerTintColor: colors.text,
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="(auth)" options={{ headerShown: false }} />
        <Stack.Screen name="vacancy/[id]" options={{ title: 'Vacancy details' }} />
        <Stack.Screen name="custom-job/new" options={{ title: 'Add custom job' }} />
        <Stack.Screen name="custom-job/[id]" options={{ title: 'Custom job' }} />
        <Stack.Screen name="settings/eligibility" options={{ title: 'Eligibility profile' }} />
        <Stack.Screen name="settings/notifications" options={{ title: 'Notification settings' }} />
        <Stack.Screen name="settings/security" options={{ title: 'Security & account' }} />
        <Stack.Screen name="admin" options={{ headerShown: false }} />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ThemeProvider>
        <PersistQueryClientProvider
          client={queryClient}
          persistOptions={{
            persister: asyncStoragePersister,
            maxAge: 1000 * 60 * 60 * 24 * 7,
          }}
        >
          <AuthProvider>
            <RootNavigator />
          </AuthProvider>
        </PersistQueryClientProvider>
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}
