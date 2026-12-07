import { Image } from 'expo-image';
import { StyleSheet, Text, View } from 'react-native';

import { FontFamily } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

interface UserAvatarProps {
  name?: string | null;
  photo?: string | null;
  size?: number;
}

export function UserAvatar({ name, photo, size = 44 }: UserAvatarProps) {
  const theme = useTheme();

  const initials = (name || 'SK')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');

  if (photo) {
    const avatarKey = `avatar-${photo.length}-${photo.slice(-32)}`;
    return (
      <Image
        key={avatarKey}
        recyclingKey={avatarKey}
        cachePolicy="none"
        source={{ uri: photo }}
        style={[
          styles.image,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            borderColor: theme.border,
          },
        ]}
        contentFit="cover"
      />
    );
  }

  return (
    <View
      key={`initials-${initials || 'SK'}`}
      style={[
        styles.fallback,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: theme.primaryBg,
          borderColor: theme.primary,
        },
      ]}>
      <Text style={[styles.initials, { color: theme.primary, fontSize: Math.round(size * 0.36) }]}>
        {initials || 'SK'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  image: {
    borderWidth: 1,
  },
  fallback: {
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initials: {
    fontFamily: FontFamily.extrabold,
  },
});
