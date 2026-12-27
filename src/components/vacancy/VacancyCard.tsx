import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { VacancyWithLifecycle } from '@/types/database';
import { CATEGORY_LABEL_MAP } from '@/lib/constants';
import { formatDeadlineCountdown, formatISTDate } from '@/lib/ist';
import { formatTotalVacancies, getRrbDistinctionBadge } from '@/features/vacancies/formatters';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

export function VacancyCard({
  vacancy,
  onPress,
  trackedStatusLabel,
}: {
  vacancy: VacancyWithLifecycle;
  onPress: () => void;
  trackedStatusLabel?: string;
}) {
  const { colors } = useTheme();
  const rrbBadge = getRrbDistinctionBadge(vacancy.sub_category);
  const countdown = formatDeadlineCountdown(vacancy.apply_end_at);

  const lifecycleTone =
    vacancy.lifecycle_status === 'closing_soon'
      ? 'danger'
      : vacancy.lifecycle_status === 'upcoming'
      ? 'info'
      : vacancy.lifecycle_status === 'closed'
      ? 'default'
      : 'success';

  const lifecycleLabel =
    vacancy.lifecycle_status === 'closing_soon'
      ? `Closing soon • ${countdown}`
      : vacancy.lifecycle_status === 'upcoming'
      ? 'Upcoming'
      : vacancy.lifecycle_status === 'closed'
      ? 'Closed'
      : 'Open';

  return (
    <Pressable onPress={onPress} style={({ pressed }) => ({ opacity: pressed ? 0.92 : 1 })}>
      <Card style={styles.card}>
        <View style={styles.badgeRow}>
          <Badge label={lifecycleLabel} tone={lifecycleTone} />
          {vacancy.is_new ? <Badge label="NEW" tone="new" /> : null}
          {vacancy.is_dummy ? <Badge label="DUMMY" tone="dummy" /> : null}
          {rrbBadge ? <Badge label={rrbBadge.label} tone={rrbBadge.tone} /> : null}
          {trackedStatusLabel ? <Badge label={trackedStatusLabel} tone="primary" /> : null}
        </View>

        <Text style={[styles.title, { color: colors.text }]} numberOfLines={2}>
          {vacancy.title}
        </Text>
        <Text style={[styles.org, { color: colors.textSecondary }]} numberOfLines={1}>
          {vacancy.organisation}
        </Text>

        <View style={styles.metaGrid}>
          <View style={styles.metaItem}>
            <Ionicons name="folder-outline" size={14} color={colors.textMuted} />
            <Text style={[styles.metaText, { color: colors.textMuted }]} numberOfLines={1}>
              {CATEGORY_LABEL_MAP[vacancy.category]}
            </Text>
          </View>
          <View style={styles.metaItem}>
            <Ionicons name="people-outline" size={14} color={colors.textMuted} />
            <Text style={[styles.metaText, { color: colors.textMuted }]}>
              {formatTotalVacancies(vacancy)} posts
            </Text>
          </View>
        </View>

        <View style={[styles.footer, { borderTopColor: colors.border }]}>
          <Text style={[styles.dateText, { color: colors.textSecondary }]}>
            {vacancy.lifecycle_status === 'upcoming'
              ? `Opens: ${formatISTDate(vacancy.apply_start_at)}`
              : `Last date: ${formatISTDate(vacancy.apply_end_at)}`}
          </Text>
          <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
        </View>
      </Card>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: spacing.md, padding: spacing.md },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: spacing.sm,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    lineHeight: 22,
  },
  org: {
    fontSize: 13,
    marginTop: 2,
  },
  metaGrid: {
    flexDirection: 'row',
    gap: spacing.lg,
    marginTop: spacing.sm,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flexShrink: 1,
  },
  metaText: {
    fontSize: 12,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    paddingTop: spacing.sm,
    marginTop: spacing.sm,
  },
  dateText: {
    fontSize: 12,
    fontWeight: '600',
  },
});
