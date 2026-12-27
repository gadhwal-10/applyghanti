import React from 'react';
import { Alert, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import {
  useNotificationPreferencesQuery,
  useUpdateNotificationPreferencesMutation,
} from '@/features/notifications/queries';
import { SUPPORT_EMAIL } from '@/lib/constants';
import { Card } from '@/components/ui/Card';
import { LoadingState } from '@/components/ui/States';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

export default function NotificationSettingsScreen() {
  const { colors } = useTheme();
  const { data: prefs, isLoading } = useNotificationPreferencesQuery();
  const update = useUpdateNotificationPreferencesMutation();

  if (isLoading || !prefs) return <LoadingState label="Loading preferences..." />;

  const toggle = async (key: 'push_enabled' | 'email_enabled', value: boolean) => {
    try {
      await update.mutateAsync({
        push_enabled: key === 'push_enabled' ? value : prefs.push_enabled,
        email_enabled: key === 'email_enabled' ? value : prefs.email_enabled,
      });
    } catch (err) {
      Alert.alert('Could not update', err instanceof Error ? err.message : 'Please try again.');
    }
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.container}
    >
      <Card>
        <View style={[styles.row, { borderBottomColor: colors.border }]}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.title, { color: colors.text }]}>Push notifications</Text>
            <Text style={[styles.sub, { color: colors.textSecondary }]}>
              Deadline reminders (3 days before & immediate on late save), admit cards, exams, results, and date changes.
            </Text>
          </View>
          <Switch
            value={prefs.push_enabled}
            onValueChange={(v) => toggle('push_enabled', v)}
          />
        </View>

        <View style={[styles.row, { borderBottomWidth: 0 }]}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.title, { color: colors.text }]}>Email alerts</Text>
            <Text style={[styles.sub, { color: colors.textSecondary }]}>
              Emails sent via {SUPPORT_EMAIL} (or verified sender with reply-to) containing title, deadline in IST, and apply link.
            </Text>
          </View>
          <Switch
            value={prefs.email_enabled}
            onValueChange={(v) => toggle('email_enabled', v)}
          />
        </View>
      </Card>

      <Text style={[styles.note, { color: colors.textMuted }]}>
        In-app alerts in the Notification Centre remain enabled so you never miss updates. Duplicate notifications are blocked automatically.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg, gap: spacing.md },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  title: { fontSize: 15, fontWeight: '700' },
  sub: { fontSize: 12, lineHeight: 17, marginTop: 3 },
  note: { fontSize: 12, lineHeight: 18 },
});
