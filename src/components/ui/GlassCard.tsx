import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';
import { type PropsWithChildren } from 'react';
import { Platform, type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';

import { IosShadow, Radii } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

interface GlassCardProps {
  style?: StyleProp<ViewStyle>;
  borderColor?: string;
  fullBleed?: boolean;
}

const USE_NATIVE_LIQUID_GLASS = Platform.OS === 'ios' && isLiquidGlassAvailable();

/**
 * Calm iOS-style frosted glass surface with crisp squared-rounded or full-bleed edges.
 */
export function GlassCard({
  children,
  style,
  borderColor,
  fullBleed = false,
}: PropsWithChildren<GlassCardProps>) {
  const theme = useTheme();

  if (USE_NATIVE_LIQUID_GLASS && !fullBleed) {
    return (
      <GlassView
        glassEffectStyle="regular"
        style={[
          styles.base,
          IosShadow,
          {
            borderColor: borderColor ?? theme.border,
          },
          style,
        ]}>
        {children}
      </GlassView>
    );
  }

  return (
    <View
      style={[
        styles.base,
        !fullBleed && IosShadow,
        fullBleed && styles.fullBleed,
        {
          backgroundColor: theme.card,
          borderColor: borderColor ?? theme.border,
        },
        style,
      ]}>
      {!fullBleed ? (
        <View
          pointerEvents="none"
          style={[styles.specularEdge, { backgroundColor: theme.glassHighlight }]}
        />
      ) : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: Radii.card,
    borderWidth: 1,
    overflow: 'hidden',
  },
  fullBleed: {
    borderRadius: 0,
    borderLeftWidth: 0,
    borderRightWidth: 0,
  },
  specularEdge: {
    position: 'absolute',
    top: 0,
    left: 12,
    right: 12,
    height: 1,
    opacity: 0.75,
  },
});
