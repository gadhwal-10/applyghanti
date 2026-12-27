import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { supabase } from '@/lib/supabase';
import { resetPasswordSchema, type ResetPasswordValues } from '@/features/auth/schemas';
import { mapAuthError } from '@/features/auth/rateLimit';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

export default function ResetPasswordScreen() {
  const { colors } = useTheme();
  const [formError, setFormError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<ResetPasswordValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: '', confirmPassword: '' },
  });

  const onSubmit = async (values: ResetPasswordValues) => {
    setFormError(null);
    setLoading(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: values.password });
      if (error) {
        setFormError(mapAuthError(error));
        return;
      }
      setSuccess(true);
    } catch (err) {
      setFormError(mapAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <Text style={[styles.heading, { color: colors.text }]}>Set a new password</Text>
        <Text style={[styles.sub, { color: colors.textSecondary }]}>
          Choose a strong password with at least 8 characters, an uppercase letter, and a number.
        </Text>

        {formError ? (
          <View style={[styles.box, { backgroundColor: colors.dangerSoft, borderColor: colors.danger }]}>
            <Text style={{ color: colors.danger, fontSize: 13 }}>{formError}</Text>
          </View>
        ) : null}

        {success ? (
          <View style={{ gap: spacing.lg }}>
            <View style={[styles.box, { backgroundColor: colors.successSoft, borderColor: colors.success }]}>
              <Text style={{ color: colors.success, fontSize: 14 }}>
                Your password has been updated.
              </Text>
            </View>
            <Button title="Continue to app" onPress={() => router.replace('/(tabs)')} />
          </View>
        ) : (
          <>
            <Controller
              control={control}
              name="password"
              render={({ field: { onChange, onBlur, value } }) => (
                <Input
                  label="New password"
                  secureTextEntry
                  placeholder="Min 8 chars, 1 uppercase, 1 number"
                  value={value}
                  onBlur={onBlur}
                  onChangeText={onChange}
                  error={errors.password?.message}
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
                  placeholder="Re-enter password"
                  value={value}
                  onBlur={onBlur}
                  onChangeText={onChange}
                  error={errors.confirmPassword?.message}
                />
              )}
            />
            <Button title="Update password" onPress={handleSubmit(onSubmit)} loading={loading} />
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.xl },
  heading: { fontSize: 22, fontWeight: '800', marginBottom: spacing.xs },
  sub: { fontSize: 14, lineHeight: 20, marginBottom: spacing.xl },
  box: { padding: spacing.md, borderRadius: 10, borderWidth: 1, marginBottom: spacing.md },
});
