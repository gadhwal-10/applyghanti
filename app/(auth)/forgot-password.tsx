import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { supabase } from '@/lib/supabase';
import { forgotPasswordSchema, type ForgotPasswordValues } from '@/features/auth/schemas';
import { checkClientRateLimit, mapAuthError, recordAuthFailure } from '@/features/auth/rateLimit';
import { getAuthRedirectUrl } from '@/features/auth/authService';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

export default function ForgotPasswordScreen() {
  const { colors } = useTheme();
  const [sent, setSent] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<ForgotPasswordValues>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: '' },
  });

  const onSubmit = async (values: ForgotPasswordValues) => {
    setFormError(null);
    const localLimit = await checkClientRateLimit('forgot_password', values.email);
    if (!localLimit.allowed) {
      setFormError(`Please wait ${localLimit.waitSeconds}s before requesting another reset link.`);
      return;
    }

    setLoading(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(
        values.email.trim().toLowerCase(),
        { redirectTo: getAuthRedirectUrl('reset-password') }
      );
      await recordAuthFailure('forgot_password', values.email);
      if (error) {
        setFormError(mapAuthError(error));
        return;
      }
      setSent(true);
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
        <Text style={[styles.heading, { color: colors.text }]}>Reset your password</Text>
        <Text style={[styles.sub, { color: colors.textSecondary }]}>
          Enter your email and we will send a deep link that opens directly inside ApplyGhanti to set
          a new password.
        </Text>

        {sent ? (
          <View style={[styles.box, { backgroundColor: colors.successSoft, borderColor: colors.success }]}>
            <Text style={{ color: colors.success, fontSize: 14, lineHeight: 20 }}>
              If an account exists for that email, a password reset link has been sent. Open the
              link on this device to continue.
            </Text>
          </View>
        ) : null}

        {formError ? (
          <View style={[styles.box, { backgroundColor: colors.dangerSoft, borderColor: colors.danger }]}>
            <Text style={{ color: colors.danger, fontSize: 13 }}>{formError}</Text>
          </View>
        ) : null}

        <Controller
          control={control}
          name="email"
          render={({ field: { onChange, onBlur, value } }) => (
            <Input
              label="Account email"
              autoCapitalize="none"
              keyboardType="email-address"
              placeholder="you@example.com"
              value={value}
              onBlur={onBlur}
              onChangeText={onChange}
              error={errors.email?.message}
            />
          )}
        />

        <Button title="Send reset link" onPress={handleSubmit(onSubmit)} loading={loading} />
        <Button
          title="Back to sign in"
          variant="ghost"
          onPress={() => router.back()}
          style={{ marginTop: spacing.md }}
        />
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
