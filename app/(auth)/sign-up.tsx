import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Link, router } from 'expo-router';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { supabase } from '@/lib/supabase';
import { signUpSchema, type SignUpValues } from '@/features/auth/schemas';
import { checkClientRateLimit, mapAuthError, recordAuthFailure } from '@/features/auth/rateLimit';
import { getAuthRedirectUrl } from '@/features/auth/authService';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { DisclaimerFooter } from '@/components/ui/Banners';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

export default function SignUpScreen() {
  const { colors } = useTheme();
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<SignUpValues>({
    resolver: zodResolver(signUpSchema),
    defaultValues: { fullName: '', email: '', password: '', confirmPassword: '' },
  });

  const onSubmit = async (values: SignUpValues) => {
    setFormError(null);
    const localLimit = await checkClientRateLimit('sign_up', values.email);
    if (!localLimit.allowed) {
      setFormError(`Too many attempts. Please wait ${localLimit.waitSeconds}s before retrying.`);
      return;
    }

    setLoading(true);
    try {
      const { error } = await supabase.auth.signUp({
        email: values.email.trim().toLowerCase(),
        password: values.password,
        options: {
          data: { full_name: values.fullName.trim() },
          emailRedirectTo: getAuthRedirectUrl('verify-email'),
        },
      });

      if (error) {
        await recordAuthFailure('sign_up', values.email);
        setFormError(mapAuthError(error));
        return;
      }

      router.replace({
        pathname: '/(auth)/verify-email',
        params: { email: values.email.trim().toLowerCase() },
      });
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
        <Text style={[styles.heading, { color: colors.text }]}>Create your account</Text>
        <Text style={[styles.sub, { color: colors.textSecondary }]}>
          We will send a verification link to your email before you sign in.
        </Text>

        {formError ? (
          <View style={[styles.errorBox, { backgroundColor: colors.dangerSoft, borderColor: colors.danger }]}>
            <Text style={[styles.errorText, { color: colors.danger }]}>{formError}</Text>
          </View>
        ) : null}

        <Controller
          control={control}
          name="fullName"
          render={({ field: { onChange, onBlur, value } }) => (
            <Input
              label="Full name"
              placeholder="Aarav Sharma"
              value={value}
              onBlur={onBlur}
              onChangeText={onChange}
              error={errors.fullName?.message}
            />
          )}
        />

        <Controller
          control={control}
          name="email"
          render={({ field: { onChange, onBlur, value } }) => (
            <Input
              label="Email"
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

        <Controller
          control={control}
          name="password"
          render={({ field: { onChange, onBlur, value } }) => (
            <Input
              label="Password"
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
              label="Confirm password"
              secureTextEntry
              placeholder="Re-enter password"
              value={value}
              onBlur={onBlur}
              onChangeText={onChange}
              error={errors.confirmPassword?.message}
            />
          )}
        />

        <Button title="Create account" onPress={handleSubmit(onSubmit)} loading={loading} />

        <View style={styles.footerRow}>
          <Text style={{ color: colors.textSecondary }}>Already have an account? </Text>
          <Link href="/(auth)/sign-in" style={[styles.link, { color: colors.primary }]}>
            Sign in
          </Link>
        </View>

        <DisclaimerFooter />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.xl },
  heading: { fontSize: 24, fontWeight: '800', marginBottom: spacing.xs },
  sub: { fontSize: 14, lineHeight: 20, marginBottom: spacing.xl },
  errorBox: { padding: spacing.md, borderRadius: 10, borderWidth: 1, marginBottom: spacing.md },
  errorText: { fontSize: 13 },
  footerRow: { flexDirection: 'row', justifyContent: 'center', marginTop: spacing.xl },
  link: { fontWeight: '700' },
});
