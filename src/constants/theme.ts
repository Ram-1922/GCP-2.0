import '@/global.css';

import { Platform } from 'react-native';

export const GPayBrandColors = {
  blue: '#4285F4',
  red: '#EA4335',
  yellow: '#FBBC04',
  green: '#34A853',
} as const;

export const Radii = {
  card: 12,
  modal: 14,
  inner: 9,
  button: 9,
  input: 9,
  chip: 8,
  badge: 6,
} as const;

export interface ThemePalette {
  text: string;
  background: string;
  ambientTop: string;
  ambientBottom: string;
  ambientAccent: string;
  backgroundElement: string;
  backgroundSelected: string;
  textSecondary: string;
  card: string;
  cardSolid: string;
  glassHighlight: string;
  border: string;
  inputBg: string;
  primary: string;
  primaryTop: string;
  primaryBottom: string;
  primaryText: string;
  primaryBg: string;
  secondary: string;
  secondaryBg: string;
  secondaryBorder: string;
  secondaryText: string;
  tabBarBg: string;
  tabBarBorder: string;
  tabBarActiveBg: string;
  tabBarActiveBorder: string;
  tabBarText: string;
  tabBarActiveText: string;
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
  successBg: string;
  danger: string;
  dangerBg: string;
  warning: string;
  warningBg: string;
}

export const Colors: { light: ThemePalette; dark: ThemePalette } = {
  // Light theme: crisp White & Black monochrome
  light: {
    text: '#09090B',
    background: '#F5F5F7',
    ambientTop: 'rgba(9, 9, 11, 0.04)',
    ambientBottom: 'rgba(9, 9, 11, 0.03)',
    ambientAccent: 'rgba(82, 82, 91, 0.03)',
    backgroundElement: '#E9E9EE',
    backgroundSelected: '#DCDCE3',
    textSecondary: '#52525B',
    card: 'rgba(255, 255, 255, 0.94)',
    cardSolid: '#FFFFFF',
    glassHighlight: 'rgba(255, 255, 255, 0.96)',
    border: 'rgba(9, 9, 11, 0.11)',
    inputBg: 'rgba(244, 244, 246, 0.96)',
    // Black primary action & accents on white surfaces
    primary: '#09090B',
    primaryTop: '#27272A',
    primaryBottom: '#000000',
    primaryText: '#FFFFFF',
    primaryBg: 'rgba(9, 9, 11, 0.08)',
    // Charcoal monochrome secondary
    secondary: '#27272A',
    secondaryBg: 'rgba(24, 24, 27, 0.07)',
    secondaryBorder: 'rgba(24, 24, 27, 0.20)',
    secondaryText: '#FFFFFF',
    // Black bottom dock with crisp white active state
    tabBarBg: '#0B0B0E',
    tabBarBorder: 'rgba(255, 255, 255, 0.14)',
    tabBarActiveBg: '#FFFFFF',
    tabBarActiveBorder: '#FFFFFF',
    tabBarText: 'rgba(255, 255, 255, 0.78)',
    tabBarActiveText: '#09090B',
    tabBarIdleBg: 'rgba(255, 255, 255, 0.10)',
    tabBarIdleBorder: 'rgba(255, 255, 255, 0.18)',
    // Header & Hero surfaces (Dark Gray banner on light app)
    heroBg: 'rgba(255, 255, 255, 0.94)',
    heroBorder: 'rgba(9, 9, 11, 0.14)',
    heroText: '#09090B',
    heroTextSecondary: '#52525B',
    heroPillBg: 'rgba(244, 244, 246, 0.96)',
    heroSurface: '#27272A',
    heroSurfaceBorder: 'rgba(255, 255, 255, 0.16)',
    heroDescBg: 'rgba(255, 255, 255, 0.09)',
    heroOnSurface: '#FFFFFF',
    heroOnSurfaceMuted: 'rgba(255, 255, 255, 0.80)',
    heroGlassPillBg: 'rgba(255, 255, 255, 0.12)',
    heroGlassPillBorder: 'rgba(255, 255, 255, 0.24)',
    heroHighlightBg: '#FFFFFF',
    heroHighlightText: '#09090B',
    accent: '#18181B',
    accentBg: 'rgba(24, 24, 27, 0.08)',
    weight: '#3F3F46',
    weightBg: 'rgba(63, 63, 70, 0.10)',
    // Semantic financial colors
    cashGreen: '#167A40',
    cashGreenBg: 'rgba(22, 122, 64, 0.11)',
    cashGreenBorder: 'rgba(22, 122, 64, 0.28)',
    gpayBg: 'rgba(82, 82, 91, 0.08)',
    gpayBorder: 'rgba(82, 82, 91, 0.24)',
    gpayText: '#3F3F46',
    success: '#167A40',
    successBg: 'rgba(22, 122, 64, 0.11)',
    danger: '#DC2626',
    dangerBg: 'rgba(220, 38, 38, 0.10)',
    warning: '#B45309',
    warningBg: 'rgba(180, 83, 9, 0.11)',
  },
  // Dark theme: layered Black & Charcoal monochrome suited to surrounding surfaces
  dark: {
    text: '#FAFAFA',
    background: '#09090B',
    ambientTop: 'rgba(255, 255, 255, 0.03)',
    ambientBottom: 'rgba(255, 255, 255, 0.02)',
    ambientAccent: 'rgba(161, 161, 170, 0.02)',
    backgroundElement: '#24242D',
    backgroundSelected: '#2F2F3B',
    textSecondary: '#A1A1AA',
    card: '#18181E',
    cardSolid: '#18181E',
    glassHighlight: 'rgba(255, 255, 255, 0.04)',
    border: 'rgba(255, 255, 255, 0.10)',
    inputBg: '#101014',
    // Crisp White primary action & accents on dark surfaces
    primary: '#FAFAFA',
    primaryTop: '#FFFFFF',
    primaryBottom: '#E4E4E7',
    primaryText: '#09090B',
    primaryBg: 'rgba(255, 255, 255, 0.09)',
    // Soft silver monochrome secondary
    secondary: '#E4E4E7',
    secondaryBg: 'rgba(255, 255, 255, 0.07)',
    secondaryBorder: 'rgba(255, 255, 255, 0.14)',
    secondaryText: '#09090B',
    // Deep charcoal dock with crisp white active pill
    tabBarBg: '#121216',
    tabBarBorder: 'rgba(255, 255, 255, 0.10)',
    tabBarActiveBg: '#FAFAFA',
    tabBarActiveBorder: '#FAFAFA',
    tabBarText: 'rgba(255, 255, 255, 0.72)',
    tabBarActiveText: '#09090B',
    tabBarIdleBg: 'rgba(255, 255, 255, 0.06)',
    tabBarIdleBorder: 'rgba(255, 255, 255, 0.11)',
    // Header & Hero surfaces (Light Gray banner on dark app)
    heroBg: '#18181E',
    heroBorder: 'rgba(255, 255, 255, 0.10)',
    heroText: '#FAFAFA',
    heroTextSecondary: '#A1A1AA',
    heroPillBg: '#101014',
    heroSurface: '#D4D4D8',
    heroSurfaceBorder: 'rgba(9, 9, 11, 0.14)',
    heroDescBg: 'rgba(9, 9, 11, 0.06)',
    heroOnSurface: '#09090B',
    heroOnSurfaceMuted: '#3F3F46',
    heroGlassPillBg: 'rgba(9, 9, 11, 0.07)',
    heroGlassPillBorder: 'rgba(9, 9, 11, 0.16)',
    heroHighlightBg: '#18181E',
    heroHighlightText: '#FAFAFA',
    accent: '#FAFAFA',
    accentBg: 'rgba(255, 255, 255, 0.08)',
    weight: '#D4D4D8',
    weightBg: 'rgba(212, 212, 216, 0.10)',
    // Semantic financial colors tuned for dark surfaces
    cashGreen: '#4ADE80',
    cashGreenBg: 'rgba(34, 197, 94, 0.12)',
    cashGreenBorder: 'rgba(34, 197, 94, 0.28)',
    gpayBg: 'rgba(255, 255, 255, 0.07)',
    gpayBorder: 'rgba(255, 255, 255, 0.16)',
    gpayText: '#E4E4E7',
    success: '#4ADE80',
    successBg: 'rgba(34, 197, 94, 0.12)',
    danger: '#F87171',
    dangerBg: 'rgba(239, 68, 68, 0.13)',
    warning: '#FBBF24',
    warningBg: 'rgba(245, 158, 11, 0.13)',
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
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.10,
    shadowRadius: 14,
  },
  android: {
    elevation: 3,
  },
  default: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.10,
    shadowRadius: 14,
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

export const BottomTabInset = Platform.select({ ios: 66, android: 72, web: 0 }) ?? 72;
export const MaxContentWidth = 800;
