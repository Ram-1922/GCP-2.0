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
import { FontFamily, IosShadow, Radii, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useResponsive } from '@/hooks/use-responsive';
import { useTheme, useThemeMode } from '@/hooks/use-theme';

export function MenuDrawerModal() {
  const theme = useTheme();
  const { isDark, setPreference } = useThemeMode();
  const safeAreaInsets = useSafeAreaInsets();
  const { isCompact, isTablet } = useResponsive();
  const {
    user,
    connectedMembers,
    pendingIncomingCount,
    isMenuOpen,
    closeMenu,
    openMenuModal,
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
        <Animated.View
          entering={FadeIn.duration(200)}
          style={[styles.backdropOverlay, { backgroundColor: theme.modalBackdrop }]}>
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
              backgroundColor: theme.drawerBg,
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
                IosShadow,
                { backgroundColor: theme.cardSolid, borderColor: theme.border },
              ]}>
              <UserAvatar name={user.name} photo={user.profilePhoto} size={48} />
              <View style={styles.profileInfo}>
                <Text style={[styles.profileName, { color: theme.text }]} numberOfLines={1}>
                  {user.name}
                </Text>
                {user.shopName ? (
                  <Text style={[styles.profileShop, { color: theme.deepSlate }]} numberOfLines={1}>
                    {user.shopName}
                  </Text>
                ) : null}
                <View style={styles.badgeRow}>
                  <View style={[styles.codeBadge, { backgroundColor: theme.primaryBg }]}>
                    <Text style={[styles.codeText, { color: theme.deepSlate }]} selectable>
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

            {/* Edit Profile */}
            <Pressable
              onPress={() => openMenuModal('edit-profile')}
              style={({ pressed }) => [
                styles.menuRow,
                { backgroundColor: theme.cardSolid, borderColor: theme.border },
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

            {/* Email Verification */}
            <Pressable
              onPress={() => openMenuModal('email-verification')}
              style={({ pressed }) => [
                styles.menuRow,
                { backgroundColor: theme.cardSolid, borderColor: theme.border },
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

            {/* Connections (ID-only contacts list) */}
            <Pressable
              onPress={() => openMenuModal('connections')}
              style={({ pressed }) => [
                styles.menuRow,
                { backgroundColor: theme.cardSolid, borderColor: theme.border },
                pressed && styles.pressed,
              ]}>
              <Icon3D name="connections" size="md" tone="terracotta" />
              <View style={styles.menuRowTextCol}>
                <View style={styles.titleWithBadge}>
                  <Text style={[styles.menuRowTitle, { color: theme.text }]}>Connections</Text>
                  {connectedMembers.length > 0 ? (
                    <View style={[styles.statusMiniPill, { backgroundColor: theme.primaryBg }]}>
                      <Text style={[styles.statusMiniText, { color: theme.deepSlate }]}>
                        {connectedMembers.length}
                      </Text>
                    </View>
                  ) : null}
                  {pendingIncomingCount > 0 ? (
                    <View style={[styles.pendingPill, { backgroundColor: theme.dangerBtnBg }]}>
                      <Text style={styles.pendingPillText}>{pendingIncomingCount} new</Text>
                    </View>
                  ) : null}
                </View>
                <Text style={[styles.menuRowSub, { color: theme.textSecondary }]}>
                  Add by User ID & manage connected members
                </Text>
              </View>
              <Text style={[styles.chevron, { color: theme.textSecondary }]}>›</Text>
            </Pressable>

            {/* Quick Theme Switcher */}
            <Pressable
              onPress={() => setPreference(isDark ? 'light' : 'dark')}
              style={({ pressed }) => [
                styles.menuRow,
                { backgroundColor: theme.cardSolid, borderColor: theme.border },
                pressed && styles.pressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel={`Switch to ${isDark ? 'Light' : 'Dark'} theme`}>
              <ThemeToggleButton variant="surface" />
              <View style={styles.menuRowTextCol}>
                <Text style={[styles.menuRowTitle, { color: theme.text }]}>
                  Theme: {isDark ? 'Dark (Deep Slate)' : 'Light (Sky Blue × Mist)'}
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
                { backgroundColor: theme.cardSolid, borderColor: theme.border },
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
                { backgroundColor: theme.dangerBg, borderColor: theme.dangerSoft },
                pressed && styles.pressed,
              ]}>
              <Icon3D name="signout" size="md" tone="crimson" />
              <View style={styles.menuRowTextCol}>
                <Text style={[styles.signOutTitle, { color: theme.dangerText }]}>Sign Out</Text>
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
    borderRadius: Radii.card,
    borderWidth: 1,
    padding: 13,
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
    borderRadius: Radii.badge,
  },
  codeText: {
    fontFamily: FontFamily.bold,
    fontSize: 10,
  },
  profileMeta: {
    fontFamily: FontFamily.regular,
    fontSize: 11,
  },
  menuRow: {
    borderRadius: Radii.inner,
    borderWidth: 1,
    padding: 11,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  signOutRow: {
    borderRadius: Radii.inner,
    borderWidth: 1,
    padding: 11,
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
