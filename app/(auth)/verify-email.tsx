import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '@/lib/supabase';
import { getAuthRedirectUrl } from '@/features/auth/authService';
import { mapAuthError } from '@/features/auth/rateLimit';
import { Button } from '@/components/ui/Button';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

export default function VerifyEmailScreen() {
  const { colors } = useTheme();
  const { email } = useLocalSearchParams<{ email?: string }>();
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleResend = async () => {
    if (!email) return;
    setLoading(true);
    setStatusMsg(null);
    try {
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email,
        options: { emailRedirectTo: getAuthRedirectUrl('verify-email') },
      });
      if (error) {
        setStatusMsg(mapAuthError(error));
      } else {
        setStatusMsg('Verification email resent. Please check your inbox and spam folder.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <Ionicons name="mail-open-outline" size={56} color={colors.primary} />
      <Text style={[styles.title, { color: colors.text }]}>Check your email</Text>
      <Text style={[styles.desc, { color: colors.textSecondary }]}>
        We sent a verification link to{' '}
        <Text style={{ fontWeight: '700', color: colors.text }}>{email ?? 'your email'}</Text>. Tap
        the link on this device to verify your account and return to ApplyGhanti.
      </Text>

      {statusMsg ? (
        <Text style={[styles.status, { color: colors.info }]}>{statusMsg}</Text>
      ) : null}

      <View style={styles.actions}>
        <Button title="Resend verification email" onPress={handleResend} loading={loading} variant="outline" />
        <Button title="Back to sign in" onPress={() => router.replace('/(auth)/sign-in')} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.xxl,
  },
  title: { fontSize: 22, fontWeight: '800', marginTop: spacing.lg },
  desc: { fontSize: 14, textAlign: 'center', lineHeight: 21, marginTop: spacing.sm },
  status: { fontSize: 13, textAlign: 'center', marginTop: spacing.md },
  actions: { width: '100%', gap: spacing.md, marginTop: spacing.xxl },
});
