import { Colors } from '@/constants/theme';
import { useAppTheme } from '@/context/ThemeContext';

export function useTheme() {
  const { colorScheme } = useAppTheme();
  return Colors[colorScheme];
}
