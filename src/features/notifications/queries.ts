import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/features/auth/AuthProvider';
import type { NotificationPreferences, NotificationRecord } from '@/types/database';

export function useNotificationsQuery() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['notifications', user?.id],
    enabled: Boolean(user?.id),
    queryFn: async (): Promise<NotificationRecord[]> => {
      const { data, error } = await supabase
        .from('notifications')
        .select('*')
        .eq('user_id', user!.id)
        .order('created_at', { ascending: false })
        .limit(100);
      if (error) throw error;
      return (data as NotificationRecord[]) ?? [];
    },
  });
}

export function useUnreadNotificationsCount() {
  const { data } = useNotificationsQuery();
  return (data ?? []).filter((n) => !n.is_read).length;
}

export function useMarkNotificationReadMutation() {
  const { user } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('notifications')
        .update({ is_read: true, read_at: new Date().toISOString() })
        .eq('id', id)
        .eq('user_id', user!.id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['notifications', user?.id] });
    },
  });
}

export function useMarkAllNotificationsReadMutation() {
  const { user } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from('notifications')
        .update({ is_read: true, read_at: new Date().toISOString() })
        .eq('user_id', user!.id)
        .eq('is_read', false);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['notifications', user?.id] });
    },
  });
}

export function useNotificationPreferencesQuery() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['notification-preferences', user?.id],
    enabled: Boolean(user?.id),
    queryFn: async (): Promise<NotificationPreferences> => {
      const { data, error } = await supabase
        .from('notification_preferences')
        .select('*')
        .eq('user_id', user!.id)
        .maybeSingle();
      if (error) throw error;
      if (data) return data as NotificationPreferences;
      return {
        user_id: user!.id,
        push_enabled: true,
        email_enabled: true,
        updated_at: new Date().toISOString(),
      };
    },
  });
}

export function useUpdateNotificationPreferencesMutation() {
  const { user } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (prefs: { push_enabled: boolean; email_enabled: boolean }) => {
      const { data, error } = await supabase
        .from('notification_preferences')
        .upsert({ user_id: user!.id, ...prefs })
        .select()
        .single();
      if (error) throw error;
      return data as NotificationPreferences;
    },
    onSuccess: (data) => {
      qc.setQueryData(['notification-preferences', user?.id], data);
    },
  });
}
