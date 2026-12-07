import { type PropsWithChildren } from 'react';
import {
  Pressable,
  type PressableProps,
  type StyleProp,
  StyleSheet,
  type ViewStyle,
} from 'react-native';
import Animated, {
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { useTheme } from '@/hooks/use-theme';

interface AnimatedCardPressableProps extends Omit<PressableProps, 'style'> {
  style?: StyleProp<ViewStyle>;
  activeBorderColor?: string;
}

/**
 * Card press wrapper with smooth iOS spring scale and subtle ordinary-blue press tint,
 * avoiding Android green ripple or translucent opacity leaks.
 */
export function AnimatedCardPressable({
  children,
  style,
  activeBorderColor,
  onPressIn,
  onPressOut,
  ...rest
}: PropsWithChildren<AnimatedCardPressableProps>) {
  const theme = useTheme();
  const scale = useSharedValue(1);
  const progress = useSharedValue(0);

  const animatedContainerStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const animatedHighlightStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(
      progress.value,
      [0, 1],
      ['rgba(37, 99, 235, 0)', theme.primaryBg]
    ),
    borderColor: interpolateColor(
      progress.value,
      [0, 1],
      ['rgba(37, 99, 235, 0)', activeBorderColor ?? theme.primary]
    ),
  }));

  return (
    <Animated.View style={animatedContainerStyle}>
      <Pressable
        {...rest}
        android_ripple={undefined}
        onPressIn={(e) => {
          scale.value = withSpring(0.982, { damping: 18, stiffness: 280 });
          progress.value = withTiming(1, { duration: 120 });
          onPressIn?.(e);
        }}
        onPressOut={(e) => {
          scale.value = withSpring(1, { damping: 15, stiffness: 220 });
          progress.value = withTiming(0, { duration: 180 });
          onPressOut?.(e);
        }}
        style={style}>
        {children}
        <Animated.View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, styles.pressOverlay, animatedHighlightStyle]}
        />
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  pressOverlay: {
    borderRadius: 12,
    borderWidth: 1.5,
  },
});
