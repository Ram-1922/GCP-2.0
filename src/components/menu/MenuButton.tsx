import { Image } from 'expo-image';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { UserAvatar } from '@/components/menu/UserAvatar';
import { ThemeToggleButton } from '@/components/ui/ThemeToggleButton';
import { FontFamily, IosShadow } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useTheme, useThemeMode } from '@/hooks/use-theme';

const BELL_ICON = require('@/assets/images/icons/bell.png');

interface MenuButtonProps {
  variant?: 'hero' | 'surface';
  showProfile?: boolean;
}

export function MenuButton({ variant = 'surface', showProfile = true }: MenuButtonProps) {
  const theme = useTheme();
  const { isDark } = useThemeMode();
  const { user, pendingIncomingCount, openMenu, openMenuModal } = useAuth();

  const isHero = variant === 'hero';
  const pillBg = isHero
    ? isDark
      ? 'rgba(22, 35, 52, 0.88)'
      : 'rgba(255, 255, 255, 0.88)'
    : theme.cardSolid;
  const pillBorder = isHero
    ? isDark
      ? 'rgba(140, 204, 235, 0.28)'
      : 'rgba(65, 107, 137, 0.18)'
    : theme.border;

  return (
    <View style={styles.row}>
      <ThemeToggleButton variant={variant} />

      <Pressable
        onPress={() => openMenuModal('notifications')}
        style={({ pressed }) => [
          styles.circleButton,
          !isDark && IosShadow,
          {
            backgroundColor: pillBg,
            borderColor: pendingIncomingCount > 0 ? theme.warningSoft : pillBorder,
          },
          pressed && styles.pressed,
        ]}
        accessibilityRole="button"
        accessibilityLabel={`Notifications, ${pendingIncomingCount} pending`}>
        <Image
          source={BELL_ICON}
          contentFit="contain"
          style={styles.bellIcon}
        />
        {pendingIncomingCount > 0 ? (
          <View style={[styles.badge, { backgroundColor: theme.dangerBtnBg }]}>
            <Text style={styles.badgeText}>{pendingIncomingCount}</Text>
          </View>
        ) : null}
      </Pressable>

      {showProfile ? (
        <Pressable
          onPress={openMenu}
          hitSlop={6}
          style={({ pressed }) => [
            styles.profileButton,
            !isDark && IosShadow,
            {
              backgroundColor: pillBg,
              borderColor: pillBorder,
            },
            pressed && styles.pressed,
          ]}
          accessibilityRole="button"
          accessibilityLabel="Open account menu">
          <UserAvatar name={user?.name} photo={user?.profilePhoto} size={32} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  circleButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  profileButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  bellIcon: {
    width: 18,
    height: 18,
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 17,
    height: 17,
    borderRadius: 8.5,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    color: '#FFFFFF',
    fontFamily: FontFamily.extrabold,
    fontSize: 9.5,
  },
  pressed: {
    opacity: 0.82,
  },
});
