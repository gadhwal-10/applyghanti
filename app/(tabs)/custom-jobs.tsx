import React, { useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { formatDeadlineCountdown, formatISTDate } from '@/lib/ist';
import { useAuth } from '@/features/auth/AuthProvider';
import { useCustomJobsQuery } from '@/features/custom-jobs/queries';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/States';
import { OfflineBanner } from '@/components/ui/Banners';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

export default function CustomJobsScreen() {
  const { colors } = useTheme();
  const { user } = useAuth();
  const [showArchived, setShowArchived] = useState(false);

  const { data, isLoading, isError, error, refetch, isRefetching } =
    useCustomJobsQuery(showArchived);

  if (!user) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <EmptyState
          icon="lock-closed-outline"
          title="Sign in for My Custom Jobs"
          description="Keep corporate, private, and internship applications strictly private to your account."
          actionLabel="Sign in"
          onAction={() => router.push('/(auth)/sign-in')}
        />
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <OfflineBanner />

      <View style={styles.toolbar}>
        <Button
          title={showArchived ? 'Hide archived' : 'Show archived'}
          variant="outline"
          size="sm"
          onPress={() => setShowArchived((v) => !v)}
        />
        <Button
          title="+ Add job"
          size="sm"
          onPress={() => router.push('/custom-job/new')}
        />
      </View>

      {isLoading ? (
        <LoadingState label="Loading your custom jobs..." />
      ) : isError ? (
        <ErrorState
          message={error instanceof Error ? error.message : 'Unable to load custom jobs.'}
          onRetry={refetch}
        />
      ) : (
        <FlatList
          data={data ?? []}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={colors.primary} />
          }
          renderItem={({ item }) => (
            <Pressable onPress={() => router.push(`/custom-job/${item.id}`)}>
              <Card style={styles.card}>
                <View style={styles.badgeRow}>
                  <Badge
                    label={item.custom_status}
                    tone={item.is_applied ? 'primary' : 'info'}
                  />
                  {item.is_archived ? <Badge label="Archived" tone="default" /> : null}
                </View>

                <Text style={[styles.role, { color: colors.text }]}>{item.role}</Text>
                <Text style={[styles.company, { color: colors.textSecondary }]}>
                  {item.company}
                  {item.location ? ` • ${item.location}` : ''}
                </Text>

                <View style={styles.footer}>
                  <Text style={[styles.meta, { color: colors.textMuted }]}>
                    {item.apply_deadline_at
                      ? `Deadline: ${formatISTDate(item.apply_deadline_at)} (${formatDeadlineCountdown(item.apply_deadline_at)})`
                      : item.salary
                      ? item.salary
                      : 'No deadline set'}
                  </Text>
                  <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
                </View>
              </Card>
            </Pressable>
          )}
          ListEmptyComponent={
            <EmptyState
              icon="layers-outline"
              title="No custom jobs yet"
              description="Track private, corporate, startup, or internship applications privately here."
              actionLabel="Add first job"
              onAction={() => router.push('/custom-job/new')}
            />
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  toolbar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.xs,
  },
  list: { padding: spacing.lg, paddingTop: spacing.sm, flexGrow: 1 },
  card: { marginBottom: spacing.md, padding: spacing.md },
  badgeRow: { flexDirection: 'row', gap: 6, marginBottom: spacing.xs },
  role: { fontSize: 16, fontWeight: '700' },
  company: { fontSize: 13, marginTop: 2 },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: spacing.sm,
  },
  meta: { fontSize: 12 },
});
