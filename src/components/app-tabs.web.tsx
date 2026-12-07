import { Image, type ImageSource } from 'expo-image';
import {
  Tabs,
  TabList,
  TabTrigger,
  TabSlot,
  TabTriggerSlotProps,
  TabListProps,
} from 'expo-router/ui';
import { ImageBackground, Pressable, StyleSheet, Text, View } from 'react-native';

import { Colors, FontFamily, IosShadow, MaxContentWidth, Radii, Spacing } from '@/constants/theme';
import { useAppTheme } from '@/context/ThemeContext';

import { MenuButton } from './menu/MenuButton';

const APP_LOGO = require('@/assets/images/app-logo.png');
const HOME_HEADER_BG = require('@/assets/images/home-header-bg.png');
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
  return (
    <Pressable {...props} style={({ pressed }) => pressed && styles.pressed}>
      <View
        style={[
          styles.tabButtonView,
          isFocused ? styles.tabButtonActive : styles.tabButtonIdle,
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
              color: isFocused ? '#FFFFFF' : 'rgba(226, 232, 240, 0.90)',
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
  const { colorScheme } = useAppTheme();
  const colors = Colors[colorScheme];

  return (
    <View {...props} style={styles.tabListContainer}>
      <ImageBackground
        source={HOME_HEADER_BG}
        resizeMode="cover"
        style={[
          styles.innerContainer,
          IosShadow,
          {
            backgroundColor: colors.tabBarBg,
            borderColor: 'rgba(103, 232, 249, 0.36)',
          },
        ]}
        imageStyle={styles.innerBgImage}>
        <View
          pointerEvents="none"
          style={[
            styles.scrim,
            {
              backgroundColor:
                colorScheme === 'dark' ? 'rgba(6, 15, 42, 0.50)' : 'rgba(7, 24, 68, 0.24)',
            },
          ]}
        />
        <View style={styles.brandGroup}>
          <View style={styles.brandBadge}>
            <Image source={APP_LOGO} style={styles.brandLogo} contentFit="contain" />
          </View>
          <Text style={[styles.brandText, { color: '#FFFFFF' }]}>SK Store</Text>
        </View>

        <View style={styles.tabsGroup}>
          {props.children}
          <MenuButton variant="hero" />
        </View>
      </ImageBackground>
    </View>
  );
}

const styles = StyleSheet.create({
  tabListContainer: {
    position: 'absolute',
    width: '100%',
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.two + 4,
    justifyContent: 'center',
    alignItems: 'center',
    flexDirection: 'row',
    zIndex: 10,
  },
  innerContainer: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: Radii.card,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexGrow: 1,
    gap: Spacing.two,
    maxWidth: MaxContentWidth,
    overflow: 'hidden',
    position: 'relative',
  },
  innerBgImage: {
    borderRadius: Radii.card,
  },
  scrim: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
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
  tabButtonActive: {
    backgroundColor: 'rgba(8, 145, 178, 0.42)',
    borderColor: 'rgba(103, 232, 249, 0.72)',
  },
  tabButtonIdle: {
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderColor: 'rgba(255, 255, 255, 0.22)',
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
    borderColor: '#67E8F9',
  },
  tabIconBadgeIdle: {
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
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
