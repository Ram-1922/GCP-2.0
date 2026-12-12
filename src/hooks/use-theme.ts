import { useThemeMode } from '@/context/ThemeContext';

export function useTheme() {
  return useThemeMode().theme;
}

export { useThemeMode };
