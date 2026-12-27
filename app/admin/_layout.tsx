import React from 'react';
import { Redirect, Stack } from 'expo-router';
import { useAuth } from '@/features/auth/AuthProvider';
import { LoadingState } from '@/components/ui/States';
import { useTheme } from '@/theme/ThemeProvider';

export default function AdminLayout() {
  const { colors } = useTheme();
  const { isAdmin, isLoading, user } = useAuth();

  if (isLoading) return <LoadingState label="Checking permissions..." />;
  if (!user || !isAdmin) return <Redirect href="/(tabs)" />;

  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.surface },
        headerTintColor: colors.text,
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Screen name="index" options={{ title: 'Admin Console' }} />
      <Stack.Screen name="drafts" options={{ title: 'Review Drafts & Updates' }} />
      <Stack.Screen name="draft/[id]" options={{ title: 'Review Draft' }} />
      <Stack.Screen name="vacancy/new" options={{ title: 'Add Vacancy Manually' }} />
      <Stack.Screen name="sources" options={{ title: 'Sources & Logs' }} />
    </Stack>
  );
}
