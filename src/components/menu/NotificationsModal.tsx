import { useEffect, useMemo } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { UserAvatar } from '@/components/menu/UserAvatar';
import { Icon3D } from '@/components/ui/Icon3D';
import { FontFamily, IosShadow, Radii, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useTheme, useThemeMode } from '@/hooks/use-theme';

export function NotificationsModal() {
  const theme = useTheme();
  const { isDark } = useThemeMode();
  const {
    user,
    activeMenuModal,
    closeMenuModal,
    openMenuModal,
    incomingConnections,
    respondToConnection,
    removeConnection,
    refreshConnections,
  } = useAuth();

  const visible = activeMenuModal === 'notifications' && Boolean(user);

  useEffect(() => {
    if (visible) {
      refreshConnections();
    }
  }, [visible, refreshConnections]);

  const orderedRequests = useMemo(() => {
    const pending = incomingConnections.filter((c) => c.status === 'pending');
    const others = incomingConnections.filter((c) => c.status !== 'pending');
    return [...pending, ...others];
  }, [incomingConnections]);

  if (!user) return null;

  const pendingCount = incomingConnections.filter((c) => c.status === 'pending').length;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={closeMenuModal}>
      <View style={[styles.backdrop, { backgroundColor: theme.modalBackdrop }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={closeMenuModal} />
        <View
          style={[
            styles.card,
            IosShadow,
            { backgroundColor: theme.cardSolid, borderColor: theme.border },
          ]}>
          <View style={styles.header}>
            <View style={styles.titleRow}>
              <Icon3D name="bell" size="sm" tone="amber" />
              <View>
                <Text style={[styles.title, { color: theme.text }]}>Notifications</Text>
                <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
                  {pendingCount > 0
                    ? `${pendingCount} pending connection request${pendingCount === 1 ? '' : 's'}`
                    : 'Connection requests & approvals'}
                </Text>
              </View>
            </View>
            <Pressable
              onPress={closeMenuModal}
              style={({ pressed }) => [pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel="Close notifications">
              <Icon3D name="close" size="sm" tone="stone" />
            </Pressable>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.body}>
            {orderedRequests.length === 0 ? (
              <View
                style={[
                  styles.emptyBox,
                  { backgroundColor: theme.elevatedSurface, borderColor: theme.border },
                ]}>
                <Icon3D name="bell" size="xl" tone="amber" />
                <Text style={[styles.emptyTitle, { color: theme.text }]}>No notifications yet</Text>
                <Text style={[styles.emptySub, { color: theme.textSecondary }]}>
                  When another user sends you a connection request with your User ID, it will appear
                  here so you can approve or decline it.
                </Text>
              </View>
            ) : (
              orderedRequests.map((conn) => {
                const isPending = conn.status === 'pending';
                return (
                  <View
                    key={conn.id}
                    style={[
                      styles.requestCard,
                      { backgroundColor: theme.elevatedSurface, borderColor: theme.border },
                    ]}>
                    <View style={styles.reqTop}>
                      <UserAvatar
                        name={conn.requester.name}
                        photo={conn.requester.profilePhoto}
                        size={42}
                      />
                      <View style={styles.reqInfo}>
                        <Text style={[styles.reqName, { color: theme.text }]} numberOfLines={1}>
                          {conn.requester.name}
                          {conn.requester.shopName ? ` (${conn.requester.shopName})` : ''}
                        </Text>
                        <Text
                          style={[styles.reqMeta, { color: theme.textSecondary }]}
                          numberOfLines={1}>
                          ID: {conn.requester.userCode}
                        </Text>
                      </View>
                      <View
                        style={[
                          styles.statusBadge,
                          {
                            backgroundColor:
                              conn.status === 'approved'
                                ? theme.successBg
                                : conn.status === 'rejected'
                                  ? theme.dangerBg
                                  : theme.warningBg,
                          },
                        ]}>
                        <Text
                          style={[
                            styles.statusBadgeText,
                            {
                              color:
                                conn.status === 'approved'
                                  ? theme.success
                                  : conn.status === 'rejected'
                                    ? theme.dangerText
                                    : theme.warning,
                            },
                          ]}>
                          {conn.status.toUpperCase()}
                        </Text>
                      </View>
                    </View>

                    {isPending ? (
                      <View style={styles.actionsRow}>
                        <Pressable
                          onPress={() => respondToConnection(conn.id, 'approved')}
                          style={({ pressed }) => [
                            styles.approveBtn,
                            { backgroundColor: theme.success },
                            pressed && styles.pressed,
                          ]}>
                          <Text
                            style={[
                              styles.approveText,
                              { color: isDark ? '#101820' : '#FFFFFF' },
                            ]}>
                            Approve
                          </Text>
                        </Pressable>
                        <Pressable
                          onPress={() => respondToConnection(conn.id, 'rejected')}
                          style={({ pressed }) => [
                            styles.declineBtn,
                            { backgroundColor: theme.dangerBg, borderColor: theme.dangerSoft },
                            pressed && styles.pressed,
                          ]}>
                          <Text style={[styles.declineText, { color: theme.dangerText }]}>
                            Decline
                          </Text>
                        </Pressable>
                      </View>
                    ) : (
                      <View style={styles.actionsRow}>
                        {conn.status === 'approved' ? (
                          <Pressable
                            onPress={() => openMenuModal('connections')}
                            style={({ pressed }) => [
                              styles.removeRowBtn,
                              styles.flexBtn,
                              {
                                backgroundColor: theme.primaryBg,
                                borderColor: theme.secondaryBorder,
                              },
                              pressed && styles.pressed,
                            ]}>
                            <Text style={[styles.removeRowText, { color: theme.deepSlate }]}>
                              View in Connections ›
                            </Text>
                          </Pressable>
                        ) : null}
                        <Pressable
                          onPress={() => removeConnection(conn.id)}
                          style={({ pressed }) => [
                            styles.removeRowBtn,
                            styles.flexBtn,
                            {
                              backgroundColor: theme.lightBlue,
                              borderColor: theme.secondaryBorder,
                            },
                            pressed && styles.pressed,
                          ]}>
                          <Text style={[styles.removeRowText, { color: theme.deepSlate }]}>
                            Remove
                          </Text>
                        </Pressable>
                      </View>
                    )}
                  </View>
                );
              })
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.three,
  },
  card: {
    width: '100%',
    maxWidth: 480,
    maxHeight: '88%',
    borderRadius: Radii.modal,
    borderWidth: 1,
    padding: Spacing.three,
    gap: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  title: {
    fontFamily: FontFamily.extrabold,
    fontSize: 19,
  },
  subtitle: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
  },
  body: {
    gap: 12,
    paddingBottom: 8,
  },
  emptyBox: {
    borderRadius: Radii.card,
    borderWidth: 1,
    paddingVertical: 32,
    paddingHorizontal: 20,
    alignItems: 'center',
    gap: 10,
  },
  emptyTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 16,
  },
  emptySub: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
  requestCard: {
    borderRadius: Radii.inner,
    borderWidth: 1,
    padding: 12,
    gap: 10,
  },
  reqTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  reqInfo: {
    flex: 1,
    gap: 2,
  },
  reqName: {
    fontFamily: FontFamily.bold,
    fontSize: 14.5,
  },
  reqMeta: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radii.badge,
  },
  statusBadgeText: {
    fontFamily: FontFamily.extrabold,
    fontSize: 10,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  approveBtn: {
    flex: 1.3,
    height: 38,
    borderRadius: Radii.button,
    alignItems: 'center',
    justifyContent: 'center',
  },
  approveText: {
    color: '#FFFFFF',
    fontFamily: FontFamily.bold,
    fontSize: 13,
  },
  declineBtn: {
    flex: 0.7,
    height: 38,
    borderRadius: Radii.button,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  declineText: {
    fontFamily: FontFamily.bold,
    fontSize: 13,
  },
  removeRowBtn: {
    height: 36,
    borderRadius: Radii.button,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  removeRowText: {
    fontFamily: FontFamily.semibold,
    fontSize: 12,
  },
  flexBtn: {
    flex: 1,
  },
  pressed: {
    opacity: 0.78,
  },
});
