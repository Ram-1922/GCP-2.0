import { Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';

import { FontFamily, IosShadow } from '@/constants/theme';
import { useTheme, useThemeMode } from '@/hooks/use-theme';

interface ThemeToggleButtonProps {
  variant?: 'hero' | 'surface';
  showLabel?: boolean;
  style?: ViewStyle;
}

const RAY_ANGLES = ['0deg', '45deg', '90deg', '135deg'] as const;

export function ThemeToggleButton({
  variant = 'surface',
  showLabel = false,
  style,
}: ThemeToggleButtonProps) {
  const theme = useTheme();
  const { isDark, setPreference } = useThemeMode();

  const isHero = variant === 'hero';
  // Frosted Sky-tinted circular pills with colored sun/moon icons
  const bgColor = isHero
    ? isDark
      ? 'rgba(22, 35, 52, 0.88)'
      : 'rgba(255, 255, 255, 0.88)'
    : theme.cardSolid;
  const borderColor = isHero
    ? isDark
      ? 'rgba(140, 204, 235, 0.28)'
      : 'rgba(65, 107, 137, 0.18)'
    : theme.border;
  const sunColor = '#F5B041';
  const moonColor = '#416B89';
  const iconColor = isDark ? sunColor : moonColor;
  const cutoutColor = bgColor;

  const handleToggle = () => {
    setPreference(isDark ? 'light' : 'dark');
  };

  return (
    <Pressable
      onPress={handleToggle}
      hitSlop={6}
      style={({ pressed }) => [
        styles.button,
        showLabel ? styles.buttonWithLabel : styles.buttonIconOnly,
        !isDark && IosShadow,
        {
          backgroundColor: bgColor,
          borderColor,
        },
        pressed && styles.pressed,
        style,
      ]}
      accessibilityRole="button"
      accessibilityLabel={isDark ? 'Switch to light theme' : 'Switch to dark theme'}>
      <View style={styles.iconBox}>
        {isDark ? (
          <View style={styles.sunWrap}>
            {RAY_ANGLES.map((deg) => (
              <View
                key={deg}
                style={[
                  styles.sunRayPair,
                  { transform: [{ rotate: deg }] },
                ]}>
                <View style={[styles.sunRayDot, { backgroundColor: sunColor }]} />
                <View style={[styles.sunRayDot, { backgroundColor: sunColor }]} />
              </View>
            ))}
            <View style={[styles.sunCore, { backgroundColor: sunColor }]} />
          </View>
        ) : (
          <View style={styles.moonWrap}>
            <View style={[styles.moonDisc, { backgroundColor: moonColor }]} />
            <View style={[styles.moonCutout, { backgroundColor: cutoutColor }]} />
          </View>
        )}
      </View>

      {showLabel ? (
        <Text style={[styles.label, { color: iconColor }]}>
          {isDark ? 'Light' : 'Dark'}
        </Text>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonIconOnly: {
    width: 36,
  },
  buttonWithLabel: {
    paddingHorizontal: 12,
    gap: 6,
  },
  iconBox: {
    width: 18,
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sunWrap: {
    width: 18,
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sunCore: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  sunRayPair: {
    position: 'absolute',
    width: 18,
    height: 2,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sunRayDot: {
    width: 2.5,
    height: 2,
    borderRadius: 1,
  },
  moonWrap: {
    width: 16,
    height: 16,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  moonDisc: {
    width: 14,
    height: 14,
    borderRadius: 7,
  },
  moonCutout: {
    position: 'absolute',
    top: -1,
    right: -2,
    width: 11,
    height: 11,
    borderRadius: 5.5,
  },
  label: {
    fontFamily: FontFamily.bold,
    fontSize: 12,
    includeFontPadding: false,
  },
  pressed: {
    opacity: 0.78,
  },
});
