import { Image } from 'expo-image';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { UserAvatar } from '@/components/menu/UserAvatar';
import { ThemeToggleButton } from '@/components/ui/ThemeToggleButton';
import { FontFamily, IosShadow, Radii } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useTheme, useThemeMode } from '@/hooks/use-theme';

const BELL_ICON = require('@/assets/images/icons/bell.png');
const MENU_ICON = require('@/assets/images/icons/menu.png');

interface MenuButtonProps {
  variant?: 'hero' | 'surface';
}

export function MenuButton({ variant = 'surface' }: MenuButtonProps) {
  const theme = useTheme();
  const { isDark } = useThemeMode();
  const { user, pendingIncomingCount, openMenu, openMenuModal } = useAuth();

  const isHero = variant === 'hero';
  const pillBg = isHero
    ? isDark
      ? theme.backgroundElement
      : 'rgba(255, 255, 255, 0.96)'
    : theme.cardSolid;
  const pillBorder = isHero
    ? isDark
      ? 'rgba(255, 255, 255, 0.14)'
      : '#FFFFFF'
    : theme.border;
  const pillText = isHero ? (isDark ? theme.text : '#09090B') : theme.text;
  const menuWellBg = isHero
    ? isDark
      ? 'rgba(255, 255, 255, 0.10)'
      : 'rgba(9, 9, 11, 0.08)'
    : theme.backgroundElement;

  return (
    <View style={styles.row}>
      <ThemeToggleButton variant={variant} />

      <Pressable
        onPress={() => openMenuModal('notifications')}
        style={({ pressed }) => [
          styles.bellButton,
          isHero && !isDark && IosShadow,
          {
            backgroundColor: pillBg,
            borderColor: pendingIncomingCount > 0 ? theme.secondary : pillBorder,
          },
          pressed && styles.pressed,
        ]}
        accessibilityRole="button"
        accessibilityLabel={`Notifications, ${pendingIncomingCount} pending`}>
        <Image
          source={BELL_ICON}
          contentFit="contain"
          tintColor={isDark ? pillText : undefined}
          style={styles.bellIcon}
        />
        {pendingIncomingCount > 0 ? (
          <View style={[styles.badge, { backgroundColor: theme.danger }]}>
            <Text style={styles.badgeText}>{pendingIncomingCount}</Text>
          </View>
        ) : null}
      </Pressable>

      <Pressable
        onPress={openMenu}
        style={({ pressed }) => [
          styles.button,
          isHero && !isDark && IosShadow,
          {
            backgroundColor: pillBg,
            borderColor: pillBorder,
          },
          pressed && styles.pressed,
        ]}
        accessibilityRole="button"
        accessibilityLabel="Open account menu">
        <UserAvatar name={user?.name} photo={user?.profilePhoto} size={24} />
        <Text style={[styles.label, { color: pillText }]}>Menu</Text>
        <View style={[styles.menuIconWrap, { backgroundColor: menuWellBg }]}>
          <Image
            source={MENU_ICON}
            contentFit="contain"
            tintColor={pillText}
            style={styles.menuIcon}
          />
        </View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  bellButton: {
    width: 36,
    height: 36,
    borderRadius: Radii.button,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  bellIcon: {
    width: 20,
    height: 20,
  },
  button: {
    height: 36,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingLeft: 5,
    paddingRight: 6,
    borderRadius: Radii.button,
    borderWidth: 1,
    position: 'relative',
  },
  label: {
    fontFamily: FontFamily.bold,
    fontSize: 12,
    includeFontPadding: false,
  },
  menuIconWrap: {
    width: 21,
    height: 21,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuIcon: {
    width: 13,
    height: 13,
  },
  badge: {
    position: 'absolute',
    top: -5,
    right: -5,
    minWidth: 18,
    height: 18,
    borderRadius: 6,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    color: '#FFFFFF',
    fontFamily: FontFamily.extrabold,
    fontSize: 10,
  },
  pressed: {
    opacity: 0.82,
  },
});
