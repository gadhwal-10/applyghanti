import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { APPLICATION_STATUSES, APPLICATION_STATUS_LABEL } from '@/lib/constants';
import { formatISTDate } from '@/lib/ist';
import type { ApplicationStatus } from '@/types/database';
import { useAuth } from '@/features/auth/AuthProvider';
import { useApplicationsQuery } from '@/features/applications/queries';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { Chip } from '@/components/ui/Chip';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/States';
import { OfflineBanner } from '@/components/ui/Banners';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

export default function ApplicationsScreen() {
  const { colors } = useTheme();
  const { user } = useAuth();
  const [filter, setFilter] = useState<ApplicationStatus | 'all'>('all');
  const { data, isLoading, isError, error, refetch, isRefetching } = useApplicationsQuery();

  const filtered = useMemo(() => {
    const items = data ?? [];
    if (filter === 'all') return items;
    return items.filter((a) => a.status === filter);
  }, [data, filter]);

  if (!user) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <EmptyState
          icon="lock-closed-outline"
          title="Sign in to track applications"
          description="Save government vacancies, track status, application numbers, and get deadline reminders."
          actionLabel="Sign in"
          onAction={() => router.push('/(auth)/sign-in')}
        />
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <OfflineBanner />

      <View style={styles.chipsWrapper}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.chipsScroll}
          contentContainerStyle={styles.chips}
        >
          <Chip
            label="All"
            selected={filter === 'all'}
            onPress={() => setFilter('all')}
            style={styles.chipItem}
          />
          {APPLICATION_STATUSES.map((st) => (
            <Chip
              key={st.value}
              label={st.label}
              selected={filter === st.value}
              onPress={() => setFilter(st.value)}
              style={styles.chipItem}
            />
          ))}
        </ScrollView>
      </View>

      {isLoading ? (
        <LoadingState label="Loading your applications..." />
      ) : isError ? (
        <ErrorState
          message={error instanceof Error ? error.message : 'Unable to load applications.'}
          onRetry={refetch}
        />
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={colors.primary} />
          }
          renderItem={({ item }) => (
            <Pressable onPress={() => router.push(`/vacancy/${item.vacancy_id}`)}>
              <Card style={styles.card}>
                <View style={styles.topRow}>
                  <Badge
                    label={APPLICATION_STATUS_LABEL[item.status]}
                    tone={
                      item.status === 'selected'
                        ? 'success'
                        : item.status === 'rejected'
                        ? 'danger'
                        : item.status === 'applied'
                        ? 'primary'
                        : 'warning'
                    }
                  />
                  {item.applied_date ? (
                    <Text style={[styles.meta, { color: colors.textMuted }]}>
                      Applied: {formatISTDate(item.applied_date)}
                    </Text>
                  ) : null}
                </View>

                <Text style={[styles.title, { color: colors.text }]} numberOfLines={2}>
                  {item.vacancy?.title ?? 'Government Vacancy'}
                </Text>
                <Text style={[styles.org, { color: colors.textSecondary }]}>
                  {item.vacancy?.organisation ?? ''}
                </Text>

                {item.application_number ? (
                  <Text style={[styles.detail, { color: colors.textSecondary }]}>
                    App #: {item.application_number}
                  </Text>
                ) : null}
                {item.vacancy?.apply_end_at ? (
                  <Text style={[styles.detail, { color: colors.textMuted }]}>
                    Deadline: {formatISTDate(item.vacancy.apply_end_at)}
                  </Text>
                ) : null}
                {item.notes ? (
                  <Text style={[styles.notes, { color: colors.textMuted }]} numberOfLines={2}>
                    {item.notes}
                  </Text>
                ) : null}
              </Card>
            </Pressable>
          )}
          ListEmptyComponent={
            <EmptyState
              icon="bookmark-outline"
              title="No tracked applications"
              description="Open any government vacancy and tap Save / Track to keep all your applications organised."
              actionLabel="Browse vacancies"
              onAction={() => router.push('/(tabs)')}
            />
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  chipsWrapper: {
    flexGrow: 0,
    flexShrink: 0,
  },
  chipsScroll: {
    flexGrow: 0,
    flexShrink: 0,
  },
  chips: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
  },
  chipItem: {
    marginRight: 0,
    marginBottom: 0,
  },
  list: { padding: spacing.lg, paddingTop: spacing.sm, flexGrow: 1 },
  card: { marginBottom: spacing.md, padding: spacing.md },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  title: { fontSize: 15, fontWeight: '700' },
  org: { fontSize: 13, marginTop: 2 },
  meta: { fontSize: 12 },
  detail: { fontSize: 12, marginTop: 6 },
  notes: { fontSize: 12, marginTop: 4, fontStyle: 'italic' },
});
