import { LinearGradient } from 'expo-linear-gradient';
import { type PropsWithChildren } from 'react';
import {
  Pressable,
  type PressableProps,
  type StyleProp,
  StyleSheet,
  View,
  type ViewStyle,
} from 'react-native';

import { Radii } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

interface BlueGradientButtonProps extends Omit<PressableProps, 'style'> {
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  height?: number;
  borderRadius?: number;
}

/**
 * Soft Sky Blue gradient primary CTA button (#8CCCEB -> #65B2D8 in light, #8CCCEB -> #6CAED0 in dark).
 */
export function BlueGradientButton({
  children,
  style,
  contentStyle,
  height = 46,
  borderRadius = Radii.button,
  disabled,
  ...rest
}: PropsWithChildren<BlueGradientButtonProps>) {
  const theme = useTheme();

  return (
    <Pressable
      disabled={disabled}
      {...rest}
      style={({ pressed }) => [
        styles.button,
        {
          height,
          borderRadius,
          backgroundColor: disabled ? theme.disabled : theme.primary,
          borderColor: disabled ? theme.border : theme.primaryBottom,
        },
        pressed && !disabled && styles.pressed,
        style,
      ]}>
      {!disabled ? (
        <LinearGradient
          colors={[theme.buttonGradient[0], theme.buttonGradient[1]]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[StyleSheet.absoluteFill, { borderRadius }]}
        />
      ) : null}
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
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    zIndex: 1,
  },
  pressed: {
    opacity: 0.9,
    transform: [{ scale: 0.985 }],
  },
});
