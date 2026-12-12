import { Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';

import { FontFamily, IosShadow, Radii } from '@/constants/theme';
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
  const bgColor = isHero
    ? isDark
      ? theme.backgroundElement
      : 'rgba(255, 255, 255, 0.96)'
    : theme.cardSolid;
  const borderColor = isHero
    ? isDark
      ? 'rgba(255, 255, 255, 0.14)'
      : '#FFFFFF'
    : theme.border;
  const iconColor = isHero ? (isDark ? theme.text : '#09090B') : theme.text;
  const cutoutColor = isHero ? (isDark ? theme.backgroundElement : '#F7F7F8') : theme.cardSolid;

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
        isHero && IosShadow,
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
                <View style={[styles.sunRayDot, { backgroundColor: iconColor }]} />
                <View style={[styles.sunRayDot, { backgroundColor: iconColor }]} />
              </View>
            ))}
            <View style={[styles.sunCore, { backgroundColor: iconColor }]} />
          </View>
        ) : (
          <View style={styles.moonWrap}>
            <View style={[styles.moonDisc, { backgroundColor: iconColor }]} />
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
    borderRadius: Radii.button,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonIconOnly: {
    width: 36,
  },
  buttonWithLabel: {
    paddingHorizontal: 10,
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
