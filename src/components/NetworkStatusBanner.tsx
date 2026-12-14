import { useEffect } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated, {
  SlideInUp,
  SlideOutUp,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FontFamily } from '@/constants/theme';
import { useNetwork } from '@/context/NetworkContext';

export function NetworkStatusBanner() {
  const insets = useSafeAreaInsets();
  const {
    bannerMode,
    isChecking,
    lastLatencyMs,
    pendingSyncCount,
    isSyncingQueue,
    lastSyncedCount,
    checkConnectionNow,
  } = useNetwork();

  const pulse = useSharedValue(1);

  const effectiveMode =
    bannerMode !== 'hidden' ? bannerMode : isSyncingQueue ? 'back_online' : 'hidden';

  useEffect(() => {
    if (effectiveMode === 'offline' || effectiveMode === 'low') {
      pulse.value = withRepeat(
        withSequence(
          withTiming(0.38, { duration: 750 }),
          withTiming(1, { duration: 750 })
        ),
        -1,
        false
      );
    } else {
      pulse.value = 1;
    }
  }, [effectiveMode, pulse]);

  const dotStyle = useAnimatedStyle(() => ({
    opacity: pulse.value,
    transform: [{ scale: 0.85 + pulse.value * 0.15 }],
  }));

  if (effectiveMode === 'hidden') {
    return null;
  }

  let bgColor = '#B65353';
  let title = 'No internet connection';
  let subtitle = 'Working in offline mode — changes saved locally';

  if (effectiveMode === 'offline') {
    bgColor = '#B65353';
    title = 'No internet connection';
    subtitle =
      pendingSyncCount > 0
        ? `Offline mode • ${pendingSyncCount} ${pendingSyncCount === 1 ? 'change' : 'changes'} in queue`
        : 'Working in offline mode — changes saved locally';
  } else if (effectiveMode === 'low') {
    bgColor = '#99712F';
    title = 'Low internet connection';
    const pingTag =
      typeof lastLatencyMs === 'number' && lastLatencyMs > 0
        ? ` (${(lastLatencyMs / 1000).toFixed(1)}s ping)`
        : '';
    if (isSyncingQueue) {
      subtitle = `Slow network${pingTag} • Uploading ${pendingSyncCount} queued...`;
    } else if (pendingSyncCount > 0) {
      subtitle = `Weak signal${pingTag} • ${pendingSyncCount} ${pendingSyncCount === 1 ? 'change' : 'changes'} in queue`;
    } else {
      subtitle = `Weak signal${pingTag} — changes will auto-queue if dropped`;
    }
  } else {
    bgColor = '#39765A';
    title = bannerMode === 'hidden' && isSyncingQueue ? 'Syncing offline work' : 'Back online';
    if (isSyncingQueue || pendingSyncCount > 0) {
      subtitle = `Uploading ${pendingSyncCount} queued ${pendingSyncCount === 1 ? 'change' : 'changes'} to database...`;
    } else if (lastSyncedCount > 0) {
      subtitle = `Uploaded ${lastSyncedCount} offline ${lastSyncedCount === 1 ? 'change' : 'changes'} to database`;
    } else {
      subtitle = 'Internet connection restored';
    }
  }

  const canManualRetry = effectiveMode === 'offline' || effectiveMode === 'low';

  return (
    <Animated.View
      entering={SlideInUp.duration(240)}
      exiting={SlideOutUp.duration(200)}
      style={[
        styles.banner,
        {
          backgroundColor: bgColor,
          paddingTop: Math.max(insets.top, 6) + 4,
        },
      ]}
      accessibilityRole="alert"
      accessibilityLiveRegion="polite">
      <View style={styles.innerRow}>
        <View style={styles.leftGroup}>
          <Animated.View style={[styles.statusDot, dotStyle]} />
          <View style={styles.textCol}>
            <Text style={styles.titleText} numberOfLines={1}>
              {title}
            </Text>
            <Text style={styles.subtitleText} numberOfLines={1}>
              {subtitle}
            </Text>
          </View>
        </View>

        {canManualRetry ? (
          <Pressable
            onPress={() => {
              checkConnectionNow().catch(() => {});
            }}
            disabled={isChecking}
            hitSlop={8}
            style={({ pressed }) => [styles.actionPill, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel="Retry internet connection">
            {isChecking ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Text style={styles.actionText}>Retry</Text>
            )}
          </Pressable>
        ) : isSyncingQueue ? (
          <View style={styles.syncSpinnerWrap}>
            <ActivityIndicator size="small" color="#FFFFFF" />
          </View>
        ) : (
          <View style={styles.doneBadge}>
            <Text style={styles.doneBadgeText}>✓</Text>
          </View>
        )}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  banner: {
    width: '100%',
    paddingBottom: 9,
    paddingHorizontal: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(255, 255, 255, 0.24)',
    zIndex: 850,
  },
  innerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  leftGroup: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  statusDot: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
    backgroundColor: '#FFFFFF',
  },
  textCol: {
    flex: 1,
    gap: 1,
  },
  titleText: {
    color: '#FFFFFF',
    fontFamily: FontFamily.bold,
    fontSize: 13,
    includeFontPadding: false,
  },
  subtitleText: {
    color: 'rgba(255, 255, 255, 0.90)',
    fontFamily: FontFamily.medium,
    fontSize: 11,
    includeFontPadding: false,
  },
  actionPill: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.20)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.34)',
    minWidth: 56,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionText: {
    color: '#FFFFFF',
    fontFamily: FontFamily.bold,
    fontSize: 11.5,
    includeFontPadding: false,
  },
  syncSpinnerWrap: {
    paddingHorizontal: 6,
  },
  doneBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  doneBadgeText: {
    color: '#FFFFFF',
    fontFamily: FontFamily.extrabold,
    fontSize: 12,
  },
  pressed: {
    opacity: 0.78,
  },
});
