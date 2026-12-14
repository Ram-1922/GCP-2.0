import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';

import { UserAvatar } from '@/components/menu/UserAvatar';
import { Icon3D } from '@/components/ui/Icon3D';
import { FontFamily, IosShadow, Radii, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useChecklistContext } from '@/context/ChecklistContext';
import { useTheme } from '@/hooks/use-theme';
import {
  Checklist,
  ChecklistMember,
  ChecklistMemberPermissions,
} from '@/types/checklist';
import {
  DEFAULT_MEMBER_PERMISSIONS,
  getChecklistPermissions,
  normalizeChecklistMemberPermissions,
  summarizeMemberPermissions,
} from '@/utils/checklist-helpers';

interface ChecklistGroupModalProps {
  checklist: Checklist | null;
  onClose: () => void;
}

type PermissionPreset = 'add-purchase' | 'purchase-only' | 'full';

const PRESET_PERMISSIONS: Record<PermissionPreset, ChecklistMemberPermissions> = {
  'add-purchase': {
    canDoAll: false,
    canAddItems: true,
    canPurchase: true,
    canAddPayment: false,
    canFinish: false,
    canViewHistory: true,
  },
  'purchase-only': {
    canDoAll: false,
    canAddItems: false,
    canPurchase: true,
    canAddPayment: false,
    canFinish: false,
    canViewHistory: true,
  },
  full: {
    canDoAll: true,
    canAddItems: true,
    canPurchase: true,
    canAddPayment: true,
    canFinish: true,
    canViewHistory: true,
  },
};

const PERMISSION_ROWS: readonly {
  key: keyof ChecklistMemberPermissions;
  label: string;
  hint: string;
}[] = [
  {
    key: 'canDoAll',
    label: 'Full Access (Can Do All)',
    hint: 'Allow adding items, purchasing, payments, finishing & history',
  },
  {
    key: 'canAddItems',
    label: 'Add & Edit Items',
    hint: 'Add new items, edit names, quantities and delete items',
  },
  {
    key: 'canPurchase',
    label: 'Purchase Items',
    hint: 'Mark items as purchased, enter prices or mark In Bill',
  },
  {
    key: 'canAddPayment',
    label: 'Add Payments & Edit List',
    hint: 'Add budget payments and update checklist title or budget',
  },
  {
    key: 'canFinish',
    label: 'Finish / Reopen Checklist',
    hint: 'Complete the checklist or reopen it from history',
  },
  {
    key: 'canViewHistory',
    label: 'View in History',
    hint: 'See this checklist in Purchase History after completion',
  },
];

export function ChecklistGroupModal({ checklist, onClose }: ChecklistGroupModalProps) {
  const theme = useTheme();
  const { user, connectedMembers, openMenuModal, refreshConnections } = useAuth();
  const {
    checklists,
    addChecklistMember,
    updateChecklistMemberPermissions,
    removeChecklistMember,
  } = useChecklistContext();

  const [expandedMemberId, setExpandedMemberId] = useState<string | null>(null);
  const [preset, setPreset] = useState<PermissionPreset>('add-purchase');

  const liveChecklist = useMemo(() => {
    if (!checklist) return null;
    return checklists.find((c) => c.id === checklist.id) ?? checklist;
  }, [checklist, checklists]);

  useEffect(() => {
    if (checklist) {
      refreshConnections();
      setExpandedMemberId(null);
    }
  }, [checklist?.id, refreshConnections]);

  if (!liveChecklist) return null;

  const perms = getChecklistPermissions(liveChecklist, user?.id);
  const members: ChecklistMember[] = Array.isArray(liveChecklist.members)
    ? liveChecklist.members
    : [];
  const memberIdSet = new Set(members.map((m) => m.userId));

  const availableConnections = connectedMembers.filter(
    (conn) => conn.user.id !== user?.id && !memberIdSet.has(conn.user.id)
  );

  const handleTogglePermission = (
    member: ChecklistMember,
    key: keyof ChecklistMemberPermissions,
    value: boolean
  ) => {
    const current = normalizeChecklistMemberPermissions(member.permissions);
    let next: ChecklistMemberPermissions;

    if (key === 'canDoAll') {
      next = value
        ? {
            canDoAll: true,
            canAddItems: true,
            canPurchase: true,
            canAddPayment: true,
            canFinish: true,
            canViewHistory: true,
          }
        : {
            ...DEFAULT_MEMBER_PERMISSIONS,
            canDoAll: false,
          };
    } else {
      next = {
        ...current,
        [key]: value,
        canDoAll: value ? current.canDoAll : false,
      };
    }

    updateChecklistMemberPermissions(liveChecklist.id, member.userId, next);
  };

  const handleRemoveMember = (member: ChecklistMember) => {
    const isSelf = member.userId === user?.id;
    const actionLabel = isSelf ? 'Leave Group' : 'Remove Member';
    const message = isSelf
      ? `Leave "${liveChecklist.title}"? You will no longer see this checklist.`
      : `Remove ${member.name} from "${liveChecklist.title}"?`;

    if (Platform.OS === 'web') {
      removeChecklistMember(liveChecklist.id, member.userId);
      if (isSelf) onClose();
      return;
    }

    Alert.alert(actionLabel, message, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: isSelf ? 'Leave' : 'Remove',
        style: 'destructive',
        onPress: () => {
          removeChecklistMember(liveChecklist.id, member.userId);
          if (isSelf) onClose();
        },
      },
    ]);
  };

  return (
    <Modal
      visible={Boolean(checklist)}
      transparent
      animationType="fade"
      onRequestClose={onClose}>
      <View style={[styles.backdrop, { backgroundColor: theme.modalBackdrop }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View
          style={[
            styles.card,
            IosShadow,
            { backgroundColor: theme.cardSolid, borderColor: theme.border },
          ]}>
          <View style={styles.header}>
            <View style={styles.titleRow}>
              <Icon3D name="connections" size="sm" tone="terracotta" />
              <View style={styles.headerTextCol}>
                <Text style={[styles.title, { color: theme.text }]}>Checklist Group</Text>
                <Text style={[styles.subtitle, { color: theme.textSecondary }]} numberOfLines={1}>
                  {liveChecklist.title}
                </Text>
              </View>
            </View>
            <Pressable
              onPress={onClose}
              style={({ pressed }) => [pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel="Close group modal">
              <Icon3D name="close" size="sm" tone="stone" />
            </Pressable>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollBody}>
            {/* Creator Card */}
            <View
              style={[
                styles.creatorCard,
                { backgroundColor: theme.elevatedSurface, borderColor: theme.border },
              ]}>
              <UserAvatar
                name={liveChecklist.createdBy?.name || user?.name}
                photo={liveChecklist.createdBy?.profilePhoto}
                size={38}
              />
              <View style={styles.memberInfoCol}>
                <Text style={[styles.memberName, { color: theme.text }]} numberOfLines={1}>
                  {liveChecklist.createdBy?.name || user?.name || 'Checklist Creator'}
                  {perms.isCreator ? ' (You)' : ''}
                </Text>
                <Text style={[styles.memberMeta, { color: theme.textSecondary }]} numberOfLines={1}>
                  {liveChecklist.createdBy?.userCode || user?.userCode || ''}
                  {liveChecklist.createdBy?.shopName ? ` • ${liveChecklist.createdBy.shopName}` : ''}
                </Text>
              </View>
              <View style={[styles.rolePill, { backgroundColor: theme.lightBlue }]}>
                <Text style={[styles.rolePillText, { color: theme.deepSlate }]}>Creator</Text>
              </View>
            </View>

            {/* Current Members */}
            <View style={styles.sectionBlock}>
              <Text style={[styles.sectionTitle, { color: theme.text }]}>
                Group Members ({members.length})
              </Text>

              {members.length === 0 ? (
                <View
                  style={[
                    styles.emptyBox,
                    { backgroundColor: theme.elevatedSurface, borderColor: theme.border },
                  ]}>
                  <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
                    No members added to this checklist yet.
                    {perms.isCreator
                      ? ' Add people from your Connections list below.'
                      : ''}
                  </Text>
                </View>
              ) : (
                members.map((member) => {
                  const isExpanded = expandedMemberId === member.userId;
                  const isSelf = member.userId === user?.id;
                  const memberPerms = normalizeChecklistMemberPermissions(member.permissions);

                  return (
                    <View
                      key={member.userId}
                      style={[
                        styles.memberCard,
                        {
                          backgroundColor: theme.elevatedSurface,
                          borderColor: isExpanded ? theme.primary : theme.border,
                        },
                      ]}>
                      <Pressable
                        disabled={!perms.isCreator}
                        onPress={() =>
                          setExpandedMemberId((prev) =>
                            prev === member.userId ? null : member.userId
                          )
                        }
                        style={({ pressed }) => [
                          styles.memberTopRow,
                          perms.isCreator && pressed && styles.pressed,
                        ]}>
                        <UserAvatar
                          name={member.name}
                          photo={member.profilePhoto}
                          size={38}
                        />
                        <View style={styles.memberInfoCol}>
                          <Text style={[styles.memberName, { color: theme.text }]} numberOfLines={1}>
                            {member.name}
                            {isSelf ? ' (You)' : ''}
                          </Text>
                          <Text
                            style={[styles.memberMeta, { color: theme.textSecondary }]}
                            numberOfLines={1}>
                            {member.userCode}
                            {member.shopName ? ` • ${member.shopName}` : ''}
                          </Text>
                          <Text
                            style={[styles.permSummaryText, { color: theme.deepSlate }]}
                            numberOfLines={1}>
                            {summarizeMemberPermissions(memberPerms)}
                          </Text>
                        </View>

                        {perms.isCreator ? (
                          <View
                            style={[
                              styles.expandBtn,
                              { backgroundColor: theme.cardSolid, borderColor: theme.border },
                            ]}>
                            <Icon3D
                              name={isExpanded ? 'chevronUp' : 'chevronDown'}
                              size="xs"
                              tone="stone"
                            />
                          </View>
                        ) : isSelf ? (
                          <Pressable
                            onPress={() => handleRemoveMember(member)}
                            style={({ pressed }) => [
                              styles.leaveBtn,
                              { backgroundColor: theme.dangerBg },
                              pressed && styles.pressed,
                            ]}>
                            <Text style={[styles.leaveBtnText, { color: theme.dangerText }]}>
                              Leave
                            </Text>
                          </Pressable>
                        ) : null}
                      </Pressable>

                      {perms.isCreator && isExpanded ? (
                        <View style={[styles.permsBody, { borderTopColor: theme.border }]}>
                          {PERMISSION_ROWS.map((row) => {
                            const val =
                              row.key === 'canDoAll'
                                ? memberPerms.canDoAll
                                : memberPerms.canDoAll || memberPerms[row.key];
                            return (
                              <View key={row.key} style={styles.permRow}>
                                <View style={styles.permTextCol}>
                                  <Text style={[styles.permLabel, { color: theme.text }]}>
                                    {row.label}
                                  </Text>
                                  <Text style={[styles.permHint, { color: theme.textSecondary }]}>
                                    {row.hint}
                                  </Text>
                                </View>
                                <Switch
                                  value={val}
                                  onValueChange={(nextVal) =>
                                    handleTogglePermission(member, row.key, nextVal)
                                  }
                                  trackColor={{
                                    false: theme.border,
                                    true: theme.primary,
                                  }}
                                  thumbColor="#FFFFFF"
                                />
                              </View>
                            );
                          })}

                          <Pressable
                            onPress={() => handleRemoveMember(member)}
                            style={({ pressed }) => [
                              styles.removeMemberBtn,
                              { backgroundColor: theme.dangerBg, borderColor: theme.dangerSoft },
                              pressed && styles.pressed,
                            ]}>
                            <Icon3D name="trash" size="xs" tone="crimson" />
                            <Text style={[styles.removeMemberText, { color: theme.dangerText }]}>
                              Remove from Checklist
                            </Text>
                          </Pressable>
                        </View>
                      ) : null}
                    </View>
                  );
                })
              )}
            </View>

            {/* Add Members from Connections (Creator only) */}
            {perms.isCreator ? (
              <View style={styles.sectionBlock}>
                <View style={styles.sectionHeaderRow}>
                  <Text style={[styles.sectionTitle, { color: theme.text }]}>
                    Add from Connections ({availableConnections.length})
                  </Text>
                  <Pressable
                    onPress={() => {
                      onClose();
                      openMenuModal('connections');
                    }}
                    hitSlop={6}
                    style={({ pressed }) => [pressed && styles.pressed]}>
                    <Text style={[styles.manageLink, { color: theme.deepSlate }]}>
                      Manage Connections ›
                    </Text>
                  </Pressable>
                </View>

                {connectedMembers.length === 0 ? (
                  <View
                    style={[
                      styles.emptyBox,
                      { backgroundColor: theme.elevatedSurface, borderColor: theme.border },
                    ]}>
                    <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
                      You have no connected members yet. Add a user by their ID in Connections
                      first, then add them to this checklist group.
                    </Text>
                    <Pressable
                      onPress={() => {
                        onClose();
                        openMenuModal('connections');
                      }}
                      style={({ pressed }) => [
                        styles.openConnectionsBtn,
                        { backgroundColor: theme.primary },
                        pressed && styles.pressed,
                      ]}>
                      <Text style={[styles.openConnectionsText, { color: theme.primaryText }]}>
                        Go to Connections
                      </Text>
                    </Pressable>
                  </View>
                ) : availableConnections.length === 0 ? (
                  <View
                    style={[
                      styles.emptyBox,
                      { backgroundColor: theme.elevatedSurface, borderColor: theme.border },
                    ]}>
                    <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
                      All of your connected members are already in this checklist group.
                    </Text>
                  </View>
                ) : (
                  <>
                    <View style={styles.presetBlock}>
                      <Text style={[styles.presetLabel, { color: theme.textSecondary }]}>
                        Default Permission for Newly Added Member:
                      </Text>
                      <View style={styles.presetRow}>
                        {(
                          [
                            { id: 'add-purchase', label: 'Add & Purchase' },
                            { id: 'purchase-only', label: 'Purchase Only' },
                            { id: 'full', label: 'Full Access' },
                          ] as const
                        ).map((opt) => {
                          const active = preset === opt.id;
                          return (
                            <Pressable
                              key={opt.id}
                              onPress={() => setPreset(opt.id)}
                              style={[
                                styles.presetChip,
                                {
                                  backgroundColor: active ? theme.primary : theme.lightBlue,
                                  borderColor: active ? theme.primary : theme.secondaryBorder,
                                },
                              ]}>
                              <Text
                                style={[
                                  styles.presetChipText,
                                  { color: active ? theme.primaryText : theme.deepSlate },
                                ]}>
                                {opt.label}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>
                    </View>

                    {availableConnections.map((conn) => (
                      <View
                        key={conn.connectionId}
                        style={[
                          styles.availableCard,
                          { backgroundColor: theme.elevatedSurface, borderColor: theme.border },
                        ]}>
                        <UserAvatar
                          name={conn.user.name}
                          photo={conn.user.profilePhoto}
                          size={36}
                        />
                        <View style={styles.memberInfoCol}>
                          <Text style={[styles.memberName, { color: theme.text }]} numberOfLines={1}>
                            {conn.user.name}
                          </Text>
                          <Text
                            style={[styles.memberMeta, { color: theme.textSecondary }]}
                            numberOfLines={1}>
                            {conn.user.userCode}
                            {conn.user.shopName ? ` • ${conn.user.shopName}` : ''}
                          </Text>
                        </View>
                        <Pressable
                          onPress={() =>
                            addChecklistMember(
                              liveChecklist.id,
                              conn.user,
                              PRESET_PERMISSIONS[preset]
                            )
                          }
                          style={({ pressed }) => [
                            styles.addBtn,
                            { backgroundColor: theme.primary },
                            pressed && styles.pressed,
                          ]}>
                          <Text style={[styles.addBtnText, { color: theme.primaryText }]}>
                            + Add
                          </Text>
                        </Pressable>
                      </View>
                    ))}
                  </>
                )}
              </View>
            ) : null}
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
    maxWidth: 490,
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
  headerTextCol: {
    flex: 1,
    gap: 1,
  },
  title: {
    fontFamily: FontFamily.extrabold,
    fontSize: 18,
  },
  subtitle: {
    fontFamily: FontFamily.medium,
    fontSize: 12.5,
  },
  scrollBody: {
    gap: 14,
    paddingBottom: 10,
  },
  creatorCard: {
    borderRadius: Radii.inner,
    borderWidth: 1,
    padding: 11,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  memberInfoCol: {
    flex: 1,
    gap: 2,
  },
  memberName: {
    fontFamily: FontFamily.bold,
    fontSize: 14,
  },
  memberMeta: {
    fontFamily: FontFamily.regular,
    fontSize: 11.5,
  },
  permSummaryText: {
    fontFamily: FontFamily.semibold,
    fontSize: 11.5,
    marginTop: 1,
  },
  rolePill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: Radii.badge,
  },
  rolePillText: {
    fontFamily: FontFamily.extrabold,
    fontSize: 11,
  },
  sectionBlock: {
    gap: 9,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  sectionTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 14.5,
  },
  manageLink: {
    fontFamily: FontFamily.bold,
    fontSize: 12,
  },
  emptyBox: {
    borderRadius: Radii.inner,
    borderWidth: 1,
    padding: 14,
    gap: 10,
    alignItems: 'center',
  },
  emptyText: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
  openConnectionsBtn: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: Radii.button,
  },
  openConnectionsText: {
    fontFamily: FontFamily.bold,
    fontSize: 13,
  },
  memberCard: {
    borderRadius: Radii.inner,
    borderWidth: 1,
    overflow: 'hidden',
  },
  memberTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 11,
  },
  expandBtn: {
    borderRadius: Radii.badge,
    borderWidth: 1,
    padding: 2,
  },
  leaveBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radii.badge,
  },
  leaveBtnText: {
    fontFamily: FontFamily.bold,
    fontSize: 12,
  },
  permsBody: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 10,
  },
  permRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  permTextCol: {
    flex: 1,
    gap: 1,
  },
  permLabel: {
    fontFamily: FontFamily.semibold,
    fontSize: 13,
  },
  permHint: {
    fontFamily: FontFamily.regular,
    fontSize: 11,
    lineHeight: 15,
  },
  removeMemberBtn: {
    marginTop: 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 9,
    borderRadius: Radii.button,
    borderWidth: 1,
  },
  removeMemberText: {
    fontFamily: FontFamily.bold,
    fontSize: 13,
  },
  presetBlock: {
    gap: 6,
  },
  presetLabel: {
    fontFamily: FontFamily.semibold,
    fontSize: 11,
  },
  presetRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  presetChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radii.chip,
    borderWidth: 1,
  },
  presetChipText: {
    fontFamily: FontFamily.bold,
    fontSize: 11.5,
  },
  availableCard: {
    borderRadius: Radii.inner,
    borderWidth: 1,
    padding: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  addBtn: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: Radii.button,
  },
  addBtnText: {
    fontFamily: FontFamily.bold,
    fontSize: 12.5,
  },
  pressed: {
    opacity: 0.78,
  },
});
