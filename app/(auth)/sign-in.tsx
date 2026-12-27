import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Link, router } from 'expo-router';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { supabase } from '@/lib/supabase';
import { signInSchema, type SignInValues } from '@/features/auth/schemas';
import {
  checkClientRateLimit,
  clearAuthFailures,
  mapAuthError,
  recordAuthFailure,
} from '@/features/auth/rateLimit';
import { callAuthGuard, recordServerAuthFailure } from '@/features/auth/authService';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { DisclaimerFooter } from '@/components/ui/Banners';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

export default function SignInScreen() {
  const { colors } = useTheme();
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<SignInValues>({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = async (values: SignInValues) => {
    setFormError(null);
    const localLimit = await checkClientRateLimit('sign_in', values.email);
    if (!localLimit.allowed) {
      setFormError(`Too many failed attempts. Please wait ${localLimit.waitSeconds}s and try again.`);
      return;
    }

    setLoading(true);
    try {
      const serverLimit = await callAuthGuard('sign_in', values.email);
      if (!serverLimit.allowed) {
        setFormError(serverLimit.message ?? `Too many attempts. Wait ${serverLimit.waitSeconds}s.`);
        return;
      }

      const { error } = await supabase.auth.signInWithPassword({
        email: values.email.trim().toLowerCase(),
        password: values.password,
      });

      if (error) {
        const { waitSeconds } = await recordAuthFailure('sign_in', values.email);
        await recordServerAuthFailure('sign_in', values.email);
        const baseMsg = mapAuthError(error);
        setFormError(
          waitSeconds > 0
            ? `${baseMsg} Too many attempts — please wait ${waitSeconds}s before retrying.`
            : baseMsg
        );
        return;
      }

      await clearAuthFailures('sign_in', values.email);
      router.replace('/(tabs)');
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
        <Text style={[styles.heading, { color: colors.text }]}>Welcome to ApplyGhanti</Text>
        <Text style={[styles.sub, { color: colors.textSecondary }]}>
          Track government vacancies, check eligibility, and manage all your job applications in one place.
        </Text>

        {formError ? (
          <View style={[styles.errorBox, { backgroundColor: colors.dangerSoft, borderColor: colors.danger }]}>
            <Text style={[styles.errorText, { color: colors.danger }]}>{formError}</Text>
          </View>
        ) : null}

        <Controller
          control={control}
          name="email"
          render={({ field: { onChange, onBlur, value } }) => (
            <Input
              label="Email"
              autoCapitalize="none"
              keyboardType="email-address"
              autoComplete="email"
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
              autoComplete="password"
              placeholder="Your password"
              value={value}
              onBlur={onBlur}
              onChangeText={onChange}
              error={errors.password?.message}
            />
          )}
        />

        <Link href="/(auth)/forgot-password" style={[styles.linkRight, { color: colors.primary }]}>
          Forgot password?
        </Link>

        <Button title="Sign in" onPress={handleSubmit(onSubmit)} loading={loading} />

        <View style={styles.footerRow}>
          <Text style={{ color: colors.textSecondary }}>New here? </Text>
          <Link href="/(auth)/sign-up" style={[styles.link, { color: colors.primary }]}>
            Create an account
          </Link>
        </View>

        <DisclaimerFooter />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: spacing.xl,
  },
  heading: {
    fontSize: 24,
    fontWeight: '800',
    marginBottom: spacing.xs,
  },
  sub: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: spacing.xl,
  },
  errorBox: {
    padding: spacing.md,
    borderRadius: 10,
    borderWidth: 1,
    marginBottom: spacing.md,
  },
  errorText: {
    fontSize: 13,
    lineHeight: 18,
  },
  linkRight: {
    alignSelf: 'flex-end',
    fontSize: 13,
    fontWeight: '600',
    marginBottom: spacing.lg,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: spacing.xl,
  },
  link: {
    fontWeight: '700',
  },
});
