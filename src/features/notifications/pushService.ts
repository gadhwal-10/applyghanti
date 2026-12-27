import { Platform } from 'react-native';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { ENV } from '@/lib/env';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

export async function registerForPushNotificationsAsync(userId: string): Promise<string | null> {
  if (!Device.isDevice || Platform.OS === 'web') {
    return null;
  }

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'ApplyGhanti Alerts',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#1D4ED8',
    });
  }

  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;
  if (existingStatus !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }
  if (finalStatus !== 'granted') {
    return null;
  }

  const projectId =
    ENV.EAS_PROJECT_ID ||
    Constants.expoConfig?.extra?.eas?.projectId ||
    Constants.easConfig?.projectId;

  if (!projectId) {
    return null;
  }

  const tokenResp = await Notifications.getExpoPushTokenAsync({ projectId });
  const token = tokenResp.data;

  if (token) {
    await supabase.from('push_tokens').upsert(
      {
        user_id: userId,
        expo_push_token: token,
        platform: Platform.OS === 'ios' ? 'ios' : 'android',
        is_active: true,
        last_seen_at: new Date().toISOString(),
      },
      { onConflict: 'expo_push_token' }
    );
  }

  return token;
}

export function handleNotificationTapData(data: Record<string, unknown> | undefined) {
  if (!data) return;
  if (typeof data.vacancy_id === 'string' && data.vacancy_id) {
    router.push(`/vacancy/${data.vacancy_id}`);
  } else if (typeof data.custom_job_id === 'string' && data.custom_job_id) {
    router.push(`/custom-job/${data.custom_job_id}`);
  } else if (data.type === 'source_alert') {
    router.push('/admin/sources');
  } else {
    router.push('/(tabs)/notifications');
  }
}
