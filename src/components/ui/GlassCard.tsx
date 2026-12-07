import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';
import { type PropsWithChildren } from 'react';
import { Platform, type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';

import { IosShadow, Radii } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

interface GlassCardProps {
  style?: StyleProp<ViewStyle>;
  borderColor?: string;
}

const USE_NATIVE_LIQUID_GLASS = Platform.OS === 'ios' && isLiquidGlassAvailable();

/**
 * Calm iOS-style frosted glass surface with crisp squared-rounded corners.
 */
export function GlassCard({ children, style, borderColor }: PropsWithChildren<GlassCardProps>) {
  const theme = useTheme();

  if (USE_NATIVE_LIQUID_GLASS) {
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
        IosShadow,
        {
          backgroundColor: theme.card,
          borderColor: borderColor ?? theme.border,
        },
        style,
      ]}>
      <View
        pointerEvents="none"
        style={[styles.specularEdge, { backgroundColor: theme.glassHighlight }]}
      />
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
  specularEdge: {
    position: 'absolute',
    top: 0,
    left: 12,
    right: 12,
    height: 1,
    opacity: 0.75,
  },
});
