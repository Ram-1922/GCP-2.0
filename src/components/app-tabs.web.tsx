import { Image, type ImageSource } from 'expo-image';
import {
  Tabs,
  TabList,
  TabTrigger,
  TabSlot,
  TabTriggerSlotProps,
  TabListProps,
} from 'expo-router/ui';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { FloatingDockColors, FontFamily, Spacing } from '@/constants/theme';
import { useTheme, useThemeMode } from '@/hooks/use-theme';

import { MenuButton } from './menu/MenuButton';

const APP_LOGO = require('@/assets/images/app-logo.png');
const HOME_ICON = require('@/assets/images/icons/home.png');
const CHECKLIST_ICON = require('@/assets/images/icons/checklist.png');
const HISTORY_ICON = require('@/assets/images/icons/history.png');

export default function AppTabs() {
  return (
    <Tabs>
      <TabSlot style={{ height: '100%' }} />
      <TabList asChild>
        <CustomTabList>
          <TabTrigger name="home" href="/" asChild>
            <TabButton icon={HOME_ICON}>Home</TabButton>
          </TabTrigger>
          <TabTrigger name="checklist" href="/checklist" asChild>
            <TabButton icon={CHECKLIST_ICON}>Checklist</TabButton>
          </TabTrigger>
          <TabTrigger name="history" href="/history" asChild>
            <TabButton icon={HISTORY_ICON}>History</TabButton>
          </TabTrigger>
        </CustomTabList>
      </TabList>
    </Tabs>
  );
}

export function TabButton({
  children,
  isFocused,
  icon,
  ref: _ref,
  ...props
}: TabTriggerSlotProps & { icon?: ImageSource }) {
  const { isDark } = useThemeMode();
  const dock = isDark ? FloatingDockColors.dark : FloatingDockColors.light;

  return (
    <Pressable {...props} style={({ pressed }) => pressed && styles.pressed}>
      <View
        style={[
          styles.tabButtonView,
          isFocused && {
            backgroundColor: dock.activePillBg,
            borderColor: dock.activePillBorder,
            borderWidth: 1,
          },
        ]}>
        {icon ? (
          <Image
            source={icon}
            contentFit="contain"
            style={[
              styles.tabIconImage,
              !isFocused && styles.tabIconInactive,
            ]}
          />
        ) : null}
        <Text
          style={[
            styles.tabButtonText,
            {
              color: isFocused ? dock.activeText : dock.inactiveText,
              fontFamily: isFocused ? FontFamily.bold : FontFamily.semibold,
            },
          ]}>
          {children}
        </Text>
      </View>
    </Pressable>
  );
}

export function CustomTabList(props: TabListProps) {
  const theme = useTheme();
  const { isDark } = useThemeMode();
  const dock = isDark ? FloatingDockColors.dark : FloatingDockColors.light;

  return (
    <View {...props} style={styles.tabListContainer}>
      <View
        style={[
          styles.innerContainer,
          {
            backgroundColor: dock.background,
            borderBottomColor: dock.border,
          },
        ]}>
        <View style={styles.brandGroup}>
          <View style={[styles.brandBadge, { borderColor: theme.border, borderWidth: 1 }]}>
            <Image source={APP_LOGO} style={styles.brandLogo} contentFit="contain" />
          </View>
          <Text style={[styles.brandText, { color: theme.text }]}>GCP-2.0</Text>
        </View>

        <View style={styles.tabsGroup}>
          {props.children}
          <MenuButton variant="surface" />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  tabListContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    width: '100%',
    flexDirection: 'row',
    zIndex: 10,
  },
  innerContainer: {
    width: '100%',
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderBottomWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexGrow: 1,
    gap: Spacing.two,
    overflow: 'hidden',
    position: 'relative',
  },
  brandGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  brandBadge: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandLogo: {
    width: 24,
    height: 24,
  },
  brandText: {
    fontFamily: FontFamily.extrabold,
    fontSize: 15,
  },
  tabsGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  pressed: {
    opacity: 0.78,
  },
  tabButtonView: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  tabIconImage: {
    width: 19,
    height: 19,
  },
  tabIconInactive: {
    opacity: 0.72,
  },
  tabButtonText: {
    fontSize: 13,
  },
});
