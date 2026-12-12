import { Image, type ImageSource } from 'expo-image';
import { StyleSheet, View, type ViewStyle } from 'react-native';

import { useThemeMode } from '@/hooks/use-theme';

export type Icon3DName =
  | 'store'
  | 'bell'
  | 'menu'
  | 'checklist'
  | 'addChecklist'
  | 'basket'
  | 'cart'
  | 'plus'
  | 'edit'
  | 'trash'
  | 'check'
  | 'clock'
  | 'search'
  | 'sort'
  | 'filter'
  | 'calendar'
  | 'history'
  | 'receipt'
  | 'user'
  | 'email'
  | 'connections'
  | 'settings'
  | 'signout'
  | 'lock'
  | 'wallet'
  | 'close'
  | 'chevronRight'
  | 'chevronLeft'
  | 'chevronDown'
  | 'chevronUp'
  | 'moreVert'
  | 'eye'
  | 'eyeOff';

export type Icon3DTone =
  | 'terracotta'
  | 'slate'
  | 'plum'
  | 'sage'
  | 'amber'
  | 'crimson'
  | 'stone'
  | 'espresso';

interface IconAssetSpec {
  source: ImageSource;
  defaultTone: Icon3DTone;
  monochrome?: boolean;
  darkMonochrome?: boolean;
}

const ICON_SPECS: Record<Icon3DName, IconAssetSpec> = {
  store: { source: require('@/assets/images/icons/store.png'), defaultTone: 'terracotta' },
  bell: {
    source: require('@/assets/images/icons/bell.png'),
    defaultTone: 'amber',
    darkMonochrome: true,
  },
  menu: { source: require('@/assets/images/icons/menu.png'), defaultTone: 'stone', monochrome: true },
  checklist: { source: require('@/assets/images/icons/checklist.png'), defaultTone: 'terracotta' },
  addChecklist: {
    source: require('@/assets/images/icons/addChecklist.png'),
    defaultTone: 'terracotta',
  },
  basket: {
    source: require('@/assets/images/icons/basket.png'),
    defaultTone: 'terracotta',
    darkMonochrome: true,
  },
  cart: { source: require('@/assets/images/icons/cart.png'), defaultTone: 'terracotta' },
  plus: {
    source: require('@/assets/images/icons/plus.png'),
    defaultTone: 'terracotta',
    monochrome: true,
  },
  edit: {
    source: require('@/assets/images/icons/edit.png'),
    defaultTone: 'slate',
    darkMonochrome: true,
  },
  trash: {
    source: require('@/assets/images/icons/trash.png'),
    defaultTone: 'crimson',
    darkMonochrome: true,
  },
  check: { source: require('@/assets/images/icons/check.png'), defaultTone: 'sage' },
  clock: { source: require('@/assets/images/icons/clock.png'), defaultTone: 'amber' },
  search: { source: require('@/assets/images/icons/search.png'), defaultTone: 'stone' },
  sort: {
    source: require('@/assets/images/icons/sort.png'),
    defaultTone: 'slate',
    monochrome: true,
  },
  filter: {
    source: require('@/assets/images/icons/filter.png'),
    defaultTone: 'slate',
    monochrome: true,
  },
  calendar: { source: require('@/assets/images/icons/calendar.png'), defaultTone: 'terracotta' },
  history: {
    source: require('@/assets/images/icons/history.png'),
    defaultTone: 'slate',
    monochrome: true,
  },
  receipt: { source: require('@/assets/images/icons/receipt.png'), defaultTone: 'slate' },
  user: {
    source: require('@/assets/images/icons/user.png'),
    defaultTone: 'terracotta',
    monochrome: true,
  },
  email: { source: require('@/assets/images/icons/email.png'), defaultTone: 'slate' },
  connections: {
    source: require('@/assets/images/icons/connections.png'),
    defaultTone: 'terracotta',
    monochrome: true,
  },
  settings: { source: require('@/assets/images/icons/settings.png'), defaultTone: 'stone' },
  signout: {
    source: require('@/assets/images/icons/signout.png'),
    defaultTone: 'crimson',
    darkMonochrome: true,
  },
  lock: {
    source: require('@/assets/images/icons/lock.png'),
    defaultTone: 'amber',
    darkMonochrome: true,
  },
  wallet: {
    source: require('@/assets/images/icons/wallet.png'),
    defaultTone: 'sage',
    darkMonochrome: true,
  },
  close: {
    source: require('@/assets/images/icons/close.png'),
    defaultTone: 'stone',
    monochrome: true,
  },
  chevronRight: {
    source: require('@/assets/images/icons/chevronRight.png'),
    defaultTone: 'stone',
    monochrome: true,
  },
  chevronLeft: {
    source: require('@/assets/images/icons/chevronLeft.png'),
    defaultTone: 'stone',
    monochrome: true,
  },
  chevronDown: {
    source: require('@/assets/images/icons/chevronDown.png'),
    defaultTone: 'stone',
    monochrome: true,
  },
  chevronUp: {
    source: require('@/assets/images/icons/chevronUp.png'),
    defaultTone: 'stone',
    monochrome: true,
  },
  moreVert: {
    source: require('@/assets/images/icons/moreVert.png'),
    defaultTone: 'stone',
    monochrome: true,
  },
  eye: { source: require('@/assets/images/icons/eye.png'), defaultTone: 'slate' },
  eyeOff: { source: require('@/assets/images/icons/eyeOff.png'), defaultTone: 'stone' },
};

const TONE_PALETTE_LIGHT: Record<
  Icon3DTone,
  { bg: string; border: string; tint: string }
> = {
  terracotta: {
    bg: 'rgba(9, 9, 11, 0.08)',
    border: 'rgba(9, 9, 11, 0.18)',
    tint: '#09090B',
  },
  slate: {
    bg: 'rgba(24, 24, 27, 0.07)',
    border: 'rgba(24, 24, 27, 0.17)',
    tint: '#27272A',
  },
  plum: {
    bg: 'rgba(63, 63, 70, 0.08)',
    border: 'rgba(63, 63, 70, 0.18)',
    tint: '#3F3F46',
  },
  sage: {
    bg: 'rgba(22, 122, 64, 0.11)',
    border: 'rgba(22, 122, 64, 0.24)',
    tint: '#167A40',
  },
  amber: {
    bg: 'rgba(180, 83, 9, 0.11)',
    border: 'rgba(180, 83, 9, 0.24)',
    tint: '#B45309',
  },
  crimson: {
    bg: 'rgba(220, 38, 38, 0.10)',
    border: 'rgba(220, 38, 38, 0.22)',
    tint: '#DC2626',
  },
  stone: {
    bg: 'rgba(82, 82, 91, 0.09)',
    border: 'rgba(82, 82, 91, 0.18)',
    tint: '#52525B',
  },
  espresso: {
    bg: 'rgba(255, 255, 255, 0.18)',
    border: 'rgba(255, 255, 255, 0.30)',
    tint: '#FFFFFF',
  },
};

const TONE_PALETTE_DARK: Record<
  Icon3DTone,
  { bg: string; border: string; tint: string }
> = {
  terracotta: {
    bg: 'rgba(255, 255, 255, 0.11)',
    border: 'rgba(255, 255, 255, 0.20)',
    tint: '#FAFAFA',
  },
  slate: {
    bg: 'rgba(255, 255, 255, 0.09)',
    border: 'rgba(255, 255, 255, 0.18)',
    tint: '#E4E4E7',
  },
  plum: {
    bg: 'rgba(255, 255, 255, 0.08)',
    border: 'rgba(255, 255, 255, 0.16)',
    tint: '#D4D4D8',
  },
  sage: {
    bg: 'rgba(34, 197, 94, 0.14)',
    border: 'rgba(34, 197, 94, 0.28)',
    tint: '#4ADE80',
  },
  amber: {
    bg: 'rgba(245, 158, 11, 0.14)',
    border: 'rgba(245, 158, 11, 0.28)',
    tint: '#FBBF24',
  },
  crimson: {
    bg: 'rgba(239, 68, 68, 0.14)',
    border: 'rgba(239, 68, 68, 0.28)',
    tint: '#F87171',
  },
  stone: {
    bg: 'rgba(255, 255, 255, 0.08)',
    border: 'rgba(255, 255, 255, 0.16)',
    tint: '#A1A1AA',
  },
  espresso: {
    bg: 'rgba(9, 9, 11, 0.10)',
    border: 'rgba(9, 9, 11, 0.22)',
    tint: '#09090B',
  },
};

export type Icon3DSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

const SIZE_METRICS: Record<Icon3DSize, { box: number; radius: number; glyph: number }> = {
  xs: { box: 24, radius: 6, glyph: 15 },
  sm: { box: 32, radius: 8, glyph: 20 },
  md: { box: 36, radius: 9, glyph: 22 },
  lg: { box: 44, radius: 11, glyph: 27 },
  xl: { box: 56, radius: 13, glyph: 35 },
};

interface Icon3DProps {
  name: Icon3DName;
  size?: Icon3DSize;
  tone?: Icon3DTone;
  style?: ViewStyle;
}

/**
 * Centered real-like shaded PNG icon inside a soft-glass rounded container.
 * Uses expo-image instead of font-based SymbolView so every icon sits dead-center.
 */
export function Icon3D({ name, size = 'md', tone, style }: Icon3DProps) {
  const { isDark } = useThemeMode();
  const spec = ICON_SPECS[name];
  const resolvedTone = tone ?? spec.defaultTone;
  const palette = (isDark ? TONE_PALETTE_DARK : TONE_PALETTE_LIGHT)[resolvedTone];
  const metrics = SIZE_METRICS[size];
  const shouldTint = Boolean(spec.monochrome || (isDark && spec.darkMonochrome));

  const isColoredOnPrimaryButton = resolvedTone === 'espresso' && !shouldTint;
  const isMonoShadedOnDark =
    isDark &&
    !shouldTint &&
    resolvedTone !== 'espresso' &&
    resolvedTone !== 'sage' &&
    resolvedTone !== 'amber' &&
    resolvedTone !== 'crimson';

  const boxBg = isColoredOnPrimaryButton
    ? isDark
      ? 'rgba(9, 9, 11, 0.08)'
      : 'rgba(255, 255, 255, 0.94)'
    : isMonoShadedOnDark
      ? 'rgba(161, 161, 170, 0.26)'
      : palette.bg;
  const boxBorder = isColoredOnPrimaryButton
    ? isDark
      ? 'rgba(9, 9, 11, 0.16)'
      : 'rgba(255, 255, 255, 0.98)'
    : isMonoShadedOnDark
      ? 'rgba(255, 255, 255, 0.16)'
      : palette.border;

  return (
    <View
      style={[
        styles.container,
        {
          width: metrics.box,
          height: metrics.box,
          borderRadius: metrics.radius,
          backgroundColor: boxBg,
          borderColor: boxBorder,
        },
        style,
      ]}>
      <Image
        source={spec.source}
        contentFit="contain"
        tintColor={shouldTint ? palette.tint : undefined}
        style={{
          width: metrics.glyph,
          height: metrics.glyph,
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
});
