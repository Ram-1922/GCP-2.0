import '@/global.css';

import { Platform } from 'react-native';

export const GPayBrandColors = {
  blue: '#4285F4',
  red: '#EA4335',
  yellow: '#FBBC04',
  green: '#34A853',
} as const;

export const Radii = {
  card: 20,
  modal: 24,
  inner: 14,
  button: 14,
  input: 14,
  chip: 12,
  badge: 8,
} as const;

export const FloatingDockColors = {
  light: {
    background: 'rgba(255, 255, 255, 0.96)',
    border: 'rgba(181, 217, 239, 0.92)',
    activePillBg: '#E3F2FB',
    activePillBorder: '#A9D8F2',
    activeText: '#1F4B6B',
    inactiveText: '#6A7E91',
    shadow: '#416B89',
  },
  dark: {
    background: 'rgba(15, 20, 46, 0.96)',
    border: 'rgba(140, 204, 235, 0.24)',
    activePillBg: 'rgba(140, 204, 235, 0.18)',
    activePillBorder: 'rgba(140, 204, 235, 0.42)',
    activeText: '#8CCCEB',
    inactiveText: '#8FA5BA',
    shadow: '#050A12',
  },
} as const;

export interface CategoryChipColors {
  bg: string;
  border: string;
  text: string;
}

const CATEGORY_CHIP_LIGHT: Record<string, CategoryChipColors> = {
  veggies: { bg: '#E4F2DF', border: '#C7E2BF', text: '#39765A' },
  vegetables: { bg: '#E4F2DF', border: '#C7E2BF', text: '#39765A' },
  fruits: { bg: '#FCE8E5', border: '#F3C7C1', text: '#B65353' },
  maligai: { bg: '#E3EFF9', border: '#C5E5F5', text: '#416B89' },
  groceries: { bg: '#E3EFF9', border: '#C5E5F5', text: '#416B89' },
  dairy: { bg: '#E8E9F8', border: '#CFD1EE', text: '#565894' },
  'big market': { bg: '#F8EEDB', border: '#EAD8B3', text: '#99712F' },
  bakery: { bg: '#F8EEDB', border: '#EAD8B3', text: '#99712F' },
  beverages: { bg: '#E0F2F1', border: '#BDE0DE', text: '#2E6F6B' },
  shopping: { bg: '#EEE9F7', border: '#D9D5F0', text: '#706A9C' },
  household: { bg: '#EEE9F7', border: '#D9D5F0', text: '#706A9C' },
};

const CATEGORY_CHIP_DARK: Record<string, CategoryChipColors> = {
  veggies: { bg: 'rgba(139, 198, 165, 0.18)', border: 'rgba(139, 198, 165, 0.34)', text: '#8BC6A5' },
  vegetables: { bg: 'rgba(139, 198, 165, 0.18)', border: 'rgba(139, 198, 165, 0.34)', text: '#8BC6A5' },
  fruits: { bg: 'rgba(227, 154, 154, 0.18)', border: 'rgba(227, 154, 154, 0.34)', text: '#E39A9A' },
  maligai: { bg: 'rgba(140, 204, 235, 0.18)', border: 'rgba(140, 204, 235, 0.34)', text: '#8CCCEB' },
  groceries: { bg: 'rgba(140, 204, 235, 0.18)', border: 'rgba(140, 204, 235, 0.34)', text: '#8CCCEB' },
  dairy: { bg: 'rgba(182, 185, 240, 0.18)', border: 'rgba(182, 185, 240, 0.34)', text: '#C5C8F5' },
  'big market': { bg: 'rgba(229, 196, 126, 0.18)', border: 'rgba(229, 196, 126, 0.34)', text: '#E5C47E' },
  bakery: { bg: 'rgba(229, 196, 126, 0.18)', border: 'rgba(229, 196, 126, 0.34)', text: '#E5C47E' },
  beverages: { bg: 'rgba(128, 203, 196, 0.18)', border: 'rgba(128, 203, 196, 0.34)', text: '#8BD6CF' },
  shopping: { bg: 'rgba(201, 195, 234, 0.18)', border: 'rgba(201, 195, 234, 0.34)', text: '#C9C3EA' },
  household: { bg: 'rgba(201, 195, 234, 0.18)', border: 'rgba(201, 195, 234, 0.34)', text: '#C9C3EA' },
};

export function getCategoryChipColors(category: string, isDark: boolean): CategoryChipColors {
  const key = category.trim().toLowerCase();
  const map = isDark ? CATEGORY_CHIP_DARK : CATEGORY_CHIP_LIGHT;
  return (
    map[key] ??
    (isDark
      ? { bg: '#243342', border: '#344454', text: '#8CCCEB' }
      : { bg: '#EAF4F9', border: '#C5E5F5', text: '#416B89' })
  );
}

export interface ThemePalette {
  text: string;
  bodyText: string;
  textSecondary: string;
  placeholder: string;
  disabled: string;
  background: string;
  drawerBg: string;
  elevatedSurface: string;
  sectionContainerBg: string;
  frostedFrameBg: string;
  dashboardGradient: readonly [string, string];
  headerGradient: readonly [string, string];
  checklistHeroGradient: readonly [string, string];
  historyHeaderGradient: readonly [string, string];
  buttonGradient: readonly [string, string];
  selectedCardGradient: readonly [string, string];
  ambientOrbPrimary: string;
  ambientOrbSecondary: string;
  backgroundElement: string;
  backgroundSelected: string;
  card: string;
  cardSolid: string;
  glassHighlight: string;
  border: string;
  inputBg: string;
  modalInputBg: string;
  inputBorder: string;
  modalBackdrop: string;
  primary: string;
  primaryTop: string;
  primaryBottom: string;
  primaryText: string;
  primaryBg: string;
  deepSlate: string;
  lightBlue: string;
  powderBlue: string;
  secondary: string;
  secondaryBg: string;
  secondaryBorder: string;
  secondaryText: string;
  lavender: string;
  lavenderText: string;
  tabBarBg: string;
  tabBarBorder: string;
  tabBarActiveBg: string;
  tabBarActiveBorder: string;
  tabBarText: string;
  tabBarActiveText: string;
  tabBarIconInactive: string;
  tabBarIdleBg: string;
  tabBarIdleBorder: string;
  heroBg: string;
  heroBorder: string;
  heroText: string;
  heroTextSecondary: string;
  heroPillBg: string;
  heroSurface: string;
  heroSurfaceBorder: string;
  heroDescBg: string;
  heroOnSurface: string;
  heroOnSurfaceMuted: string;
  heroGlassPillBg: string;
  heroGlassPillBorder: string;
  heroHighlightBg: string;
  heroHighlightText: string;
  accent: string;
  accentBg: string;
  weight: string;
  weightBg: string;
  cashGreen: string;
  cashGreenBg: string;
  cashGreenBorder: string;
  gpayBg: string;
  gpayBorder: string;
  gpayText: string;
  success: string;
  successSoft: string;
  successBg: string;
  pending: string;
  pendingBg: string;
  danger: string;
  dangerSoft: string;
  dangerText: string;
  dangerBg: string;
  dangerBtnBg: string;
  warning: string;
  warningSoft: string;
  warningBg: string;
}

export const Colors: { light: ThemePalette; dark: ThemePalette } = {
  // Light theme: Sky Blue × Mist × Sage
  light: {
    text: '#202D3A',
    bodyText: '#748596',
    textSecondary: '#748596',
    placeholder: '#9AA9B5',
    disabled: '#D6E2EB',
    background: '#EFF5F9',
    drawerBg: '#EFF5F9',
    elevatedSurface: '#F6FAFD',
    sectionContainerBg: 'rgba(255, 255, 255, 0.76)',
    frostedFrameBg: '#D8ECF8',
    dashboardGradient: ['#78B7D8', '#EFF5F9'],
    headerGradient: ['#7AB9DA', '#E9F3F9'],
    checklistHeroGradient: ['#74B6D9', '#ECF4F9'],
    historyHeaderGradient: ['#82BEDE', '#EEF5F9'],
    buttonGradient: ['#8CCCEB', '#5CAAD4'],
    selectedCardGradient: ['#E6F3FA', '#F5FAFD'],
    ambientOrbPrimary: 'rgba(116, 182, 217, 0.34)',
    ambientOrbSecondary: 'rgba(168, 213, 186, 0.24)',
    backgroundElement: '#EAF4F9',
    backgroundSelected: '#E6F3FA',
    card: '#FFFFFF',
    cardSolid: '#FFFFFF',
    glassHighlight: 'rgba(255, 255, 255, 0.96)',
    border: '#E3EBF0',
    inputBg: '#FFFFFF',
    modalInputBg: '#F6FAFD',
    inputBorder: '#E3EBF0',
    modalBackdrop: 'rgba(32, 45, 58, 0.36)',
    primary: '#8CCCEB',
    primaryTop: '#8CCCEB',
    primaryBottom: '#65B2D8',
    primaryText: '#202D3A',
    primaryBg: '#EAF4F9',
    deepSlate: '#416B89',
    lightBlue: '#EAF4F9',
    powderBlue: '#C5E5F5',
    secondary: '#416B89',
    secondaryBg: '#EAF4F9',
    secondaryBorder: '#C5E5F5',
    secondaryText: '#416B89',
    lavender: '#D9D5F0',
    lavenderText: '#706A9C',
    tabBarBg: '#26313B',
    tabBarBorder: 'rgba(255, 255, 255, 0.10)',
    tabBarActiveBg: '#8CCCEB',
    tabBarActiveBorder: '#8CCCEB',
    tabBarText: 'rgba(255, 255, 255, 0.74)',
    tabBarActiveText: '#202D3A',
    tabBarIconInactive: '#FFFFFF',
    tabBarIdleBg: 'rgba(255, 255, 255, 0.10)',
    tabBarIdleBorder: 'transparent',
    heroBg: '#FFFFFF',
    heroBorder: '#E3EBF0',
    heroText: '#202D3A',
    heroTextSecondary: '#748596',
    heroPillBg: '#EAF4F9',
    heroSurface: '#D5EDFA',
    heroSurfaceBorder: '#C5E5F5',
    heroDescBg: '#FFFFFF',
    heroOnSurface: '#102438',
    heroOnSurfaceMuted: '#1E3E5A',
    heroGlassPillBg: 'rgba(255, 255, 255, 0.90)',
    heroGlassPillBorder: '#E3EBF0',
    heroHighlightBg: '#8CCCEB',
    heroHighlightText: '#202D3A',
    accent: '#416B89',
    accentBg: '#EAF4F9',
    weight: '#706A9C',
    weightBg: '#EEE9F7',
    cashGreen: '#39765A',
    cashGreenBg: '#E7F4EB',
    cashGreenBorder: '#A8D5BA',
    gpayBg: '#EAF4F9',
    gpayBorder: '#C5E5F5',
    gpayText: '#416B89',
    success: '#39765A',
    successSoft: '#A8D5BA',
    successBg: '#E7F4EB',
    pending: '#748596',
    pendingBg: '#F1F6F9',
    danger: '#B65353',
    dangerSoft: '#E9A5A5',
    dangerText: '#B65353',
    dangerBg: '#FCEFEF',
    dangerBtnBg: '#C65B5B',
    warning: '#99712F',
    warningSoft: '#F5D99B',
    warningBg: '#FDF6E4',
  },
  // Dark theme: Deep Slate Complementary to Sky Blue × Mist × Sage
  dark: {
    text: '#F0F5F8',
    bodyText: '#B2C0D4',
    textSecondary: '#B2C0D4',
    placeholder: '#7A88A4',
    disabled: '#2B3554',
    background: '#090C1C',
    drawerBg: '#0B0F22',
    elevatedSurface: '#182040',
    sectionContainerBg: 'rgba(18, 22, 48, 0.80)',
    frostedFrameBg: '#161D42',
    dashboardGradient: ['#070A18', '#22215F'],
    headerGradient: ['#080B1A', '#282067'],
    checklistHeroGradient: ['#070A18', '#241F62'],
    historyHeaderGradient: ['#080B1A', '#291E63'],
    buttonGradient: ['#8CCCEB', '#5CAAD4'],
    selectedCardGradient: ['#262B66', '#151936'],
    ambientOrbPrimary: 'rgba(66, 54, 152, 0.36)',
    ambientOrbSecondary: 'rgba(42, 92, 180, 0.24)',
    backgroundElement: '#243342',
    backgroundSelected: '#29465A',
    card: '#1B2733',
    cardSolid: '#1B2733',
    glassHighlight: 'rgba(255, 255, 255, 0.06)',
    border: '#344454',
    inputBg: '#243342',
    modalInputBg: '#243342',
    inputBorder: '#344454',
    modalBackdrop: 'rgba(5, 10, 15, 0.64)',
    primary: '#8CCCEB',
    primaryTop: '#8CCCEB',
    primaryBottom: '#6CAED0',
    primaryText: '#101820',
    primaryBg: '#29465A',
    deepSlate: '#C5E5F5',
    lightBlue: '#243342',
    powderBlue: '#29465A',
    secondary: '#6CAED0',
    secondaryBg: '#243342',
    secondaryBorder: '#344454',
    secondaryText: '#F0F5F8',
    lavender: 'rgba(217, 213, 240, 0.16)',
    lavenderText: '#C9C3EA',
    tabBarBg: '#26313B',
    tabBarBorder: '#344454',
    tabBarActiveBg: '#8CCCEB',
    tabBarActiveBorder: '#8CCCEB',
    tabBarText: 'rgba(255, 255, 255, 0.74)',
    tabBarActiveText: '#202D3A',
    tabBarIconInactive: '#FFFFFF',
    tabBarIdleBg: 'rgba(255, 255, 255, 0.10)',
    tabBarIdleBorder: 'transparent',
    heroBg: '#1B2733',
    heroBorder: '#344454',
    heroText: '#F0F5F8',
    heroTextSecondary: '#A7B6C3',
    heroPillBg: '#243342',
    heroSurface: '#1B2D3E',
    heroSurfaceBorder: '#344454',
    heroDescBg: '#243342',
    heroOnSurface: '#F3F7FB',
    heroOnSurfaceMuted: '#C9DFF2',
    heroGlassPillBg: '#243342',
    heroGlassPillBorder: '#344454',
    heroHighlightBg: '#8CCCEB',
    heroHighlightText: '#101820',
    accent: '#8CCCEB',
    accentBg: '#29465A',
    weight: '#C9C3EA',
    weightBg: 'rgba(201, 195, 234, 0.16)',
    cashGreen: '#8BC6A5',
    cashGreenBg: 'rgba(139, 198, 165, 0.16)',
    cashGreenBorder: 'rgba(139, 198, 165, 0.34)',
    gpayBg: '#243342',
    gpayBorder: '#344454',
    gpayText: '#F0F5F8',
    success: '#8BC6A5',
    successSoft: '#8BC6A5',
    successBg: 'rgba(139, 198, 165, 0.16)',
    pending: '#A7B6C3',
    pendingBg: '#243342',
    danger: '#E39A9A',
    dangerSoft: '#E39A9A',
    dangerText: '#E39A9A',
    dangerBg: 'rgba(227, 154, 154, 0.16)',
    dangerBtnBg: '#C86464',
    warning: '#E5C47E',
    warningSoft: '#E5C47E',
    warningBg: 'rgba(229, 196, 126, 0.16)',
  },
};

export type ThemeColor = keyof ThemePalette;

export const FontFamily = {
  regular: 'PlusJakartaSans_400Regular',
  medium: 'PlusJakartaSans_500Medium',
  semibold: 'PlusJakartaSans_600SemiBold',
  bold: 'PlusJakartaSans_700Bold',
  extrabold: 'PlusJakartaSans_800ExtraBold',
} as const;

export const Fonts = Platform.select({
  ios: {
    sans: 'PlusJakartaSans_400Regular',
    serif: 'ui-serif',
    rounded: 'PlusJakartaSans_600SemiBold',
    mono: 'ui-monospace',
  },
  default: {
    sans: 'PlusJakartaSans_400Regular',
    serif: 'serif',
    rounded: 'PlusJakartaSans_600SemiBold',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

export const IosShadow = Platform.select({
  ios: {
    shadowColor: '#416B89',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.07,
    shadowRadius: 12,
  },
  android: {
    elevation: 2,
  },
  default: {
    shadowColor: '#416B89',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.07,
    shadowRadius: 12,
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const BottomTabInset = Platform.select({ ios: 86, android: 90, web: 0 }) ?? 90;
export const MaxContentWidth = 800;
