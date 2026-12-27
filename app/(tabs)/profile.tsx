import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/features/auth/AuthProvider';
import { useTheme, type ThemeMode } from '@/theme/ThemeProvider';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Chip } from '@/components/ui/Chip';
import { DisclaimerFooter } from '@/components/ui/Banners';
import { spacing } from '@/theme/tokens';

function SettingsRow({
  icon,
  title,
  subtitle,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  subtitle?: string;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      style={[styles.row, { borderBottomColor: colors.border }]}
    >
      <Ionicons name={icon} size={20} color={colors.primary} />
      <View style={{ flex: 1 }}>
        <Text style={[styles.rowTitle, { color: colors.text }]}>{title}</Text>
        {subtitle ? (
          <Text style={[styles.rowSub, { color: colors.textMuted }]}>{subtitle}</Text>
        ) : null}
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
    </Pressable>
  );
}

export default function ProfileScreen() {
  const { colors, mode, setMode } = useTheme();
  const { user, profile, isAdmin, signOut } = useAuth();

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.container}
    >
      <Card style={styles.section}>
        {user ? (
          <>
            <View style={styles.userRow}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.name, { color: colors.text }]}>
                  {profile?.full_name || 'ApplyGhanti User'}
                </Text>
                <Text style={[styles.email, { color: colors.textSecondary }]}>{user.email}</Text>
              </View>
              <Badge label={isAdmin ? 'ADMIN' : 'USER'} tone={isAdmin ? 'warning' : 'info'} />
            </View>
          </>
        ) : (
          <View style={{ gap: spacing.md }}>
            <Text style={[styles.name, { color: colors.text }]}>Guest mode</Text>
            <Text style={[styles.email, { color: colors.textSecondary }]}>
              Sign in to save applications, add custom jobs, check eligibility, and receive deadline alerts.
            </Text>
            <Button title="Sign in / Create account" onPress={() => router.push('/(auth)/sign-in')} />
          </View>
        )}
      </Card>

      {user ? (
        <Card style={styles.menuCard}>
          <SettingsRow
            icon="shield-checkmark-outline"
            title="Eligibility profile (optional)"
            subtitle="DOB, category, state, education, languages, physical standards"
            onPress={() => router.push('/settings/eligibility')}
          />
          <SettingsRow
            icon="notifications-outline"
            title="Notification settings"
            subtitle="Email and push toggles"
            onPress={() => router.push('/settings/notifications')}
          />
          <SettingsRow
            icon="key-outline"
            title="Security & account"
            subtitle="Change password or delete account"
            onPress={() => router.push('/settings/security')}
          />
          {isAdmin ? (
            <SettingsRow
              icon="construct-outline"
              title="Admin Console"
              subtitle="Review drafts, corrigenda, sources & manual entry"
              onPress={() => router.push('/admin')}
            />
          ) : null}
        </Card>
      ) : null}

      <Card style={styles.section}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>Appearance</Text>
        <View style={styles.chips}>
          {(['system', 'light', 'dark'] as ThemeMode[]).map((opt) => (
            <Chip
              key={opt}
              label={opt.charAt(0).toUpperCase() + opt.slice(1)}
              selected={mode === opt}
              onPress={() => setMode(opt)}
            />
          ))}
        </View>
      </Card>

      {user ? (
        <Button title="Sign out" variant="outline" onPress={signOut} />
      ) : null}

      <DisclaimerFooter />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg, gap: spacing.lg, paddingBottom: 40 },
  section: {},
  menuCard: { padding: 0, overflow: 'hidden' },
  userRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  name: { fontSize: 18, fontWeight: '800' },
  email: { fontSize: 13, marginTop: 2 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  rowTitle: { fontSize: 15, fontWeight: '600' },
  rowSub: { fontSize: 12, marginTop: 2 },
  sectionTitle: { fontSize: 15, fontWeight: '700', marginBottom: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap' },
});
