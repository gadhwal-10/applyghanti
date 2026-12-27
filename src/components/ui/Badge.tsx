import React from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme } from '@/theme/ThemeProvider';
import { radius } from '@/theme/tokens';

export type BadgeTone =
  | 'default'
  | 'primary'
  | 'success'
  | 'warning'
  | 'danger'
  | 'info'
  | 'new'
  | 'dummy'
  | 'railway'
  | 'gramin';

export function Badge({
  label,
  tone = 'default',
  style,
}: {
  label: string;
  tone?: BadgeTone;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();

  let bg = colors.surfaceAlt;
  let fg = colors.textSecondary;

  switch (tone) {
    case 'primary':
      bg = colors.primarySoft;
      fg = colors.primary;
      break;
    case 'success':
      bg = colors.successSoft;
      fg = colors.success;
      break;
    case 'warning':
      bg = colors.warningSoft;
      fg = colors.warning;
      break;
    case 'danger':
      bg = colors.dangerSoft;
      fg = colors.danger;
      break;
    case 'info':
      bg = colors.infoSoft;
      fg = colors.info;
      break;
    case 'new':
      bg = colors.badgeNew;
      fg = '#FFFFFF';
      break;
    case 'dummy':
      bg = colors.badgeDummy;
      fg = colors.badgeDummyText;
      break;
    case 'railway':
      bg = colors.railwayBadgeBg;
      fg = colors.railwayBadgeText;
      break;
    case 'gramin':
      bg = colors.graminBadgeBg;
      fg = colors.graminBadgeText;
      break;
  }

  return (
    <View style={[styles.badge, { backgroundColor: bg }, style]}>
      <Text style={[styles.text, { color: fg }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.pill,
    alignSelf: 'flex-start',
  },
  text: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
});
