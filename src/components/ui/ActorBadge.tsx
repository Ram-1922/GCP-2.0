import { StyleSheet, Text, View } from 'react-native';

import { UserAvatar } from '@/components/menu/UserAvatar';
import { FontFamily, Radii } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/hooks/use-theme';
import { ActorSummary } from '@/types/checklist';

interface ActorBadgeProps {
  actor?: ActorSummary | null;
  prefix?: string;
  size?: 'xs' | 'sm';
  showShop?: boolean;
}

export function ActorBadge({
  actor,
  prefix,
  size = 'xs',
  showShop = false,
}: ActorBadgeProps) {
  const theme = useTheme();
  const { user } = useAuth();

  if (!actor || !actor.name) return null;

  const isSelf = Boolean(user && actor.id && user.id === actor.id);
  const avatarSize = size === 'sm' ? 22 : 18;
  const displayName = isSelf ? `${actor.name} (You)` : actor.name;
  const shopSuffix =
    showShop && actor.shopName && actor.shopName.trim().length > 0
      ? ` • ${actor.shopName.trim()}`
      : '';

  return (
    <View
      style={[
        styles.pill,
        size === 'sm' && styles.pillSm,
        {
          backgroundColor: theme.inputBg,
          borderColor: theme.border,
        },
      ]}>
      <UserAvatar name={actor.name} photo={actor.profilePhoto} size={avatarSize} />
      <Text
        style={[
          styles.text,
          size === 'sm' && styles.textSm,
          { color: theme.textSecondary },
        ]}
        numberOfLines={1}>
        {prefix ? `${prefix} ` : ''}
        <Text style={[styles.nameText, { color: theme.text }]}>{displayName}</Text>
        {shopSuffix}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 4,
    paddingLeft: 4,
    paddingRight: 10,
    borderRadius: Radii.chip,
    borderWidth: 1,
    alignSelf: 'flex-start',
    maxWidth: '100%',
  },
  pillSm: {
    paddingVertical: 5,
    paddingLeft: 5,
    paddingRight: 11,
    gap: 7,
  },
  text: {
    fontFamily: FontFamily.medium,
    fontSize: 11.5,
    flexShrink: 1,
    includeFontPadding: false,
  },
  textSm: {
    fontSize: 12.5,
  },
  nameText: {
    fontFamily: FontFamily.bold,
  },
});
