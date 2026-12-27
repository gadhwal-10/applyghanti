import React from 'react';
import { Alert, RefreshControl, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import {
  useAdminIngestionRunsQuery,
  useAdminSourcesQuery,
  useAdminToggleSourceMutation,
  useAdminTriggerCollectorMutation,
} from '@/features/admin/queries';
import { formatISTDateTime } from '@/lib/ist';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { LoadingState } from '@/components/ui/States';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

export default function AdminSourcesScreen() {
  const { colors } = useTheme();
  const sourcesQ = useAdminSourcesQuery();
  const runsQ = useAdminIngestionRunsQuery();
  const toggleSource = useAdminToggleSourceMutation();
  const triggerCollector = useAdminTriggerCollectorMutation();

  if (sourcesQ.isLoading) return <LoadingState label="Loading sources..." />;

  const handleRunAll = () => {
    triggerCollector.mutate(undefined, {
      onSuccess: () => Alert.alert('Collector finished', 'Check logs and pending drafts.'),
      onError: (e) => Alert.alert('Run failed', e instanceof Error ? e.message : 'Error'),
    });
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.container}
      refreshControl={
        <RefreshControl
          refreshing={sourcesQ.isRefetching || runsQ.isRefetching}
          onRefresh={() => {
            sourcesQ.refetch();
            runsQ.refetch();
          }}
        />
      }
    >
      <Button
        title="Run collector now (all active sources)"
        loading={triggerCollector.isPending}
        onPress={handleRunAll}
      />

      <Text style={[styles.heading, { color: colors.text }]}>Configured Sources</Text>
      {(sourcesQ.data ?? []).map((src) => {
        const unhealthy = src.consecutive_failures >= 2 || src.consecutive_empty_runs >= 3;
        return (
          <Card
            key={src.id}
            style={[styles.card, unhealthy && { borderColor: colors.danger }]}
          >
            <View style={styles.topRow}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.title, { color: colors.text }]}>{src.name}</Text>
                <View style={styles.badges}>
                  <Badge
                    label={src.kind === 'official' ? 'OFFICIAL' : 'DISCOVERY ONLY'}
                    tone={src.kind === 'official' ? 'success' : 'warning'}
                  />
                  {src.sub_category === 'railway_rrb' ? (
                    <Badge label="Railway RRB" tone="railway" />
                  ) : src.sub_category === 'gramin_bank_rrb' ? (
                    <Badge label="Gramin Bank RRB" tone="gramin" />
                  ) : null}
                </View>
              </View>
              <Switch
                value={src.is_active}
                onValueChange={(v) => toggleSource.mutate({ id: src.id, is_active: v })}
              />
            </View>
            <Text style={[styles.meta, { color: colors.textSecondary }]}>
              Last success: {formatISTDateTime(src.last_success_at, 'Never')} • Items: {src.last_item_count}
            </Text>
            <Text style={[styles.meta, { color: unhealthy ? colors.danger : colors.textMuted }]}>
              Failures: {src.consecutive_failures} • Empty runs: {src.consecutive_empty_runs}
              {src.last_error ? `\nError: ${src.last_error}` : ''}
            </Text>
            <Button
              title="Run this source"
              variant="outline"
              size="sm"
              style={{ marginTop: spacing.sm }}
              onPress={() =>
                triggerCollector.mutate(src.slug, {
                  onSuccess: () => Alert.alert('Done', `Ran ${src.slug}`),
                  onError: (e) => Alert.alert('Failed', e instanceof Error ? e.message : 'Error'),
                })
              }
            />
          </Card>
        );
      })}

      <Text style={[styles.heading, { color: colors.text }]}>Recent Runs</Text>
      {(runsQ.data ?? []).map((run) => (
        <Card key={run.id} style={styles.card}>
          <View style={styles.topRow}>
            <Badge
              label={run.status.toUpperCase()}
              tone={run.status === 'success' ? 'success' : run.status === 'failed' ? 'danger' : 'warning'}
            />
            <Text style={[styles.meta, { color: colors.textMuted }]}>
              {run.triggered_by.toUpperCase()} • {formatISTDateTime(run.started_at)}
            </Text>
          </View>
          <Text style={[styles.meta, { color: colors.textSecondary, marginTop: 4 }]}>
            Found: {run.items_found} • Drafts: {run.drafts_created} • Updates: {run.updates_created} • Skipped: {run.duplicates_skipped}
          </Text>
          {run.error_message ? (
            <Text style={[styles.meta, { color: colors.danger, marginTop: 4 }]}>
              {run.error_message}
            </Text>
          ) : null}
        </Card>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg, gap: spacing.md, paddingBottom: 48 },
  heading: { fontSize: 16, fontWeight: '800', marginTop: spacing.xs },
  card: { padding: spacing.md },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4, marginBottom: 4 },
  title: { fontSize: 14, fontWeight: '700' },
  meta: { fontSize: 12, lineHeight: 17 },
});
