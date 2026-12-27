import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import {
  useAdminDraftsQuery,
  useAdminDraftUpdatesQuery,
  useAdminSourcesQuery,
} from '@/features/admin/queries';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

export default function AdminHomeScreen() {
  const { colors } = useTheme();
  const { data: drafts } = useAdminDraftsQuery();
  const { data: updates } = useAdminDraftUpdatesQuery();
  const { data: sources } = useAdminSourcesQuery();

  const failingSources = (sources ?? []).filter(
    (s) => s.consecutive_failures >= 2 || s.consecutive_empty_runs >= 3
  );

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.container}
    >
      {failingSources.length > 0 ? (
        <Card style={{ borderColor: colors.danger, backgroundColor: colors.dangerSoft }}>
          <Text style={[styles.alertTitle, { color: colors.danger }]}>
            {failingSources.length} source health alert(s)
          </Text>
          {failingSources.map((s) => (
            <Text key={s.id} style={[styles.alertText, { color: colors.danger }]}>
              • {s.name}: {s.last_error ?? `${s.consecutive_empty_runs} empty runs`}
            </Text>
          ))}
        </Card>
      ) : null}

      <View style={styles.grid}>
        <Card style={styles.statCard}>
          <Text style={[styles.statNum, { color: colors.primary }]}>
            {(drafts ?? []).length}
          </Text>
          <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Pending drafts</Text>
        </Card>
        <Card style={styles.statCard}>
          <Text style={[styles.statNum, { color: colors.warning }]}>
            {(updates ?? []).length}
          </Text>
          <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Corrigenda</Text>
        </Card>
      </View>

      <Card style={styles.menu}>
        <Button title="Review Drafts & Corrigenda" onPress={() => router.push('/admin/drafts')} />
        <Button
          title="Add Vacancy Manually"
          variant="outline"
          onPress={() => router.push('/admin/vacancy/new')}
        />
        <Button
          title="Sources & Collector Logs"
          variant="secondary"
          onPress={() => router.push('/admin/sources')}
        />
      </Card>

      <Card>
        <View style={styles.row}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Active sources</Text>
          <Badge label={`${(sources ?? []).filter((s) => s.is_active).length} active`} tone="info" />
        </View>
        <Text style={[styles.hint, { color: colors.textSecondary }]}>
          Every auto-collected notification stays in Draft until you verify it against the official
          source PDF/page and approve it.
        </Text>
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg, gap: spacing.lg },
  alertTitle: { fontSize: 15, fontWeight: '800', marginBottom: 4 },
  alertText: { fontSize: 13, lineHeight: 18 },
  grid: { flexDirection: 'row', gap: spacing.md },
  statCard: { flex: 1, alignItems: 'center' },
  statNum: { fontSize: 28, fontWeight: '800' },
  statLabel: { fontSize: 12, marginTop: 2 },
  menu: { gap: spacing.md },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sectionTitle: { fontSize: 16, fontWeight: '700' },
  hint: { fontSize: 13, lineHeight: 19, marginTop: spacing.xs },
});
