import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import type { EligibilityResult } from '@/features/eligibility/engine';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

export function EligibilityCard({
  result,
  isSignedIn,
}: {
  result: EligibilityResult;
  isSignedIn: boolean;
}) {
  const { colors } = useTheme();

  const statusMeta =
    result.status === 'eligible'
      ? {
          label: 'Eligible',
          tone: 'success' as const,
          icon: 'checkmark-circle' as const,
          color: colors.success,
        }
      : result.status === 'not_eligible'
      ? {
          label: 'Not eligible',
          tone: 'danger' as const,
          icon: 'close-circle' as const,
          color: colors.danger,
        }
      : {
          label: "Can't tell",
          tone: 'warning' as const,
          icon: 'help-circle' as const,
          color: colors.warning,
        };

  return (
    <Card style={styles.card}>
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <Ionicons name={statusMeta.icon} size={22} color={statusMeta.color} />
          <Text style={[styles.title, { color: colors.text }]}>Eligibility check</Text>
        </View>
        <Badge label={statusMeta.label} tone={statusMeta.tone} />
      </View>

      {result.reasons.length > 0 ? (
        <View style={[styles.reasonBox, { backgroundColor: colors.dangerSoft }]}>
          {result.reasons.map((r, i) => (
            <Text key={i} style={[styles.reasonText, { color: colors.danger }]}>
              • {r}
            </Text>
          ))}
        </View>
      ) : null}

      {result.checks.length > 0 ? (
        <View style={styles.checks}>
          {result.checks.map((chk) => (
            <View key={chk.criterion} style={styles.checkRow}>
              <Ionicons
                name={
                  chk.status === 'eligible'
                    ? 'checkmark-circle-outline'
                    : chk.status === 'not_eligible'
                    ? 'close-circle-outline'
                    : 'help-circle-outline'
                }
                size={16}
                color={
                  chk.status === 'eligible'
                    ? colors.success
                    : chk.status === 'not_eligible'
                    ? colors.danger
                    : colors.warning
                }
              />
              <View style={{ flex: 1 }}>
                <Text style={[styles.criterion, { color: colors.text }]}>{chk.criterion}</Text>
                <Text style={[styles.detail, { color: colors.textSecondary }]}>{chk.detail}</Text>
              </View>
            </View>
          ))}
        </View>
      ) : (
        <Text style={[styles.hint, { color: colors.textSecondary }]}>
          {isSignedIn
            ? 'Add your optional eligibility details (DOB, category, education, languages, physical measurements) to see instant checks.'
            : 'Sign in and optionally fill your eligibility profile to check eligibility.'}
        </Text>
      )}

      {result.missingProfileFields.length > 0 && isSignedIn ? (
        <Button
          title="Complete optional eligibility profile"
          variant="outline"
          size="sm"
          style={{ marginTop: spacing.md }}
          onPress={() => router.push('/settings/eligibility')}
        />
      ) : !isSignedIn ? (
        <Button
          title="Sign in to check eligibility"
          variant="outline"
          size="sm"
          style={{ marginTop: spacing.md }}
          onPress={() => router.push('/(auth)/sign-in')}
        />
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: spacing.md },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  title: { fontSize: 16, fontWeight: '700' },
  reasonBox: {
    padding: spacing.sm,
    borderRadius: 8,
    marginBottom: spacing.sm,
    gap: 4,
  },
  reasonText: { fontSize: 13, lineHeight: 18 },
  checks: { gap: spacing.sm },
  checkRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  criterion: { fontSize: 13, fontWeight: '700' },
  detail: { fontSize: 12, lineHeight: 17 },
  hint: { fontSize: 13, lineHeight: 19 },
});
