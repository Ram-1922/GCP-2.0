import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { AmbientBackground } from '@/components/AmbientBackground';
import { FontFamily, IosShadow, Radii } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

const APP_LOGO = require('@/assets/images/app-logo.png');

interface StartupSplashAnimationProps {
  ready: boolean;
}

export function StartupSplashAnimation({ ready }: StartupSplashAnimationProps) {
  const theme = useTheme();
  const [minElapsed, setMinElapsed] = useState(false);
  const [unmounted, setUnmounted] = useState(false);

  const containerOpacity = useSharedValue(1);
  const containerScale = useSharedValue(1);
  const iconScale = useSharedValue(0.76);
  const iconOpacity = useSharedValue(0);
  const logoTranslateX = useSharedValue(-52);
  const logoTranslateY = useSharedValue(0);
  const logoTilt = useSharedValue(-6);
  const ringScale = useSharedValue(0.9);
  const ringOpacity = useSharedValue(0.45);
  const titleTranslateY = useSharedValue(16);
  const titleOpacity = useSharedValue(0);
  const shimmerX = useSharedValue(-90);
  const dot1 = useSharedValue(0.35);
  const dot2 = useSharedValue(0.35);
  const dot3 = useSharedValue(0.35);

  useEffect(() => {
    iconOpacity.value = withTiming(1, { duration: 320 });
    iconScale.value = withSpring(1, { damping: 13, stiffness: 150 });

    // Moving cart-glide entrance + continuous lively floating/cruising boot motion
    logoTranslateX.value = withSequence(
      withSpring(0, { damping: 12, stiffness: 120 }),
      withRepeat(
        withSequence(
          withTiming(8, { duration: 520, easing: Easing.inOut(Easing.sin) }),
          withTiming(-8, { duration: 640, easing: Easing.inOut(Easing.sin) }),
          withTiming(0, { duration: 480, easing: Easing.inOut(Easing.sin) })
        ),
        -1,
        false
      )
    );

    logoTranslateY.value = withRepeat(
      withSequence(
        withTiming(-7, { duration: 480, easing: Easing.inOut(Easing.quad) }),
        withTiming(2, { duration: 480, easing: Easing.inOut(Easing.quad) })
      ),
      -1,
      true
    );

    logoTilt.value = withSequence(
      withTiming(3.5, { duration: 320, easing: Easing.out(Easing.quad) }),
      withRepeat(
        withSequence(
          withTiming(-3.5, { duration: 540, easing: Easing.inOut(Easing.sin) }),
          withTiming(3.5, { duration: 540, easing: Easing.inOut(Easing.sin) })
        ),
        -1,
        true
      )
    );

    titleOpacity.value = withDelay(140, withTiming(1, { duration: 420 }));
    titleTranslateY.value = withDelay(
      140,
      withSpring(0, { damping: 16, stiffness: 140 })
    );

    ringScale.value = withRepeat(
      withTiming(1.45, { duration: 1500, easing: Easing.out(Easing.quad) }),
      -1,
      false
    );
    ringOpacity.value = withRepeat(
      withTiming(0, { duration: 1500, easing: Easing.out(Easing.quad) }),
      -1,
      false
    );

    shimmerX.value = withRepeat(
      withTiming(210, { duration: 1150, easing: Easing.inOut(Easing.ease) }),
      -1,
      false
    );

    dot1.value = withRepeat(
      withSequence(withTiming(1, { duration: 360 }), withTiming(0.3, { duration: 360 })),
      -1,
      false
    );
    dot2.value = withDelay(
      140,
      withRepeat(
        withSequence(withTiming(1, { duration: 360 }), withTiming(0.3, { duration: 360 })),
        -1,
        false
      )
    );
    dot3.value = withDelay(
      280,
      withRepeat(
        withSequence(withTiming(1, { duration: 360 }), withTiming(0.3, { duration: 360 })),
        -1,
        false
      )
    );

    const minTimer = setTimeout(() => setMinElapsed(true), 1350);
    return () => clearTimeout(minTimer);
  }, [
    dot1,
    dot2,
    dot3,
    iconOpacity,
    iconScale,
    logoTilt,
    logoTranslateX,
    logoTranslateY,
    ringOpacity,
    ringScale,
    shimmerX,
    titleOpacity,
    titleTranslateY,
  ]);

  useEffect(() => {
    if (ready && minElapsed && !unmounted) {
      containerScale.value = withTiming(1.04, { duration: 320, easing: Easing.out(Easing.quad) });
      containerOpacity.value = withTiming(
        0,
        { duration: 320, easing: Easing.out(Easing.quad) },
        (finished) => {
          if (finished) {
            runOnJS(setUnmounted)(true);
          }
        }
      );
    }
  }, [ready, minElapsed, unmounted, containerOpacity, containerScale]);

  const rootStyle = useAnimatedStyle(() => ({
    opacity: containerOpacity.value,
    transform: [{ scale: containerScale.value }],
  }));

  const iconStyle = useAnimatedStyle(() => ({
    opacity: iconOpacity.value,
    transform: [
      { translateX: logoTranslateX.value },
      { translateY: logoTranslateY.value },
      { rotate: `${logoTilt.value}deg` },
      { scale: iconScale.value },
    ],
  }));

  const ringStyle = useAnimatedStyle(() => ({
    opacity: ringOpacity.value,
    transform: [{ scale: ringScale.value }],
  }));

  const titleStyle = useAnimatedStyle(() => ({
    opacity: titleOpacity.value,
    transform: [{ translateY: titleTranslateY.value }],
  }));

  const shimmerStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: shimmerX.value }],
  }));

  const dot1Style = useAnimatedStyle(() => ({
    opacity: dot1.value,
    transform: [{ scale: 0.75 + dot1.value * 0.3 }],
  }));

  const dot2Style = useAnimatedStyle(() => ({
    opacity: dot2.value,
    transform: [{ scale: 0.75 + dot2.value * 0.3 }],
  }));

  const dot3Style = useAnimatedStyle(() => ({
    opacity: dot3.value,
    transform: [{ scale: 0.75 + dot3.value * 0.3 }],
  }));

  if (unmounted) return null;

  return (
    <Animated.View
      pointerEvents={ready && minElapsed ? 'none' : 'auto'}
      style={[styles.overlay, { backgroundColor: theme.background }, rootStyle]}>
      <AmbientBackground />

      <View style={styles.centerStage}>
        <View style={styles.iconContainer}>
          <Animated.View
            style={[
              styles.pulseRing,
              { borderColor: theme.secondary, backgroundColor: theme.secondaryBg },
              ringStyle,
            ]}
          />
          <Animated.View
            style={[
              styles.logoBox,
              IosShadow,
              {
                borderColor: theme.heroBorder,
              },
              iconStyle,
            ]}>
            <Image source={APP_LOGO} style={styles.logoImage} contentFit="contain" />
          </Animated.View>
        </View>

        <Animated.View style={[styles.textBlock, titleStyle]}>
          <Text style={[styles.appTitle, { color: theme.text }]}>GCP-2.0</Text>
          <Text style={[styles.appSubtitle, { color: theme.secondary }]}>
            Smart Grocery & Budget Ledger
          </Text>
        </Animated.View>

        <View
          style={[
            styles.progressTrack,
            { backgroundColor: theme.backgroundElement, borderColor: theme.border },
          ]}>
          <Animated.View
            style={[styles.progressSlider, { backgroundColor: theme.primary }, shimmerStyle]}
          />
        </View>

        <View style={styles.dotsRow}>
          <Animated.View style={[styles.dot, { backgroundColor: theme.primary }, dot1Style]} />
          <Animated.View style={[styles.dot, { backgroundColor: theme.secondary }, dot2Style]} />
          <Animated.View style={[styles.dot, { backgroundColor: theme.cashGreen }, dot3Style]} />
        </View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFill,
    zIndex: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerStage: {
    zIndex: 2,
    alignItems: 'center',
    gap: 20,
    paddingHorizontal: 32,
  },
  iconContainer: {
    width: 120,
    height: 120,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pulseRing: {
    position: 'absolute',
    width: 98,
    height: 98,
    borderRadius: 16,
    borderWidth: 1.5,
  },
  logoBox: {
    width: 94,
    height: 94,
    borderRadius: 14,
    borderWidth: 1,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    padding: 6,
  },
  logoImage: {
    width: '100%',
    height: '100%',
  },
  textBlock: {
    alignItems: 'center',
    gap: 4,
  },
  appTitle: {
    fontFamily: FontFamily.extrabold,
    fontSize: 26,
    letterSpacing: -0.6,
  },
  appSubtitle: {
    fontFamily: FontFamily.semibold,
    fontSize: 13,
    letterSpacing: 0.1,
  },
  progressTrack: {
    width: 180,
    height: 5,
    borderRadius: 4,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    marginTop: 4,
  },
  progressSlider: {
    width: 76,
    height: '100%',
    borderRadius: 4,
  },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 2.5,
  },
});
