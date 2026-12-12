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

import { FontFamily, IosShadow, Radii, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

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
  const theme = useTheme();

  return (
    <Pressable {...props} style={({ pressed }) => pressed && styles.pressed}>
      <View
        style={[
          styles.tabButtonView,
          {
            backgroundColor: isFocused ? theme.tabBarActiveBg : theme.tabBarIdleBg,
            borderColor: isFocused ? theme.tabBarActiveBorder : theme.tabBarIdleBorder,
          },
        ]}>
        {icon ? (
          <View
            style={[
              styles.tabIconBadge,
              isFocused ? styles.tabIconBadgeActive : styles.tabIconBadgeIdle,
            ]}>
            <Image source={icon} contentFit="contain" style={styles.tabIconImage} />
          </View>
        ) : null}
        <Text
          style={[
            styles.tabButtonText,
            {
              color: isFocused ? theme.tabBarActiveText : theme.tabBarText,
              fontFamily: isFocused ? FontFamily.bold : FontFamily.medium,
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

  return (
    <View {...props} style={styles.tabListContainer}>
      <View
        style={[
          styles.innerContainer,
          IosShadow,
          {
            backgroundColor: theme.tabBarBg,
            borderBottomColor: theme.tabBarBorder,
          },
        ]}>
        <View style={styles.brandGroup}>
          <View style={styles.brandBadge}>
            <Image source={APP_LOGO} style={styles.brandLogo} contentFit="contain" />
          </View>
          <Text style={[styles.brandText, { color: '#FFFFFF' }]}>GCP-2.0</Text>
        </View>

        <View style={styles.tabsGroup}>
          {props.children}
          <MenuButton variant="hero" />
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
    paddingHorizontal: 0,
    paddingTop: 0,
    flexDirection: 'row',
    zIndex: 10,
  },
  innerContainer: {
    width: '100%',
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 0,
    borderWidth: 0,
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
    borderRadius: 7,
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandLogo: {
    width: 26,
    height: 26,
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
    opacity: 0.75,
  },
  tabButtonView: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: Radii.button,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  tabIconBadge: {
    width: 24,
    height: 24,
    borderRadius: 7,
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
    width: 18,
    height: 18,
  },
  tabButtonText: {
    fontSize: 13,
  },
});
