import { Image } from 'expo-image';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { UserAvatar } from '@/components/menu/UserAvatar';
import { FontFamily, IosShadow, Radii } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/hooks/use-theme';

const BELL_ICON = require('@/assets/images/icons/bell.png');
const MENU_ICON = require('@/assets/images/icons/menu.png');

interface MenuButtonProps {
  variant?: 'hero' | 'surface';
}

export function MenuButton({ variant = 'surface' }: MenuButtonProps) {
  const theme = useTheme();
  const { user, pendingIncomingCount, openMenu, openMenuModal } = useAuth();

  const isHero = variant === 'hero';

  return (
    <View style={styles.row}>
      <Pressable
        onPress={() => openMenuModal('notifications')}
        style={({ pressed }) => [
          styles.bellButton,
          isHero && IosShadow,
          {
            backgroundColor: isHero ? 'rgba(255, 255, 255, 0.96)' : theme.card,
            borderColor:
              pendingIncomingCount > 0
                ? theme.secondary
                : isHero
                  ? '#FFFFFF'
                  : theme.border,
          },
          pressed && styles.pressed,
        ]}
        accessibilityRole="button"
        accessibilityLabel={`Notifications, ${pendingIncomingCount} pending`}>
        <Image source={BELL_ICON} contentFit="contain" style={styles.bellIcon} />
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
          isHero && IosShadow,
          {
            backgroundColor: isHero ? 'rgba(255, 255, 255, 0.96)' : theme.card,
            borderColor: isHero ? '#FFFFFF' : theme.border,
          },
          pressed && styles.pressed,
        ]}
        accessibilityRole="button"
        accessibilityLabel="Open account menu">
        <UserAvatar name={user?.name} photo={user?.profilePhoto} size={26} />
        <Text style={[styles.label, { color: isHero ? '#0F172A' : theme.text }]}>Menu</Text>
        <View
          style={[
            styles.menuIconWrap,
            { backgroundColor: isHero ? 'rgba(37, 99, 235, 0.12)' : theme.backgroundElement },
          ]}>
          <Image
            source={MENU_ICON}
            contentFit="contain"
            tintColor={isHero ? '#1D4ED8' : theme.text}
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
    gap: 8,
  },
  bellButton: {
    width: 38,
    height: 38,
    borderRadius: Radii.button,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  bellIcon: {
    width: 21,
    height: 21,
  },
  button: {
    height: 38,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingLeft: 6,
    paddingRight: 7,
    borderRadius: Radii.button,
    borderWidth: 1,
    position: 'relative',
  },
  label: {
    fontFamily: FontFamily.bold,
    fontSize: 12.5,
    includeFontPadding: false,
  },
  menuIconWrap: {
    width: 22,
    height: 22,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuIcon: {
    width: 14,
    height: 14,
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
