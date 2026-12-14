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
  },
  trash: {
    source: require('@/assets/images/icons/trash.png'),
    defaultTone: 'crimson',
  },
  check: { source: require('@/assets/images/icons/check.png'), defaultTone: 'sage' },
  clock: { source: require('@/assets/images/icons/clock.png'), defaultTone: 'amber' },
  search: { source: require('@/assets/images/icons/search.png'), defaultTone: 'stone' },
  sort: {
    source: require('@/assets/images/icons/sort.png'),
    defaultTone: 'slate',
  },
  filter: {
    source: require('@/assets/images/icons/filter.png'),
    defaultTone: 'slate',
  },
  calendar: { source: require('@/assets/images/icons/calendar.png'), defaultTone: 'terracotta' },
  history: {
    source: require('@/assets/images/icons/history.png'),
    defaultTone: 'slate',
  },
  receipt: { source: require('@/assets/images/icons/receipt.png'), defaultTone: 'plum' },
  user: {
    source: require('@/assets/images/icons/user.png'),
    defaultTone: 'terracotta',
  },
  email: { source: require('@/assets/images/icons/email.png'), defaultTone: 'slate' },
  connections: {
    source: require('@/assets/images/icons/connections.png'),
    defaultTone: 'terracotta',
  },
  settings: { source: require('@/assets/images/icons/settings.png'), defaultTone: 'slate' },
  signout: {
    source: require('@/assets/images/icons/signout.png'),
    defaultTone: 'crimson',
  },
  lock: {
    source: require('@/assets/images/icons/lock.png'),
    defaultTone: 'amber',
  },
  wallet: {
    source: require('@/assets/images/icons/wallet.png'),
    defaultTone: 'sage',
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
    bg: '#EAF4F9',
    border: '#C5E5F5',
    tint: '#416B89',
  },
  slate: {
    bg: '#C5E5F5',
    border: '#B2DCF0',
    tint: '#416B89',
  },
  plum: {
    bg: '#EEE9F7',
    border: '#D9D5F0',
    tint: '#706A9C',
  },
  sage: {
    bg: '#E7F4EB',
    border: '#A8D5BA',
    tint: '#39765A',
  },
  amber: {
    bg: '#FDF6E4',
    border: '#F5D99B',
    tint: '#99712F',
  },
  crimson: {
    bg: '#FCEFEF',
    border: '#E9A5A5',
    tint: '#B65353',
  },
  stone: {
    bg: '#F1F6F9',
    border: '#E3EBF0',
    tint: '#748596',
  },
  espresso: {
    bg: 'rgba(255, 255, 255, 0.56)',
    border: 'rgba(65, 107, 137, 0.20)',
    tint: '#202D3A',
  },
};

const TONE_PALETTE_DARK: Record<
  Icon3DTone,
  { bg: string; border: string; tint: string }
> = {
  terracotta: {
    bg: '#29465A',
    border: '#3A5F78',
    tint: '#8CCCEB',
  },
  slate: {
    bg: '#243342',
    border: '#344454',
    tint: '#8CCCEB',
  },
  plum: {
    bg: 'rgba(217, 213, 240, 0.16)',
    border: 'rgba(217, 213, 240, 0.34)',
    tint: '#C9C3EA',
  },
  sage: {
    bg: 'rgba(139, 198, 165, 0.16)',
    border: 'rgba(139, 198, 165, 0.34)',
    tint: '#8BC6A5',
  },
  amber: {
    bg: 'rgba(229, 196, 126, 0.16)',
    border: 'rgba(229, 196, 126, 0.32)',
    tint: '#E5C47E',
  },
  crimson: {
    bg: 'rgba(227, 154, 154, 0.16)',
    border: 'rgba(227, 154, 154, 0.32)',
    tint: '#E39A9A',
  },
  stone: {
    bg: '#243342',
    border: '#344454',
    tint: '#A7B6C3',
  },
  espresso: {
    bg: 'rgba(16, 24, 32, 0.16)',
    border: 'rgba(16, 24, 32, 0.24)',
    tint: '#101820',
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
 * Centered shaded PNG icon inside a soft-tinted Sky Blue / Mist / Sage rounded container.
 */
export function Icon3D({ name, size = 'md', tone, style }: Icon3DProps) {
  const { isDark } = useThemeMode();
  const spec = ICON_SPECS[name];
  const resolvedTone = tone ?? spec.defaultTone;
  const palette = (isDark ? TONE_PALETTE_DARK : TONE_PALETTE_LIGHT)[resolvedTone];
  const metrics = SIZE_METRICS[size];
  const shouldTint = Boolean(spec.monochrome || (isDark && spec.darkMonochrome));

  const isColoredOnPrimaryButton = resolvedTone === 'espresso' && !shouldTint;
  const isColoredOnDark = isDark && !shouldTint && resolvedTone !== 'espresso';

  const boxBg = isColoredOnPrimaryButton
    ? 'rgba(255, 255, 255, 0.94)'
    : isColoredOnDark
      ? 'rgba(215, 236, 248, 0.92)'
      : palette.bg;
  const boxBorder = isColoredOnPrimaryButton
    ? 'rgba(255, 255, 255, 0.98)'
    : isColoredOnDark
      ? 'rgba(140, 204, 235, 0.48)'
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
