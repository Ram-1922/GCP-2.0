import { Image } from 'expo-image';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { FontFamily, GPayBrandColors, Radii } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { PaymentMethod } from '@/types/checklist';

const GOOGLE_G_ICON = require('@/assets/images/google-g.png');

interface PaymentModeBadgeProps {
  method: PaymentMethod | string | null | undefined;
  compact?: boolean;
}

/**
 * Payment mode badge:
 * - Cash: Pure green color only (no dollar sign)
 * - GPay: Exact uploaded 4-color Google G mark + clean grey "Pay" typography
 */
export function PaymentModeBadge({ method, compact = false }: PaymentModeBadgeProps) {
  const theme = useTheme();
  const isGPay = method === 'gpay';

  if (!isGPay) {
    return (
      <View
        style={[
          styles.badge,
          compact && styles.badgeCompact,
          {
            backgroundColor: theme.cashGreenBg,
            borderColor: theme.cashGreenBorder,
          },
        ]}>
        <View style={[styles.cashDot, { backgroundColor: theme.cashGreen }]} />
        <Text style={[styles.cashText, { color: theme.cashGreen }]}>Cash</Text>
      </View>
    );
  }

  return (
    <View
      style={[
        styles.badge,
        compact && styles.badgeCompact,
        {
          backgroundColor: theme.gpayBg,
          borderColor: theme.gpayBorder,
        },
      ]}>
      <Image
        source={GOOGLE_G_ICON}
        style={compact ? styles.gIconCompact : styles.gIcon}
        contentFit="contain"
      />
      <Text
        style={[
          styles.gpayWordmark,
          compact && styles.gpayWordmarkCompact,
          { color: theme.gpayText },
        ]}>
        Pay
      </Text>
    </View>
  );
}

interface PaymentModeSelectorProps {
  value: PaymentMethod;
  onChange: (next: PaymentMethod) => void;
}

export function PaymentModeSelector({ value, onChange }: PaymentModeSelectorProps) {
  const theme = useTheme();

  return (
    <View style={styles.selectorRow}>
      <Pressable
        onPress={() => onChange('cash')}
        style={({ pressed }) => [
          styles.selectorBtn,
          {
            backgroundColor: value === 'cash' ? theme.cashGreenBg : theme.inputBg,
            borderColor: value === 'cash' ? theme.cashGreen : theme.border,
          },
          pressed && styles.pressed,
        ]}
        accessibilityRole="button"
        accessibilityLabel="Pay through Cash">
        <View style={[styles.cashDotLarge, { backgroundColor: theme.cashGreen }]} />
        <Text
          style={[
            styles.selectorText,
            { color: value === 'cash' ? theme.cashGreen : theme.textSecondary },
          ]}>
          Cash
        </Text>
      </Pressable>

      <Pressable
        onPress={() => onChange('gpay')}
        style={({ pressed }) => [
          styles.selectorBtn,
          {
            backgroundColor: value === 'gpay' ? theme.gpayBg : theme.inputBg,
            borderColor: value === 'gpay' ? GPayBrandColors.blue : theme.border,
          },
          pressed && styles.pressed,
        ]}
        accessibilityRole="button"
        accessibilityLabel="Pay through GPay">
        <Image source={GOOGLE_G_ICON} style={styles.gIconSelector} contentFit="contain" />
        <Text
          style={[
            styles.gpaySelectorText,
            { color: value === 'gpay' ? theme.gpayText : theme.textSecondary },
          ]}>
          Pay
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: Radii.badge,
    borderWidth: 1,
  },
  badgeCompact: {
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    gap: 4,
  },
  cashDot: {
    width: 7,
    height: 7,
    borderRadius: 2,
  },
  cashDotLarge: {
    width: 9,
    height: 9,
    borderRadius: 2.5,
  },
  cashText: {
    fontFamily: FontFamily.bold,
    fontSize: 11,
    includeFontPadding: false,
  },
  gIcon: {
    width: 13,
    height: 13,
  },
  gIconCompact: {
    width: 11,
    height: 11,
  },
  gIconSelector: {
    width: 16,
    height: 16,
  },
  gpayWordmark: {
    fontFamily: FontFamily.semibold,
    fontSize: 12,
    letterSpacing: -0.2,
    includeFontPadding: false,
  },
  gpayWordmarkCompact: {
    fontSize: 11,
  },
  selectorRow: {
    flexDirection: 'row',
    gap: 8,
  },
  selectorBtn: {
    flex: 1,
    height: 44,
    borderRadius: Radii.button,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  selectorText: {
    fontFamily: FontFamily.bold,
    fontSize: 13,
    includeFontPadding: false,
  },
  gpaySelectorText: {
    fontFamily: FontFamily.semibold,
    fontSize: 15,
    letterSpacing: -0.3,
    includeFontPadding: false,
  },
  pressed: {
    opacity: 0.78,
  },
});
