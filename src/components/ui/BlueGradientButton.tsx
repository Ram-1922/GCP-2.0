import { type PropsWithChildren } from 'react';
import { Pressable, type PressableProps, type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';

import { Radii } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

interface BlueGradientButtonProps extends Omit<PressableProps, 'style'> {
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  height?: number;
  borderRadius?: number;
}

/**
 * Calm monochrome primary button with a minimal gradient sheen and squared-rounded or full-bleed corners.
 */
export function BlueGradientButton({
  children,
  style,
  contentStyle,
  height = 46,
  borderRadius = Radii.button,
  ...rest
}: PropsWithChildren<BlueGradientButtonProps>) {
  const theme = useTheme();

  return (
    <Pressable
      {...rest}
      style={({ pressed }) => [
        styles.button,
        {
          height,
          borderRadius,
          backgroundColor: theme.primary,
          borderColor: theme.primaryBottom,
        },
        pressed && styles.pressed,
        style,
      ]}>
      <View
        pointerEvents="none"
        style={[
          styles.topSheen,
          {
            backgroundColor: theme.primaryTop,
            borderTopLeftRadius: borderRadius,
            borderTopRightRadius: borderRadius,
          },
        ]}
      />
      <View
        pointerEvents="none"
        style={[
          styles.bottomShade,
          {
            backgroundColor: theme.primaryBottom,
            borderBottomLeftRadius: borderRadius,
            borderBottomRightRadius: borderRadius,
          },
        ]}
      />
      <View style={[styles.content, contentStyle]}>{children}</View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  topSheen: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '45%',
    opacity: 0.45,
  },
  bottomShade: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: '32%',
    opacity: 0.35,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    zIndex: 1,
  },
  pressed: {
    opacity: 0.85,
    transform: [{ scale: 0.985 }],
  },
});
