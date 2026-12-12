import { Image, type ImageSource } from 'expo-image';
import { Tabs, useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FontFamily, IosShadow, Radii } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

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

function UniqueBottomDockBar({ state, navigation }: DockTabBarProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const routes = state?.routes ?? [];
  const visibleRoutes = routes.filter((route) => Boolean(TAB_CONFIG[route.name]));

  return (
    <View pointerEvents="box-none" style={styles.dockOuter}>
      <View
        style={[
          styles.dockCard,
          {
            backgroundColor: theme.tabBarBg,
          },
        ]}>
        <View
          style={[
            styles.dockInner,
            {
              paddingBottom: Math.max(insets.bottom, 12),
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
                  styles.tabItem,
                  {
                    backgroundColor: isFocused ? theme.tabBarActiveBg : theme.tabBarIdleBg,
                    borderColor: isFocused ? theme.tabBarActiveBorder : theme.tabBarIdleBorder,
                  },
                  pressed && styles.pressed,
                ]}
                accessibilityRole="tab"
                accessibilityState={{ selected: isFocused }}
                accessibilityLabel={cfg.label}>
                <View
                  style={[
                    styles.tabIconBadge,
                    isFocused ? styles.tabIconBadgeActive : styles.tabIconBadgeIdle,
                  ]}>
                  <Image source={cfg.icon} contentFit="contain" style={styles.tabIconImage} />
                </View>
                <Text
                  style={[
                    styles.tabLabel,
                    {
                      color: isFocused ? theme.tabBarActiveText : theme.tabBarText,
                      fontFamily: isFocused ? FontFamily.bold : FontFamily.medium,
                    },
                  ]}
                  numberOfLines={1}>
                  {cfg.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );
}

export default function AppTabs() {
  return (
    <Tabs
      screenOptions={{ headerShown: false }}
      tabBar={(props) => (
        <UniqueBottomDockBar {...(props as unknown as DockTabBarProps)} />
      )}>
      <Tabs.Screen name="index" options={{ title: 'Home' }} />
      <Tabs.Screen name="checklist" options={{ title: 'Checklist' }} />
      <Tabs.Screen name="history" options={{ title: 'History' }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  dockOuter: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
  },
  dockCard: {
    width: '100%',
    borderTopLeftRadius: 0,
    borderTopRightRadius: 0,
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
    borderTopWidth: 0,
    overflow: 'hidden',
    position: 'relative',
  },
  dockInner: {
    paddingTop: 10,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  tabItem: {
    flex: 1,
    height: 50,
    borderRadius: Radii.inner,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 8,
  },
  tabIconBadge: {
    width: 28,
    height: 28,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabIconBadgeActive: {
    backgroundColor: '#FFFFFF',
    borderColor: 'rgba(9, 9, 11, 0.14)',
  },
  tabIconBadgeIdle: {
    backgroundColor: 'rgba(255, 255, 255, 0.92)',
    borderColor: 'rgba(255, 255, 255, 0.96)',
  },
  tabIconImage: {
    width: 21,
    height: 21,
  },
  tabLabel: {
    fontSize: 13,
    includeFontPadding: false,
  },
  pressed: {
    opacity: 0.85,
  },
});
