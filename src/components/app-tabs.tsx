import { Image, type ImageSource } from 'expo-image';
import { Tabs, useRouter } from 'expo-router';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FloatingDockColors, FontFamily } from '@/constants/theme';
import { useResponsive } from '@/hooks/use-responsive';
import { useThemeMode } from '@/hooks/use-theme';

interface DockRoute {
  key: string;
  name: string;
  params?: object;
}

interface DockTabBarProps {
  state: {
    index: number;
    routes: DockRoute[];
  };
  navigation?: {
    emit?: (event: {
      type: 'tabPress' | 'tabLongPress';
      target: string;
      canPreventDefault?: boolean;
    }) => { defaultPrevented?: boolean };
    navigate?: (name: string, params?: object) => void;
  };
}

interface TabConfig {
  label: string;
  href: '/' | '/checklist' | '/history';
  icon: ImageSource;
}

const TAB_CONFIG: Record<string, TabConfig> = {
  index: {
    label: 'Home',
    href: '/',
    icon: require('@/assets/images/icons/home.png'),
  },
  checklist: {
    label: 'Checklist',
    href: '/checklist',
    icon: require('@/assets/images/icons/checklist.png'),
  },
  history: {
    label: 'History',
    href: '/history',
    icon: require('@/assets/images/icons/history.png'),
  },
};

function FloatingDockBar({ state, navigation }: DockTabBarProps) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { isDark } = useThemeMode();
  const { isCompact, isNarrow } = useResponsive();
  const dock = isDark ? FloatingDockColors.dark : FloatingDockColors.light;

  const routes = state?.routes ?? [];
  const visibleRoutes = routes.filter((route) => Boolean(TAB_CONFIG[route.name]));

  const iconSize = isNarrow ? 17 : isCompact ? 18 : 21;
  const labelSize = isNarrow ? 11 : isCompact ? 11.5 : 12.5;

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.dockOuter,
        {
          bottom: Math.max(insets.bottom, 12),
          left: isCompact ? 10 : 14,
          right: isCompact ? 10 : 14,
        },
      ]}>
      <View
        style={[
          styles.dockPill,
          dockShadow,
          {
            height: isCompact ? 56 : 60,
            borderRadius: isCompact ? 28 : 30,
            paddingHorizontal: isCompact ? 5 : 7,
            gap: isCompact ? 3 : 6,
            backgroundColor: dock.background,
            borderColor: dock.border,
            shadowColor: dock.shadow,
          },
        ]}>
        {visibleRoutes.map((route) => {
          const routeIndex = routes.findIndex((r) => r.key === route.key);
          const isFocused = state.index === routeIndex;
          const cfg = TAB_CONFIG[route.name];

          const onPress = () => {
            const event = navigation?.emit?.({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });
            if (!isFocused && !event?.defaultPrevented) {
              if (navigation?.navigate) {
                navigation.navigate(route.name, route.params);
              } else {
                router.navigate(cfg.href);
              }
            }
          };

          const onLongPress = () => {
            navigation?.emit?.({
              type: 'tabLongPress',
              target: route.key,
            });
          };

          return (
            <Pressable
              key={route.key}
              onPress={onPress}
              onLongPress={onLongPress}
              style={({ pressed }) => [
                styles.tabButton,
                {
                  height: isCompact ? 44 : 46,
                  borderRadius: isCompact ? 22 : 23,
                  paddingHorizontal: isNarrow ? 4 : isCompact ? 5 : 9,
                  gap: isNarrow ? 4 : isCompact ? 5 : 7,
                },
                isFocused && {
                  backgroundColor: dock.activePillBg,
                  borderColor: dock.activePillBorder,
                  borderWidth: 1,
                },
                pressed && styles.pressed,
              ]}
              accessibilityRole="tab"
              accessibilityState={{ selected: isFocused }}
              accessibilityLabel={cfg.label}>
              <Image
                source={cfg.icon}
                contentFit="contain"
                style={[
                  { width: iconSize, height: iconSize },
                  !isFocused && styles.tabIconInactive,
                ]}
              />
              <Text
                style={[
                  styles.tabLabel,
                  {
                    fontSize: labelSize,
                    color: isFocused ? dock.activeText : dock.inactiveText,
                    fontFamily: isFocused ? FontFamily.bold : FontFamily.semibold,
                  },
                ]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.8}>
                {cfg.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export default function AppTabs() {
  return (
    <Tabs
      screenOptions={{ headerShown: false }}
      tabBar={(props) => (
        <FloatingDockBar {...(props as unknown as DockTabBarProps)} />
      )}>
      <Tabs.Screen name="index" options={{ title: 'Home' }} />
      <Tabs.Screen name="checklist" options={{ title: 'Checklist' }} />
      <Tabs.Screen name="history" options={{ title: 'History' }} />
    </Tabs>
  );
}

const dockShadow = Platform.select({
  ios: {
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.14,
    shadowRadius: 18,
  },
  android: {
    elevation: 6,
  },
  default: {
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.14,
    shadowRadius: 18,
  },
});

const styles = StyleSheet.create({
  dockOuter: {
    position: 'absolute',
  },
  dockPill: {
    width: '100%',
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  tabButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabIconInactive: {
    opacity: 0.78,
    transform: [{ scale: 0.94 }],
  },
  tabLabel: {
    includeFontPadding: false,
    flexShrink: 1,
  },
  pressed: {
    opacity: 0.84,
  },
});
