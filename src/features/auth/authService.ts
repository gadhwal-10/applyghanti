import { supabase } from '@/lib/supabase';
import { ENV } from '@/lib/env';

export async function callAuthGuard(action: 'sign_in' | 'sign_up' | 'forgot_password', email: string) {
  try {
    const { data, error } = await supabase.functions.invoke('auth-guard', {
      body: { action, email: email.trim().toLowerCase() },
    });
    if (error) return { allowed: true, waitSeconds: 0 };
    return data as { allowed: boolean; waitSeconds: number; message?: string };
  } catch {
    // Do not block users if edge function is not yet deployed in local dev
    return { allowed: true, waitSeconds: 0 };
  }
}

export async function recordServerAuthFailure(
  action: 'sign_in' | 'sign_up' | 'forgot_password',
  email: string
) {
  try {
    await supabase.functions.invoke('auth-guard', {
      body: { action, email: email.trim().toLowerCase(), mode: 'record_failure' },
    });
  } catch {
    // Best-effort
  }
}

export function getAuthRedirectUrl(path: 'verify-email' | 'reset-password') {
  return `${ENV.APP_SCHEME}://${path}`;
}

export async function deleteOwnAccount() {
  const { error } = await supabase.functions.invoke('delete-account', {
    method: 'POST',
  });
  if (error) throw error;
}
