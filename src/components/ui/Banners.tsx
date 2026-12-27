import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useNetInfo } from '@react-native-community/netinfo';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/theme/ThemeProvider';
import { NON_GOV_DISCLAIMER } from '@/lib/constants';
import { radius, spacing } from '@/theme/tokens';

export function OfflineBanner() {
  const netInfo = useNetInfo();
  const { colors } = useTheme();

  if (netInfo.isConnected !== false) return null;

  return (
    <View style={[styles.offline, { backgroundColor: colors.warningSoft, borderColor: colors.warning }]}>
      <Ionicons name="cloud-offline-outline" size={16} color={colors.warning} />
      <Text style={[styles.offlineText, { color: colors.warning }]}>
        You are offline. Showing cached data where available.
      </Text>
    </View>
  );
}

export function DisclaimerFooter({ compact = false }: { compact?: boolean }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.disclaimer, { backgroundColor: colors.surfaceAlt, borderColor: colors.border }]}>
      <Ionicons name="information-circle-outline" size={15} color={colors.textMuted} />
      <Text style={[styles.disclaimerText, { color: colors.textMuted }]}>
        {compact
          ? 'Not a government app. Always verify on the official notification.'
          : NON_GOV_DISCLAIMER}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  offline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
  },
  offlineText: {
    fontSize: 12,
    fontWeight: '600',
    flex: 1,
  },
  disclaimer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    marginTop: spacing.lg,
  },
  disclaimerText: {
    fontSize: 12,
    lineHeight: 17,
    flex: 1,
  },
});
