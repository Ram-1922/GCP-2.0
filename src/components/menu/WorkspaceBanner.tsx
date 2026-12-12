import { Pressable, StyleSheet, Text, View } from 'react-native';

import { UserAvatar } from '@/components/menu/UserAvatar';
import { FontFamily } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useResponsive } from '@/hooks/use-responsive';
import { useTheme } from '@/hooks/use-theme';

export function WorkspaceBanner() {
  const theme = useTheme();
  const { isTablet, horizontalPadding } = useResponsive();
  const {
    isViewingConnector,
    activeWorkspaceOwner,
    activePermissions,
    switchWorkspace,
    openMenu,
  } = useAuth();

  if (!isViewingConnector || !activeWorkspaceOwner) {
    return null;
  }

  const permTags: string[] = [];
  if (activePermissions.canDoAll) {
    permTags.push('Full Access');
  } else {
    if (activePermissions.canCreateChecklist) permTags.push('Create Lists');
    if (activePermissions.canAddItems) permTags.push('Add / Edit Items');
    if (activePermissions.canPurchase) permTags.push('Purchase Only');
    if (activePermissions.canViewHistory) permTags.push('View History');
  }

  return (
    <View
      style={[
        styles.banner,
        !isTablet && styles.bannerFlush,
        {
          backgroundColor: theme.accentBg,
          borderColor: theme.accent,
          paddingHorizontal: isTablet ? 12 : horizontalPadding,
        },
      ]}>
      <UserAvatar
        name={activeWorkspaceOwner.name}
        photo={activeWorkspaceOwner.profilePhoto}
        size={34}
      />
      <View style={styles.textCol}>
        <Text style={[styles.title, { color: theme.text }]} numberOfLines={1}>
          Viewing {activeWorkspaceOwner.name}
          {activeWorkspaceOwner.shopName ? ` (${activeWorkspaceOwner.shopName})` : ''}
        </Text>
        <Text style={[styles.sub, { color: theme.accent }]} numberOfLines={1}>
          {permTags.join(' • ') || 'Restricted'}
        </Text>
      </View>

      <View style={styles.actionsCol}>
        <Pressable
          onPress={() => switchWorkspace(null)}
          style={({ pressed }) => [
            styles.switchBtn,
            { backgroundColor: theme.card, borderColor: theme.border },
            pressed && styles.pressed,
          ]}>
          <Text style={[styles.switchBtnText, { color: theme.primary }]}>Own</Text>
        </Pressable>
        <Pressable
          onPress={openMenu}
          style={({ pressed }) => [
            styles.switchBtn,
            { backgroundColor: theme.card, borderColor: theme.border },
            pressed && styles.pressed,
          ]}>
          <Text style={[styles.switchBtnText, { color: theme.text }]}>Switch</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  bannerFlush: {
    borderRadius: 0,
    borderLeftWidth: 0,
    borderRightWidth: 0,
  },
  textCol: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontFamily: FontFamily.bold,
    fontSize: 13,
  },
  sub: {
    fontFamily: FontFamily.semibold,
    fontSize: 11,
  },
  actionsCol: {
    flexDirection: 'row',
    gap: 6,
  },
  switchBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  switchBtnText: {
    fontFamily: FontFamily.bold,
    fontSize: 11,
  },
  pressed: {
    opacity: 0.78,
  },
});
