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

export const Colors = {
  light: {
    text: '#111827',
    background: '#F2F5F9',
    ambientTop: 'rgba(37, 99, 235, 0.06)',
    ambientBottom: 'rgba(79, 70, 229, 0.05)',
    ambientAccent: 'rgba(100, 116, 139, 0.04)',
    backgroundElement: '#E6ECF4',
    backgroundSelected: '#D7E1EE',
    textSecondary: '#64748B',
    card: 'rgba(255, 255, 255, 0.88)',
    cardSolid: '#FFFFFF',
    glassHighlight: 'rgba(255, 255, 255, 0.92)',
    border: 'rgba(15, 23, 42, 0.10)',
    inputBg: 'rgba(241, 245, 249, 0.94)',
    // Ordinary calm iOS blue with minimal gradient stops
    primary: '#2563EB',
    primaryTop: '#3574F2',
    primaryBottom: '#1D4ED8',
    primaryText: '#FFFFFF',
    primaryBg: 'rgba(37, 99, 235, 0.10)',
    // Harmonious Ocean Cerulean secondary color extracted from app logo theme
    secondary: '#0891B2',
    secondaryBg: 'rgba(8, 145, 178, 0.11)',
    secondaryBorder: 'rgba(8, 145, 178, 0.28)',
    secondaryText: '#FFFFFF',
    // Unique deep midnight-cobalt bottom dock (from logo cart base)
    tabBarBg: '#0B245E',
    tabBarBorder: '#1E3A8A',
    tabBarActiveBg: '#2563EB',
    tabBarActiveBorder: '#22D3EE',
    tabBarText: '#CBD5E1',
    tabBarActiveText: '#FFFFFF',
    // Frosted iOS glassy header card
    heroBg: 'rgba(255, 255, 255, 0.90)',
    heroBorder: 'rgba(8, 145, 178, 0.24)',
    heroText: '#0F172A',
    heroTextSecondary: '#475569',
    heroPillBg: 'rgba(241, 245, 249, 0.94)',
    accent: '#0891B2',
    accentBg: 'rgba(8, 145, 178, 0.11)',
    weight: '#475569',
    weightBg: 'rgba(71, 85, 105, 0.10)',
    // Green only for Cash (no dollar icon)
    cashGreen: '#1E7A44',
    cashGreenBg: 'rgba(30, 122, 68, 0.12)',
    cashGreenBorder: 'rgba(30, 122, 68, 0.30)',
    // GPay pill surface matching uploaded G Pay mark
    gpayBg: 'rgba(95, 99, 104, 0.08)',
    gpayBorder: 'rgba(95, 99, 104, 0.24)',
    gpayText: '#5F6368',
    success: '#1E7A44',
    successBg: 'rgba(30, 122, 68, 0.11)',
    danger: '#DC2626',
    dangerBg: 'rgba(220, 38, 38, 0.10)',
    warning: '#B45309',
    warningBg: 'rgba(180, 83, 9, 0.11)',
  },
  dark: {
    text: '#F8FAFC',
    background: '#080C15',
    ambientTop: 'rgba(59, 130, 246, 0.14)',
    ambientBottom: 'rgba(34, 211, 238, 0.10)',
    ambientAccent: 'rgba(148, 163, 184, 0.08)',
    backgroundElement: '#24324B',
    backgroundSelected: '#2F4263',
    textSecondary: '#B6C3D6',
    card: 'rgba(26, 36, 56, 0.96)',
    cardSolid: '#1B253A',
    glassHighlight: 'rgba(148, 163, 184, 0.24)',
    border: 'rgba(148, 163, 184, 0.30)',
    inputBg: '#121A2B',
    primary: '#3B76F6',
    primaryTop: '#4C84F7',
    primaryBottom: '#2563EB',
    primaryText: '#FFFFFF',
    primaryBg: 'rgba(59, 118, 246, 0.22)',
    // Harmonious Sky-Cyan secondary color for dark mode
    secondary: '#22D3EE',
    secondaryBg: 'rgba(34, 211, 238, 0.18)',
    secondaryBorder: 'rgba(34, 211, 238, 0.40)',
    secondaryText: '#082F49',
    // Unique deep obsidian-cobalt bottom dock in dark mode
    tabBarBg: '#08132E',
    tabBarBorder: '#1D3A78',
    tabBarActiveBg: '#2563EB',
    tabBarActiveBorder: '#22D3EE',
    tabBarText: '#CBD5E1',
    tabBarActiveText: '#FFFFFF',
    heroBg: 'rgba(26, 36, 56, 0.96)',
    heroBorder: 'rgba(34, 211, 238, 0.32)',
    heroText: '#F8FAFC',
    heroTextSecondary: '#B6C3D6',
    heroPillBg: '#24324B',
    accent: '#22D3EE',
    accentBg: 'rgba(34, 211, 238, 0.18)',
    weight: '#E2E8F0',
    weightBg: 'rgba(203, 213, 225, 0.18)',
    cashGreen: '#4ADE80',
    cashGreenBg: 'rgba(74, 222, 128, 0.18)',
    cashGreenBorder: 'rgba(74, 222, 128, 0.38)',
    gpayBg: 'rgba(232, 234, 237, 0.14)',
    gpayBorder: 'rgba(232, 234, 237, 0.30)',
    gpayText: '#F1F5F9',
    success: '#4ADE80',
    successBg: 'rgba(74, 222, 128, 0.18)',
    danger: '#F87171',
    dangerBg: 'rgba(248, 113, 113, 0.20)',
    warning: '#FBBF24',
    warningBg: 'rgba(251, 191, 36, 0.18)',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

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
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 14,
  },
  android: {
    elevation: 3,
  },
  default: {
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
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
