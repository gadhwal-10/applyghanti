import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import type { Session, User } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import { ENV } from '@/lib/env';
import type { Profile } from '@/types/database';
import { queryClient } from '@/lib/queryClient';

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  isAdmin: boolean;
  isLoading: boolean;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function extractTokenParams(url: string): {
  accessToken: string | null;
  refreshToken: string | null;
  type: string | null;
  code: string | null;
} {
  const hashIndex = url.indexOf('#');
  const hashPart = hashIndex >= 0 ? url.slice(hashIndex + 1) : '';
  const queryIndex = url.indexOf('?');
  const queryPart =
    queryIndex >= 0 ? url.slice(queryIndex + 1, hashIndex >= 0 ? hashIndex : undefined) : '';

  const merged = new URLSearchParams(hashPart || queryPart);
  return {
    accessToken: merged.get('access_token'),
    refreshToken: merged.get('refresh_token'),
    type: merged.get('type'),
    code: merged.get('code'),
  };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const loadProfile = useCallback(async (userId: string | undefined) => {
    if (!userId) {
      setProfile(null);
      return;
    }
    const { data } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle();
    setProfile((data as Profile | null) ?? null);
  }, []);

  const refreshProfile = useCallback(async () => {
    await loadProfile(session?.user?.id);
  }, [loadProfile, session?.user?.id]);

  // Restore session & subscribe to auth state changes
  useEffect(() => {
    let active = true;

    supabase.auth.getSession().then(async ({ data }) => {
      if (!active) return;
      setSession(data.session ?? null);
      await loadProfile(data.session?.user?.id);
      setIsLoading(false);
    });

    const { data: sub } = supabase.auth.onAuthStateChange(async (_event, nextSession) => {
      if (!active) return;
      setSession(nextSession ?? null);
      await loadProfile(nextSession?.user?.id);
    });

    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, [loadProfile]);

  // Handle deep links for password reset & email verification
  useEffect(() => {
    const handleUrl = async (url: string | null) => {
      if (!url || !url.startsWith(`${ENV.APP_SCHEME}://`)) return;
      const { accessToken, refreshToken, type, code } = extractTokenParams(url);

      if (code) {
        await supabase.auth.exchangeCodeForSession(code).catch(() => undefined);
      } else if (accessToken && refreshToken) {
        await supabase.auth
          .setSession({ access_token: accessToken, refresh_token: refreshToken })
          .catch(() => undefined);
      }

      if (url.includes('reset-password') || type === 'recovery') {
        router.push('/(auth)/reset-password');
      } else if (url.includes('verify-email') || type === 'signup') {
        router.replace('/(tabs)');
      }
    };

    Linking.getInitialURL().then(handleUrl);
    const listener = Linking.addEventListener('url', ({ url }) => handleUrl(url));
    return () => listener.remove();
  }, []);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    setProfile(null);
    setSession(null);
    queryClient.clear();
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user: session?.user ?? null,
      profile,
      isAdmin: profile?.role === 'admin',
      isLoading,
      refreshProfile,
      signOut,
    }),
    [session, profile, isLoading, refreshProfile, signOut]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
