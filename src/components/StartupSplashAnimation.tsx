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
import { FontFamily, IosShadow } from '@/constants/theme';
import type { BackendConnectionStatus } from '@/context/AuthContext';
import { useTheme } from '@/hooks/use-theme';

const APP_LOGO = require('@/assets/images/app-logo.png');

interface StartupSplashAnimationProps {
  ready: boolean;
  backendStatus: BackendConnectionStatus;
}

export function StartupSplashAnimation({ ready, backendStatus }: StartupSplashAnimationProps) {
  const theme = useTheme();
  const [minElapsed, setMinElapsed] = useState(false);
  const [unmounted, setUnmounted] = useState(false);

  const containerOpacity = useSharedValue(1);
  const containerScale = useSharedValue(1);
  const iconScale = useSharedValue(0.84);
  const iconOpacity = useSharedValue(0);
  const floatY = useSharedValue(0);
  const sheenX = useSharedValue(-120);
  const ringScale = useSharedValue(0.92);
  const ringOpacity = useSharedValue(0.42);
  const titleTranslateY = useSharedValue(14);
  const titleOpacity = useSharedValue(0);
  const trackProgress = useSharedValue(-90);
  const dot1 = useSharedValue(0.35);
  const dot2 = useSharedValue(0.35);
  const dot3 = useSharedValue(0.35);

  useEffect(() => {
    iconOpacity.value = withTiming(1, { duration: 360, easing: Easing.out(Easing.cubic) });
    iconScale.value = withSpring(1, { damping: 15, stiffness: 150 });

    // Subtle, steady iOS-style vertical breath (no wobbling or tilting)
    floatY.value = withRepeat(
      withSequence(
        withTiming(-5, { duration: 1200, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: 1200, easing: Easing.inOut(Easing.sin) })
      ),
      -1,
      false
    );

    // Smooth glossy light sweep across the app logo card
    sheenX.value = withRepeat(
      withDelay(
        350,
        withTiming(150, { duration: 1100, easing: Easing.inOut(Easing.cubic) })
      ),
      -1,
      false
    );

    titleOpacity.value = withDelay(150, withTiming(1, { duration: 400 }));
    titleTranslateY.value = withDelay(
      150,
      withSpring(0, { damping: 16, stiffness: 140 })
    );

    ringScale.value = withRepeat(
      withTiming(1.48, { duration: 1600, easing: Easing.out(Easing.quad) }),
      -1,
      false
    );
    ringOpacity.value = withRepeat(
      withTiming(0, { duration: 1600, easing: Easing.out(Easing.quad) }),
      -1,
      false
    );

    trackProgress.value = withRepeat(
      withTiming(210, { duration: 1100, easing: Easing.inOut(Easing.ease) }),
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

    const minTimer = setTimeout(() => setMinElapsed(true), 1400);
    return () => clearTimeout(minTimer);
  }, [
    dot1,
    dot2,
    dot3,
    floatY,
    iconOpacity,
    iconScale,
    ringOpacity,
    ringScale,
    sheenX,
    titleOpacity,
    titleTranslateY,
    trackProgress,
  ]);

  useEffect(() => {
    if (ready && minElapsed && !unmounted) {
      containerScale.value = withTiming(1.03, { duration: 300, easing: Easing.out(Easing.quad) });
      containerOpacity.value = withTiming(
        0,
        { duration: 300, easing: Easing.out(Easing.quad) },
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
    transform: [{ translateY: floatY.value }, { scale: iconScale.value }],
  }));

  const sheenStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: sheenX.value }, { rotate: '22deg' }],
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
    transform: [{ translateX: trackProgress.value }],
  }));

  const dot1Style = useAnimatedStyle(() => ({
    opacity: dot1.value,
    transform: [{ scale: 0.78 + dot1.value * 0.25 }],
  }));

  const dot2Style = useAnimatedStyle(() => ({
    opacity: dot2.value,
    transform: [{ scale: 0.78 + dot2.value * 0.25 }],
  }));

  const dot3Style = useAnimatedStyle(() => ({
    opacity: dot3.value,
    transform: [{ scale: 0.78 + dot3.value * 0.25 }],
  }));

  if (unmounted) return null;

  const statusText =
    backendStatus === 'connected'
      ? 'Server connected'
      : backendStatus === 'offline'
        ? 'Starting in offline mode...'
        : 'Connecting to server...';

  const statusColor =
    backendStatus === 'connected'
      ? theme.success
      : backendStatus === 'offline'
        ? theme.warning
        : theme.secondary;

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
              { borderColor: theme.heroBorder },
              iconStyle,
            ]}>
            <Image source={APP_LOGO} style={styles.logoImage} contentFit="contain" />
            <Animated.View
              pointerEvents="none"
              style={[styles.sheenBeam, sheenStyle]}
            />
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

        <View style={styles.statusRow}>
          <View style={[styles.statusDot, { backgroundColor: statusColor }]} />
          <Text style={[styles.statusLabel, { color: theme.textSecondary }]}>{statusText}</Text>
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
    gap: 18,
    paddingHorizontal: 32,
  },
  iconContainer: {
    width: 122,
    height: 122,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pulseRing: {
    position: 'absolute',
    width: 98,
    height: 98,
    borderRadius: 22,
    borderWidth: 1.5,
  },
  logoBox: {
    width: 94,
    height: 94,
    borderRadius: 20,
    borderWidth: 1,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    padding: 8,
  },
  logoImage: {
    width: '100%',
    height: '100%',
  },
  sheenBeam: {
    position: 'absolute',
    top: -28,
    bottom: -28,
    width: 34,
    backgroundColor: 'rgba(255, 255, 255, 0.42)',
  },
  textBlock: {
    alignItems: 'center',
    gap: 4,
  },
  appTitle: {
    fontFamily: FontFamily.extrabold,
    fontSize: 27,
    letterSpacing: -0.6,
  },
  appSubtitle: {
    fontFamily: FontFamily.semibold,
    fontSize: 13,
    letterSpacing: 0.1,
  },
  progressTrack: {
    width: 188,
    height: 5,
    borderRadius: 4,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    marginTop: 2,
  },
  progressSlider: {
    width: 78,
    height: '100%',
    borderRadius: 4,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  statusLabel: {
    fontFamily: FontFamily.semibold,
    fontSize: 12,
  },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
});
