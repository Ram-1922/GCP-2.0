import { Image, type ImageSource } from 'expo-image';
import { StyleSheet, View, type ViewStyle } from 'react-native';

import { useAppTheme } from '@/context/ThemeContext';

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
  | 'sun'
  | 'moon'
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
}

const ICON_SPECS: Record<Icon3DName, IconAssetSpec> = {
  store: { source: require('@/assets/images/icons/store.png'), defaultTone: 'terracotta' },
  bell: { source: require('@/assets/images/icons/bell.png'), defaultTone: 'amber' },
  menu: { source: require('@/assets/images/icons/menu.png'), defaultTone: 'stone', monochrome: true },
  checklist: { source: require('@/assets/images/icons/checklist.png'), defaultTone: 'terracotta' },
  addChecklist: {
    source: require('@/assets/images/icons/addChecklist.png'),
    defaultTone: 'terracotta',
  },
  basket: { source: require('@/assets/images/icons/basket.png'), defaultTone: 'amber' },
  cart: { source: require('@/assets/images/icons/cart.png'), defaultTone: 'terracotta' },
  plus: {
    source: require('@/assets/images/icons/plus.png'),
    defaultTone: 'terracotta',
    monochrome: true,
  },
  edit: { source: require('@/assets/images/icons/edit.png'), defaultTone: 'slate' },
  trash: { source: require('@/assets/images/icons/trash.png'), defaultTone: 'crimson' },
  check: { source: require('@/assets/images/icons/check.png'), defaultTone: 'sage' },
  clock: { source: require('@/assets/images/icons/clock.png'), defaultTone: 'amber' },
  search: { source: require('@/assets/images/icons/search.png'), defaultTone: 'stone' },
  sort: { source: require('@/assets/images/icons/sort.png'), defaultTone: 'slate' },
  filter: { source: require('@/assets/images/icons/filter.png'), defaultTone: 'slate' },
  calendar: { source: require('@/assets/images/icons/calendar.png'), defaultTone: 'terracotta' },
  history: { source: require('@/assets/images/icons/history.png'), defaultTone: 'slate' },
  receipt: { source: require('@/assets/images/icons/receipt.png'), defaultTone: 'slate' },
  user: { source: require('@/assets/images/icons/user.png'), defaultTone: 'terracotta' },
  email: { source: require('@/assets/images/icons/email.png'), defaultTone: 'slate' },
  connections: {
    source: require('@/assets/images/icons/connections.png'),
    defaultTone: 'terracotta',
  },
  settings: { source: require('@/assets/images/icons/settings.png'), defaultTone: 'stone' },
  sun: { source: require('@/assets/images/icons/sun.png'), defaultTone: 'amber' },
  moon: { source: require('@/assets/images/icons/moon.png'), defaultTone: 'plum' },
  signout: { source: require('@/assets/images/icons/signout.png'), defaultTone: 'crimson' },
  lock: { source: require('@/assets/images/icons/lock.png'), defaultTone: 'amber' },
  wallet: { source: require('@/assets/images/icons/wallet.png'), defaultTone: 'sage' },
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
    bg: 'rgba(37, 99, 235, 0.11)',
    border: 'rgba(37, 99, 235, 0.24)',
    tint: '#2563EB',
  },
  slate: {
    bg: 'rgba(8, 145, 178, 0.11)',
    border: 'rgba(8, 145, 178, 0.24)',
    tint: '#0891B2',
  },
  plum: {
    bg: 'rgba(8, 145, 178, 0.13)',
    border: 'rgba(8, 145, 178, 0.26)',
    tint: '#0E7490',
  },
  sage: {
    bg: 'rgba(30, 122, 68, 0.12)',
    border: 'rgba(30, 122, 68, 0.25)',
    tint: '#1E7A44',
  },
  amber: {
    bg: 'rgba(217, 119, 6, 0.12)',
    border: 'rgba(217, 119, 6, 0.24)',
    tint: '#B45309',
  },
  crimson: {
    bg: 'rgba(220, 38, 38, 0.11)',
    border: 'rgba(220, 38, 38, 0.22)',
    tint: '#DC2626',
  },
  stone: {
    bg: 'rgba(100, 116, 139, 0.11)',
    border: 'rgba(100, 116, 139, 0.22)',
    tint: '#475569',
  },
  espresso: {
    bg: 'rgba(255, 255, 255, 0.22)',
    border: 'rgba(255, 255, 255, 0.34)',
    tint: '#FFFFFF',
  },
};

const TONE_PALETTE_DARK: Record<
  Icon3DTone,
  { bg: string; border: string; tint: string }
> = {
  terracotta: {
    bg: 'rgba(59, 130, 246, 0.20)',
    border: 'rgba(96, 165, 250, 0.34)',
    tint: '#60A5FA',
  },
  slate: {
    bg: 'rgba(34, 211, 238, 0.17)',
    border: 'rgba(34, 211, 238, 0.32)',
    tint: '#22D3EE',
  },
  plum: {
    bg: 'rgba(34, 211, 238, 0.20)',
    border: 'rgba(103, 232, 249, 0.34)',
    tint: '#67E8F9',
  },
  sage: {
    bg: 'rgba(74, 222, 128, 0.18)',
    border: 'rgba(74, 222, 128, 0.32)',
    tint: '#4ADE80',
  },
  amber: {
    bg: 'rgba(251, 191, 36, 0.18)',
    border: 'rgba(251, 191, 36, 0.30)',
    tint: '#FBBF24',
  },
  crimson: {
    bg: 'rgba(248, 113, 113, 0.18)',
    border: 'rgba(248, 113, 113, 0.30)',
    tint: '#F87171',
  },
  stone: {
    bg: 'rgba(148, 163, 184, 0.18)',
    border: 'rgba(148, 163, 184, 0.28)',
    tint: '#E2E8F0',
  },
  espresso: {
    bg: 'rgba(255, 255, 255, 0.22)',
    border: 'rgba(255, 255, 255, 0.34)',
    tint: '#FFFFFF',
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
  const { colorScheme } = useAppTheme();
  const spec = ICON_SPECS[name];
  const resolvedTone = tone ?? spec.defaultTone;
  const palette =
    colorScheme === 'dark' ? TONE_PALETTE_DARK[resolvedTone] : TONE_PALETTE_LIGHT[resolvedTone];
  const metrics = SIZE_METRICS[size];

  const isColoredOnPrimaryButton = resolvedTone === 'espresso' && !spec.monochrome;
  const boxBg = isColoredOnPrimaryButton ? 'rgba(255, 255, 255, 0.94)' : palette.bg;
  const boxBorder = isColoredOnPrimaryButton ? 'rgba(255, 255, 255, 0.98)' : palette.border;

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
        tintColor={spec.monochrome ? palette.tint : undefined}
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
