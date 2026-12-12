import {
  Alert,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated, { FadeIn, SlideInRight } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { UserAvatar } from '@/components/menu/UserAvatar';
import { Icon3D } from '@/components/ui/Icon3D';
import { ThemeToggleButton } from '@/components/ui/ThemeToggleButton';
import { FontFamily, IosShadow, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useResponsive } from '@/hooks/use-responsive';
import { useTheme, useThemeMode } from '@/hooks/use-theme';
import { ConnectionPermissions } from '@/types/checklist';

function describePermissions(perms: ConnectionPermissions): string {
  if (perms.canDoAll) return 'Full Access';
  const parts: string[] = [];
  if (perms.canCreateChecklist) parts.push('Create');
  if (perms.canAddItems) parts.push('Add Items');
  if (perms.canPurchase) parts.push('Purchase');
  if (perms.canViewHistory) parts.push('History');
  return parts.length > 0 ? parts.join(' • ') : 'View Only';
}

export function MenuDrawerModal() {
  const theme = useTheme();
  const { isDark, setPreference } = useThemeMode();
  const safeAreaInsets = useSafeAreaInsets();
  const { isCompact, isTablet } = useResponsive();
  const {
    user,
    accessibleWorkspaces,
    pendingIncomingCount,
    activeWorkspaceOwnerId,
    isMenuOpen,
    closeMenu,
    openMenuModal,
    switchWorkspace,
    signOut,
  } = useAuth();

  if (!user) return null;

  const handleSignOut = () => {
    if (Platform.OS === 'web') {
      signOut();
      return;
    }
    Alert.alert('Sign Out', 'Are you sure you want to sign out of your account?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign Out',
        style: 'destructive',
        onPress: () => {
          signOut();
        },
      },
    ]);
  };

  return (
    <Modal visible={isMenuOpen} transparent animationType="none" onRequestClose={closeMenu}>
      <View style={styles.root}>
        <Animated.View entering={FadeIn.duration(200)} style={styles.backdropOverlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={closeMenu} />
        </Animated.View>

        <Animated.View
          entering={SlideInRight.duration(260)}
          style={[
            styles.sidebar,
            IosShadow,
            {
              width: isTablet ? 360 : isCompact ? '85%' : '78%',
              maxWidth: 390,
              backgroundColor: theme.cardSolid,
              borderLeftColor: theme.border,
              paddingTop: Math.max(safeAreaInsets.top + 10, 24),
              paddingBottom: Math.max(safeAreaInsets.bottom + 14, 24),
            },
          ]}>
          <View style={[styles.sheetHeader, { borderBottomColor: theme.border }]}>
            <Text style={[styles.sheetTitle, { color: theme.text }]}>Account & Menu</Text>
            <Pressable
              onPress={closeMenu}
              style={({ pressed }) => [styles.closeBtn, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel="Close menu">
              <Icon3D name="close" size="sm" tone="stone" />
            </Pressable>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollContent}>
            {/* User Identity Card */}
            <View
              style={[
                styles.profileCard,
                { backgroundColor: theme.inputBg, borderColor: theme.border },
              ]}>
              <UserAvatar name={user.name} photo={user.profilePhoto} size={48} />
              <View style={styles.profileInfo}>
                <Text style={[styles.profileName, { color: theme.text }]} numberOfLines={1}>
                  {user.name}
                </Text>
                {user.shopName ? (
                  <Text style={[styles.profileShop, { color: theme.primary }]} numberOfLines={1}>
                    {user.shopName}
                  </Text>
                ) : null}
                <View style={styles.badgeRow}>
                  <View style={[styles.codeBadge, { backgroundColor: theme.primaryBg }]}>
                    <Text style={[styles.codeText, { color: theme.primary }]} selectable>
                      ID: {user.userCode}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.codeBadge,
                      {
                        backgroundColor: user.emailVerified ? theme.successBg : theme.warningBg,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.codeText,
                        { color: user.emailVerified ? theme.success : theme.warning },
                      ]}>
                      {user.emailVerified ? '✓ Verified' : 'Unverified'}
                    </Text>
                  </View>
                </View>
                <Text style={[styles.profileMeta, { color: theme.textSecondary }]} numberOfLines={1}>
                  {user.email}
                </Text>
              </View>
            </View>

            {/* Workspace Tab Switching (Own vs Connectors) */}
            <View style={styles.sectionBlock}>
              <Text style={[styles.sectionLabel, { color: theme.textSecondary }]}>
                Workspace (Own / Connectors)
              </Text>
              <View
                style={[
                  styles.workspaceTabsBox,
                  { backgroundColor: theme.inputBg, borderColor: theme.border },
                ]}>
                <Pressable
                  onPress={() => switchWorkspace(null)}
                  style={({ pressed }) => [
                    styles.workspaceTab,
                    !activeWorkspaceOwnerId && {
                      backgroundColor: theme.card,
                      borderColor: theme.primary,
                      borderWidth: 1,
                    },
                    pressed && styles.pressed,
                  ]}>
                  <Text
                    style={[
                      styles.workspaceTabTitle,
                      {
                        color: !activeWorkspaceOwnerId ? theme.primary : theme.text,
                      },
                    ]}>
                    Own Checklists
                  </Text>
                  <Text style={[styles.workspaceTabSub, { color: theme.textSecondary }]}>
                    Full access to your store lists
                  </Text>
                </Pressable>

                {accessibleWorkspaces.map((conn) => {
                  const owner = conn.recipient;
                  const isSelected = activeWorkspaceOwnerId === owner.id;
                  return (
                    <Pressable
                      key={conn.id}
                      onPress={() => switchWorkspace(owner.id)}
                      style={({ pressed }) => [
                        styles.workspaceTab,
                        isSelected && {
                          backgroundColor: theme.card,
                          borderColor: theme.primary,
                          borderWidth: 1,
                        },
                        pressed && styles.pressed,
                      ]}>
                      <View style={styles.workspaceTabHeader}>
                        <UserAvatar name={owner.name} photo={owner.profilePhoto} size={26} />
                        <View style={styles.workspaceTabTextCol}>
                          <Text
                            style={[
                              styles.workspaceTabTitle,
                              { color: isSelected ? theme.primary : theme.text },
                            ]}
                            numberOfLines={1}>
                            {owner.name}
                            {owner.shopName ? ` • ${owner.shopName}` : ''}
                          </Text>
                          <Text
                            style={[styles.workspaceTabSub, { color: theme.textSecondary }]}
                            numberOfLines={1}>
                            {owner.userCode} • {describePermissions(conn.permissions)}
                          </Text>
                        </View>
                      </View>
                    </Pressable>
                  );
                })}

                {accessibleWorkspaces.length === 0 ? (
                  <Text style={[styles.noConnectorsText, { color: theme.textSecondary }]}>
                    No connected workspaces yet.
                  </Text>
                ) : null}
              </View>
            </View>

            {/* Edit Profile (now holds Name, Shop Name, Photo, Email, Phone) */}
            <Pressable
              onPress={() => openMenuModal('edit-profile')}
              style={({ pressed }) => [
                styles.menuRow,
                { backgroundColor: theme.inputBg, borderColor: theme.border },
                pressed && styles.pressed,
              ]}>
              <Icon3D name="user" size="md" tone="plum" />
              <View style={styles.menuRowTextCol}>
                <Text style={[styles.menuRowTitle, { color: theme.text }]}>Edit Profile</Text>
                <Text style={[styles.menuRowSub, { color: theme.textSecondary }]}>
                  Name, shop name, photo, email & phone
                </Text>
              </View>
              <Text style={[styles.chevron, { color: theme.textSecondary }]}>›</Text>
            </Pressable>

            {/* Email Verification (Separate option next to Edit Profile) */}
            <Pressable
              onPress={() => openMenuModal('email-verification')}
              style={({ pressed }) => [
                styles.menuRow,
                { backgroundColor: theme.inputBg, borderColor: theme.border },
                pressed && styles.pressed,
              ]}>
              <Icon3D name="email" size="md" tone="slate" />
              <View style={styles.menuRowTextCol}>
                <View style={styles.titleWithBadge}>
                  <Text style={[styles.menuRowTitle, { color: theme.text }]}>
                    Email Verification
                  </Text>
                  <View
                    style={[
                      styles.statusMiniPill,
                      {
                        backgroundColor: user.emailVerified ? theme.successBg : theme.warningBg,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.statusMiniText,
                        { color: user.emailVerified ? theme.success : theme.warning },
                      ]}>
                      {user.emailVerified ? 'Verified' : 'Verify'}
                    </Text>
                  </View>
                </View>
                <Text style={[styles.menuRowSub, { color: theme.textSecondary }]}>
                  Verify your email via OTP
                </Text>
              </View>
              <Text style={[styles.chevron, { color: theme.textSecondary }]}>›</Text>
            </Pressable>

            {/* Connections & Permissions */}
            <Pressable
              onPress={() => openMenuModal('connections')}
              style={({ pressed }) => [
                styles.menuRow,
                { backgroundColor: theme.inputBg, borderColor: theme.border },
                pressed && styles.pressed,
              ]}>
              <Icon3D name="connections" size="md" tone="terracotta" />
              <View style={styles.menuRowTextCol}>
                <View style={styles.titleWithBadge}>
                  <Text style={[styles.menuRowTitle, { color: theme.text }]}>Connections</Text>
                  {pendingIncomingCount > 0 ? (
                    <View style={[styles.pendingPill, { backgroundColor: theme.danger }]}>
                      <Text style={styles.pendingPillText}>{pendingIncomingCount} new</Text>
                    </View>
                  ) : null}
                </View>
                <Text style={[styles.menuRowSub, { color: theme.textSecondary }]}>
                  Invite users & update permissions
                </Text>
              </View>
              <Text style={[styles.chevron, { color: theme.textSecondary }]}>›</Text>
            </Pressable>

            {/* Quick Theme Switcher */}
            <Pressable
              onPress={() => setPreference(isDark ? 'light' : 'dark')}
              style={({ pressed }) => [
                styles.menuRow,
                { backgroundColor: theme.inputBg, borderColor: theme.border },
                pressed && styles.pressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel={`Switch to ${isDark ? 'Light' : 'Dark'} theme`}>
              <ThemeToggleButton variant="surface" />
              <View style={styles.menuRowTextCol}>
                <Text style={[styles.menuRowTitle, { color: theme.text }]}>
                  Theme: {isDark ? 'Dark (Black & White)' : 'Light (White & Black)'}
                </Text>
                <Text style={[styles.menuRowSub, { color: theme.textSecondary }]}>
                  Tap to switch to {isDark ? 'Light' : 'Dark'} mode
                </Text>
              </View>
              <Text style={[styles.chevron, { color: theme.textSecondary }]}>⇄</Text>
            </Pressable>

            {/* Settings */}
            <Pressable
              onPress={() => openMenuModal('settings')}
              style={({ pressed }) => [
                styles.menuRow,
                { backgroundColor: theme.inputBg, borderColor: theme.border },
                pressed && styles.pressed,
              ]}>
              <Icon3D name="settings" size="md" tone="stone" />
              <View style={styles.menuRowTextCol}>
                <Text style={[styles.menuRowTitle, { color: theme.text }]}>Settings</Text>
                <Text style={[styles.menuRowSub, { color: theme.textSecondary }]}>
                  App preferences
                </Text>
              </View>
              <Text style={[styles.chevron, { color: theme.textSecondary }]}>›</Text>
            </Pressable>

            {/* Sign Out right below Settings */}
            <Pressable
              onPress={handleSignOut}
              style={({ pressed }) => [
                styles.signOutRow,
                { backgroundColor: theme.dangerBg, borderColor: theme.danger },
                pressed && styles.pressed,
              ]}>
              <Icon3D name="signout" size="md" tone="crimson" />
              <View style={styles.menuRowTextCol}>
                <Text style={[styles.signOutTitle, { color: theme.danger }]}>Sign Out</Text>
                <Text style={[styles.menuRowSub, { color: theme.textSecondary }]}>
                  Log out of {user.userCode}
                </Text>
              </View>
            </Pressable>
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  backdropOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(15, 23, 42, 0.42)',
  },
  sidebar: {
    width: '75%',
    height: '100%',
    borderLeftWidth: 1,
    paddingHorizontal: Spacing.three,
    gap: 12,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  sheetTitle: {
    fontFamily: FontFamily.extrabold,
    fontSize: 18,
    letterSpacing: -0.3,
  },
  closeBtn: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    gap: 10,
    paddingBottom: 14,
  },
  profileCard: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  profileInfo: {
    flex: 1,
    gap: 3,
  },
  profileName: {
    fontFamily: FontFamily.extrabold,
    fontSize: 15,
  },
  profileShop: {
    fontFamily: FontFamily.bold,
    fontSize: 12,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 5,
    marginVertical: 2,
  },
  codeBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  codeText: {
    fontFamily: FontFamily.bold,
    fontSize: 10,
  },
  profileMeta: {
    fontFamily: FontFamily.regular,
    fontSize: 11,
  },
  sectionBlock: {
    gap: 6,
  },
  sectionLabel: {
    fontFamily: FontFamily.bold,
    fontSize: 10,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  workspaceTabsBox: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 7,
    gap: 6,
  },
  workspaceTab: {
    borderRadius: 9,
    paddingHorizontal: 10,
    paddingVertical: 9,
    gap: 2,
  },
  workspaceTabHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  workspaceTabTextCol: {
    flex: 1,
    gap: 1,
  },
  workspaceTabTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 13,
  },
  workspaceTabSub: {
    fontFamily: FontFamily.regular,
    fontSize: 11,
  },
  noConnectorsText: {
    fontFamily: FontFamily.regular,
    fontSize: 11,
    paddingHorizontal: 6,
    paddingVertical: 3,
  },
  menuRow: {
    borderRadius: 11,
    borderWidth: 1,
    padding: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  signOutRow: {
    borderRadius: 11,
    borderWidth: 1,
    padding: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 2,
  },
  menuRowTextCol: {
    flex: 1,
    gap: 1,
  },
  titleWithBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  menuRowTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 14,
  },
  signOutTitle: {
    fontFamily: FontFamily.extrabold,
    fontSize: 14,
  },
  menuRowSub: {
    fontFamily: FontFamily.regular,
    fontSize: 11,
  },
  statusMiniPill: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  statusMiniText: {
    fontFamily: FontFamily.bold,
    fontSize: 9,
  },
  pendingPill: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  pendingPillText: {
    color: '#FFFFFF',
    fontFamily: FontFamily.extrabold,
    fontSize: 9,
  },
  chevron: {
    fontSize: 20,
    fontFamily: FontFamily.bold,
  },
  pressed: {
    opacity: 0.78,
  },
});
