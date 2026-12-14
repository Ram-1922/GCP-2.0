import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import { useTheme, useThemeMode } from '@/hooks/use-theme';

const BG_MESH_LIGHT = require('@/assets/images/bg-mesh-light.png');
const BG_MESH_DARK = require('@/assets/images/bg-mesh-dark.png');
const AUTH_BG = require('@/assets/images/auth-bg.png');

interface AmbientBackgroundProps {
  variant?: 'dashboard' | 'checklist' | 'history' | 'auth';
}

/**
 * Smooth multi-stop mesh gradient backdrop (Sky Blue × Mist × Sage in light mode;
 * deep midnight-cobalt glow in dark mode) without hard-edged orb borders.
 */
export const AmbientBackground = memo(function AmbientBackground({
  variant = 'dashboard',
}: AmbientBackgroundProps) {
  const theme = useTheme();
  const { isDark } = useThemeMode();

  const gradientColors =
    variant === 'checklist'
      ? theme.checklistHeroGradient
      : variant === 'history'
        ? theme.historyHeaderGradient
        : theme.dashboardGradient;

  const meshSource = isDark ? BG_MESH_DARK : BG_MESH_LIGHT;

  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.container]}>
      <LinearGradient
        colors={
          isDark
            ? ['#070A18', '#1A245E', '#301F68', '#0A0D20']
            : [gradientColors[0], '#AEDCF1', '#E2F0F8', theme.background]
        }
        locations={isDark ? [0, 0.30, 0.62, 0.96] : [0, 0.24, 0.56, 0.94]}
        start={{ x: 0.15, y: 0 }}
        end={{ x: 0.85, y: 1 }}
        style={StyleSheet.absoluteFill}
      />

      <Image
        source={meshSource}
        contentFit="cover"
        style={[
          StyleSheet.absoluteFill,
          { opacity: isDark ? 0.92 : 0.92 },
        ]}
      />

      {variant === 'auth' ? (
        <Image
          source={AUTH_BG}
          contentFit="cover"
          style={[
            styles.authOverlay,
            { opacity: isDark ? 0.14 : 0.18 },
          ]}
        />
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    overflow: 'hidden',
    zIndex: 0,
  },
  authOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 360,
  },
});
