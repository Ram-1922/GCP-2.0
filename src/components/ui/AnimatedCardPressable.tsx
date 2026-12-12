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
  borderRadius?: number;
}

/**
 * Card press wrapper with smooth iOS spring scale and subtle press tint.
 */
export function AnimatedCardPressable({
  children,
  style,
  activeBorderColor,
  borderRadius = 12,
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
      ['rgba(128, 128, 128, 0)', theme.primaryBg]
    ),
    borderColor: interpolateColor(
      progress.value,
      [0, 1],
      ['rgba(128, 128, 128, 0)', activeBorderColor ?? theme.primary]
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
          style={[
            StyleSheet.absoluteFill,
            styles.pressOverlay,
            { borderRadius },
            borderRadius === 0 ? styles.flushOverlay : null,
            animatedHighlightStyle,
          ]}
        />
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  pressOverlay: {
    borderWidth: 1.5,
  },
  flushOverlay: {
    borderLeftWidth: 0,
    borderRightWidth: 0,
  },
});
