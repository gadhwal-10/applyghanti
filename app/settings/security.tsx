import React, { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/features/auth/AuthProvider';
import { changePasswordSchema, type ChangePasswordValues } from '@/features/auth/schemas';
import { deleteOwnAccount } from '@/features/auth/authService';
import { mapAuthError } from '@/features/auth/rateLimit';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

export default function SecuritySettingsScreen() {
  const { colors } = useTheme();
  const { user, signOut } = useAuth();
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ChangePasswordValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
  });

  const onChangePassword = async (values: ChangePasswordValues) => {
    if (!user?.email) return;
    setMessage(null);
    setSaving(true);
    try {
      // Re-authenticate with current password first
      const { error: reauthErr } = await supabase.auth.signInWithPassword({
        email: user.email,
        password: values.currentPassword,
      });
      if (reauthErr) {
        setMessage({ type: 'err', text: 'Current password is incorrect.' });
        return;
      }

      const { error } = await supabase.auth.updateUser({ password: values.newPassword });
      if (error) {
        setMessage({ type: 'err', text: mapAuthError(error) });
        return;
      }
      reset();
      setMessage({ type: 'ok', text: 'Password updated successfully.' });
    } catch (err) {
      setMessage({ type: 'err', text: mapAuthError(err) });
    } finally {
      setSaving(false);
    }
  };

  const confirmDeleteAccount = () => {
    Alert.alert(
      'Delete account permanently?',
      'This will delete your account, eligibility profile, tracked applications, custom jobs, and notifications. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete account',
          style: 'destructive',
          onPress: async () => {
            setDeleting(true);
            try {
              await deleteOwnAccount();
              await signOut();
              router.replace('/(auth)/sign-in');
            } catch (err) {
              Alert.alert('Could not delete account', mapAuthError(err));
            } finally {
              setDeleting(false);
            }
          },
        },
      ]
    );
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.container}
    >
      <Card style={styles.section}>
        <Text style={[styles.title, { color: colors.text }]}>Change password</Text>
        {message ? (
          <View
            style={[
              styles.banner,
              {
                backgroundColor: message.type === 'ok' ? colors.successSoft : colors.dangerSoft,
                borderColor: message.type === 'ok' ? colors.success : colors.danger,
              },
            ]}
          >
            <Text style={{ color: message.type === 'ok' ? colors.success : colors.danger }}>
              {message.text}
            </Text>
          </View>
        ) : null}

        <Controller
          control={control}
          name="currentPassword"
          render={({ field: { onChange, onBlur, value } }) => (
            <Input
              label="Current password"
              secureTextEntry
              value={value}
              onBlur={onBlur}
              onChangeText={onChange}
              error={errors.currentPassword?.message}
            />
          )}
        />
        <Controller
          control={control}
          name="newPassword"
          render={({ field: { onChange, onBlur, value } }) => (
            <Input
              label="New password"
              secureTextEntry
              value={value}
              onBlur={onBlur}
              onChangeText={onChange}
              error={errors.newPassword?.message}
            />
          )}
        />
        <Controller
          control={control}
          name="confirmPassword"
          render={({ field: { onChange, onBlur, value } }) => (
            <Input
              label="Confirm new password"
              secureTextEntry
              value={value}
              onBlur={onBlur}
              onChangeText={onChange}
              error={errors.confirmPassword?.message}
            />
          )}
        />
        <Button title="Update password" onPress={handleSubmit(onChangePassword)} loading={saving} />
      </Card>

      <Card style={[styles.section, { borderColor: colors.danger }]}>
        <Text style={[styles.title, { color: colors.danger }]}>Delete account</Text>
        <Text style={[styles.desc, { color: colors.textSecondary }]}>
          Permanently remove your ApplyGhanti account and all personal data stored on our servers.
        </Text>
        <Button
          title="Delete my account"
          variant="danger"
          loading={deleting}
          onPress={confirmDeleteAccount}
        />
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg, gap: spacing.lg },
  section: { gap: spacing.xs },
  title: { fontSize: 17, fontWeight: '700', marginBottom: spacing.sm },
  desc: { fontSize: 14, lineHeight: 20, marginBottom: spacing.md },
  banner: { padding: spacing.md, borderRadius: 10, borderWidth: 1, marginBottom: spacing.md },
});
