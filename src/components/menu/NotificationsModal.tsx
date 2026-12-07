import { useEffect, useMemo } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { ConnectionPermissionCard } from '@/components/menu/ConnectionPermissionCard';
import { Icon3D } from '@/components/ui/Icon3D';
import { FontFamily, IosShadow, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useChecklistContext } from '@/context/ChecklistContext';
import { useTheme } from '@/hooks/use-theme';

export function NotificationsModal() {
  const theme = useTheme();
  const {
    user,
    activeMenuModal,
    closeMenuModal,
    incomingConnections,
    refreshConnections,
  } = useAuth();
  const { ownChecklists } = useChecklistContext();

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
      <View style={styles.backdrop}>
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
                  { backgroundColor: theme.inputBg, borderColor: theme.border },
                ]}>
                <Icon3D name="bell" size="xl" tone="amber" />
                <Text style={[styles.emptyTitle, { color: theme.text }]}>No notifications yet</Text>
                <Text style={[styles.emptySub, { color: theme.textSecondary }]}>
                  When another user sends you a connection request, it will appear here so you can
                  approve it directly.
                </Text>
              </View>
            ) : (
              orderedRequests.map((conn) => (
                <ConnectionPermissionCard
                  key={conn.id}
                  connection={conn}
                  ownChecklists={ownChecklists}
                  onUpdated={refreshConnections}
                  defaultExpanded={false}
                  showQuickApproveRow
                />
              ))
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
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.three,
  },
  card: {
    width: '100%',
    maxWidth: 480,
    maxHeight: '88%',
    borderRadius: 14,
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
    borderRadius: 12,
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
  pressed: {
    opacity: 0.78,
  },
});
