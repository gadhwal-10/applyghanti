import React from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { formatISTDateTime } from '@/lib/ist';
import { useAuth } from '@/features/auth/AuthProvider';
import {
  useMarkAllNotificationsReadMutation,
  useMarkNotificationReadMutation,
  useNotificationsQuery,
} from '@/features/notifications/queries';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/States';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

export default function NotificationsScreen() {
  const { colors } = useTheme();
  const { user } = useAuth();
  const { data, isLoading, isError, error, refetch, isRefetching } = useNotificationsQuery();
  const markRead = useMarkNotificationReadMutation();
  const markAll = useMarkAllNotificationsReadMutation();

  if (!user) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <EmptyState
          icon="notifications-off-outline"
          title="Sign in for alerts"
          description="Get deadline reminders (3 days before closing), admit card alerts, exam/result updates, and corrigenda."
          actionLabel="Sign in"
          onAction={() => router.push('/(auth)/sign-in')}
        />
      </View>
    );
  }

  const unread = (data ?? []).filter((n) => !n.is_read).length;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {unread > 0 ? (
        <View style={styles.toolbar}>
          <Text style={[styles.unreadLabel, { color: colors.textSecondary }]}>
            {unread} unread
          </Text>
          <Button
            title="Mark all read"
            variant="ghost"
            size="sm"
            loading={markAll.isPending}
            onPress={() => markAll.mutate()}
          />
        </View>
      ) : null}

      {isLoading ? (
        <LoadingState label="Loading notifications..." />
      ) : isError ? (
        <ErrorState
          message={error instanceof Error ? error.message : 'Unable to load alerts.'}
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
            <Pressable
              onPress={() => {
                if (!item.is_read) markRead.mutate(item.id);
                if (item.vacancy_id) router.push(`/vacancy/${item.vacancy_id}`);
                else if (item.custom_job_id) router.push(`/custom-job/${item.custom_job_id}`);
                else if (item.type === 'source_alert') router.push('/admin/sources');
              }}
            >
              <Card
                style={[
                  styles.card,
                  !item.is_read && { borderColor: colors.primary, backgroundColor: colors.surface },
                ]}
              >
                <View style={styles.row}>
                  <Badge
                    label={item.type.replace(/_/g, ' ').toUpperCase()}
                    tone={
                      item.type === 'deadline_3d' || item.type === 'deadline_immediate'
                        ? 'danger'
                        : item.type === 'source_alert'
                        ? 'warning'
                        : 'info'
                    }
                  />
                  {!item.is_read ? (
                    <Ionicons name="ellipse" size={10} color={colors.primary} />
                  ) : null}
                </View>
                <Text style={[styles.title, { color: colors.text }]}>{item.title}</Text>
                <Text style={[styles.body, { color: colors.textSecondary }]}>{item.body}</Text>
                <Text style={[styles.time, { color: colors.textMuted }]}>
                  {formatISTDateTime(item.created_at)}
                </Text>
              </Card>
            </Pressable>
          )}
          ListEmptyComponent={
            <EmptyState
              icon="notifications-outline"
              title="All caught up"
              description="Reminders and vacancy updates will appear here."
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
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
  },
  unreadLabel: { fontSize: 13, fontWeight: '600' },
  list: { padding: spacing.lg, flexGrow: 1 },
  card: { marginBottom: spacing.md, padding: spacing.md },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  title: { fontSize: 15, fontWeight: '700', marginTop: 2 },
  body: { fontSize: 13, lineHeight: 19, marginTop: 4 },
  time: { fontSize: 11, marginTop: spacing.sm },
});
