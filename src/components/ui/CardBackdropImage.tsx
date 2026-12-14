import { Image, ImageProps } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import { useThemeMode } from '@/hooks/use-theme';

// Light-theme scenic card backgrounds
const BG_LIGHT_CLOUDS = require('@/assets/images/cards/bg-clouds.png');
const BG_LIGHT_MOUNTAINS = require('@/assets/images/cards/bg-mountains.png');
const BG_LIGHT_MOON = require('@/assets/images/cards/bg-moon.png');
const BG_LIGHT_LEAVES = require('@/assets/images/cards/bg-leaves.png');
const BG_LIGHT_OCEAN = require('@/assets/images/cards/bg-ocean.png');
const BG_LIGHT_LAKE = require('@/assets/images/cards/bg-light-lake.png');
const BG_LIGHT_WAVES = require('@/assets/images/cards/bg-light-waves.png');

// Dark-theme scenic card backgrounds
const BG_DARK_MOON = require('@/assets/images/cards/bg-dark-moon.png');
const BG_DARK_LEAVES = require('@/assets/images/cards/bg-dark-leaves.png');
const BG_DARK_LAKE = require('@/assets/images/cards/bg-dark-lake.png');
const BG_DARK_AURORA = require('@/assets/images/cards/bg-dark-aurora.png');
const BG_DARK_WAVES = require('@/assets/images/cards/bg-dark-waves.png');

export const LIGHT_CARD_BACKGROUNDS = [
  BG_LIGHT_CLOUDS,
  BG_LIGHT_LAKE,
  BG_LIGHT_WAVES,
  BG_LIGHT_LEAVES,
  BG_LIGHT_MOON,
  BG_LIGHT_MOUNTAINS,
  BG_LIGHT_OCEAN,
] as const;

export const DARK_CARD_BACKGROUNDS = [
  BG_DARK_MOON,
  BG_DARK_LEAVES,
  BG_DARK_LAKE,
  BG_DARK_AURORA,
  BG_DARK_WAVES,
] as const;

export type CardScene =
  | 'clouds'
  | 'lake'
  | 'waves'
  | 'leaves'
  | 'moon'
  | 'mountains'
  | 'ocean';

const SCENE_PAIR: Record<
  CardScene,
  { light: ImageProps['source']; dark: ImageProps['source'] }
> = {
  clouds: { light: BG_LIGHT_CLOUDS, dark: BG_DARK_WAVES },
  lake: { light: BG_LIGHT_LAKE, dark: BG_DARK_LAKE },
  waves: { light: BG_LIGHT_WAVES, dark: BG_DARK_WAVES },
  leaves: { light: BG_LIGHT_LEAVES, dark: BG_DARK_LEAVES },
  moon: { light: BG_LIGHT_MOON, dark: BG_DARK_MOON },
  mountains: { light: BG_LIGHT_MOUNTAINS, dark: BG_DARK_AURORA },
  ocean: { light: BG_LIGHT_OCEAN, dark: BG_DARK_LAKE },
};

function pickBySeed(key: string, isDark: boolean): ImageProps['source'] {
  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  }
  const pool = isDark ? DARK_CARD_BACKGROUNDS : LIGHT_CARD_BACKGROUNDS;
  return pool[hash % pool.length];
}

interface CardBackdropImageProps {
  scene?: CardScene;
  seed?: string;
  variant?: 'card' | 'sky' | 'sage' | 'danger';
}

export const CardBackdropImage = memo(function CardBackdropImage({
  scene,
  seed,
  variant = 'card',
}: CardBackdropImageProps) {
  const { isDark } = useThemeMode();

  const resolvedSource: ImageProps['source'] = scene
    ? isDark
      ? SCENE_PAIR[scene].dark
      : SCENE_PAIR[scene].light
    : pickBySeed(seed ?? 'default', isDark);

  const overlayColors: readonly [string, string, string] = (() => {
    if (variant === 'sky') {
      return isDark
        ? ['rgba(12, 18, 44, 0.56)', 'rgba(20, 28, 66, 0.34)', 'rgba(28, 38, 84, 0.16)']
        : ['rgba(140, 204, 235, 0.48)', 'rgba(155, 212, 240, 0.26)', 'rgba(195, 230, 248, 0.10)'];
    }
    if (variant === 'sage') {
      return isDark
        ? ['rgba(10, 24, 26, 0.54)', 'rgba(14, 32, 32, 0.34)', 'rgba(18, 40, 38, 0.18)']
        : ['rgba(231, 244, 235, 0.72)', 'rgba(231, 244, 235, 0.46)', 'rgba(231, 244, 235, 0.22)'];
    }
    if (variant === 'danger') {
      return isDark
        ? ['rgba(44, 18, 28, 0.72)', 'rgba(40, 16, 28, 0.54)', 'rgba(34, 16, 30, 0.38)']
        : ['rgba(252, 239, 239, 0.80)', 'rgba(252, 239, 239, 0.60)', 'rgba(252, 239, 239, 0.42)'];
    }
    return isDark
      ? ['rgba(10, 14, 30, 0.56)', 'rgba(12, 16, 36, 0.34)', 'rgba(14, 18, 40, 0.18)']
      : ['rgba(255, 255, 255, 0.66)', 'rgba(255, 255, 255, 0.40)', 'rgba(255, 255, 255, 0.18)'];
  })();

  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.container]}>
      <Image
        source={resolvedSource}
        contentFit="cover"
        style={[
          StyleSheet.absoluteFill,
          { opacity: isDark ? 0.92 : 0.94 },
        ]}
      />
      <LinearGradient
        colors={overlayColors}
        locations={[0, 0.55, 1]}
        start={{ x: 0, y: 0.15 }}
        end={{ x: 1, y: 0.85 }}
        style={StyleSheet.absoluteFill}
      />
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    zIndex: 0,
  },
});
