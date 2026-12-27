import React from 'react';
import { Alert, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useAuth } from '@/features/auth/AuthProvider';
import {
  useAdminApproveUpdateMutation,
  useAdminDraftsQuery,
  useAdminDraftUpdatesQuery,
} from '@/features/admin/queries';
import { formatISTDateTime } from '@/lib/ist';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState, LoadingState } from '@/components/ui/States';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

export default function AdminDraftsScreen() {
  const { colors } = useTheme();
  const { user } = useAuth();
  const draftsQ = useAdminDraftsQuery();
  const updatesQ = useAdminDraftUpdatesQuery();
  const reviewUpdate = useAdminApproveUpdateMutation();

  if (draftsQ.isLoading || updatesQ.isLoading) {
    return <LoadingState label="Loading review queue..." />;
  }

  const drafts = draftsQ.data ?? [];
  const updates = updatesQ.data ?? [];

  const handleReviewUpdate = (updateId: string, approve: boolean) => {
    const upd = updates.find((u) => u.id === updateId);
    if (!upd || !user) return;
    reviewUpdate.mutate(
      { update: upd, userId: user.id, approve },
      {
        onSuccess: () => Alert.alert(approve ? 'Approved' : 'Rejected', 'Update processed.'),
        onError: (e) => Alert.alert('Error', e instanceof Error ? e.message : 'Failed'),
      }
    );
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.container}
      refreshControl={
        <RefreshControl
          refreshing={draftsQ.isRefetching || updatesQ.isRefetching}
          onRefresh={() => {
            draftsQ.refetch();
            updatesQ.refetch();
          }}
        />
      }
    >
      <Text style={[styles.heading, { color: colors.text }]}>
        Pending Vacancy Drafts ({drafts.length})
      </Text>
      {drafts.length === 0 ? (
        <EmptyState icon="checkmark-done-outline" title="No pending vacancy drafts" />
      ) : (
        drafts.map((d) => (
          <Pressable key={d.id} onPress={() => router.push(`/admin/draft/${d.id}`)}>
            <Card style={styles.card}>
              <View style={styles.badges}>
                <Badge label={d.category.toUpperCase()} tone="info" />
                {d.sub_category === 'railway_rrb' ? (
                  <Badge label="Railway RRB" tone="railway" />
                ) : d.sub_category === 'gramin_bank_rrb' ? (
                  <Badge label="Gramin Bank RRB" tone="gramin" />
                ) : null}
                {d.discovery_source_name ? (
                  <Badge label={`Lead: ${d.discovery_source_name}`} tone="warning" />
                ) : null}
              </View>
              <Text style={[styles.title, { color: colors.text }]}>{d.title}</Text>
              <Text style={[styles.meta, { color: colors.textSecondary }]}>{d.organisation}</Text>
              <Text style={[styles.meta, { color: colors.textMuted }]}>
                Detected: {formatISTDateTime(d.created_at)}
              </Text>
            </Card>
          </Pressable>
        ))
      )}

      <Text style={[styles.heading, { color: colors.text, marginTop: spacing.lg }]}>
        Extensions & Corrigenda ({updates.length})
      </Text>
      {updates.length === 0 ? (
        <Text style={[styles.meta, { color: colors.textMuted }]}>No pending updates.</Text>
      ) : (
        updates.map((upd) => (
          <Card key={upd.id} style={styles.card}>
            <Badge label={upd.update_type.toUpperCase()} tone="warning" />
            <Text style={[styles.title, { color: colors.text, marginTop: 6 }]}>{upd.title}</Text>
            {upd.summary ? (
              <Text style={[styles.meta, { color: colors.textSecondary }]}>{upd.summary}</Text>
            ) : null}
            <View style={styles.btnRow}>
              <Button
                title="Approve & Apply"
                size="sm"
                style={{ flex: 1 }}
                onPress={() => handleReviewUpdate(upd.id, true)}
              />
              <Button
                title="Reject"
                variant="danger"
                size="sm"
                style={{ flex: 1 }}
                onPress={() => handleReviewUpdate(upd.id, false)}
              />
            </View>
          </Card>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg, paddingBottom: 40 },
  heading: { fontSize: 16, fontWeight: '800', marginBottom: spacing.sm },
  card: { marginBottom: spacing.md, padding: spacing.md },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 6 },
  title: { fontSize: 15, fontWeight: '700' },
  meta: { fontSize: 12, marginTop: 3 },
  btnRow: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md },
});
