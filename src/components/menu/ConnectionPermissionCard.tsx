import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { UserAvatar } from '@/components/menu/UserAvatar';
import { Icon3D } from '@/components/ui/Icon3D';
import { FontFamily } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/hooks/use-theme';
import {
  Checklist,
  ChecklistAccessMode,
  ConnectionPermissions,
  ConnectionRecord,
} from '@/types/checklist';

function summarizePermissions(
  perms: ConnectionPermissions,
  mode: ChecklistAccessMode,
  selectedCount: number
): string {
  const scopeLabel = mode === 'specific' ? `${selectedCount} list(s)` : 'All lists';
  if (perms.canDoAll) return `Full Access • ${scopeLabel}`;
  const parts: string[] = [];
  if (perms.canCreateChecklist) parts.push('Create');
  if (perms.canAddItems) parts.push('Add Items');
  if (perms.canPurchase) parts.push('Purchase');
  if (perms.canViewHistory) parts.push('History');
  const permLabel = parts.length > 0 ? parts.join(', ') : 'View Only';
  return `${permLabel} • ${scopeLabel}`;
}

function CheckboxRow({
  checked,
  label,
  subtitle,
  onToggle,
}: {
  checked: boolean;
  label: string;
  subtitle?: string;
  onToggle: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable onPress={onToggle} style={styles.checkboxRow}>
      <View
        style={[
          styles.checkboxBox,
          {
            backgroundColor: checked ? theme.primary : theme.card,
            borderColor: checked ? theme.primary : theme.border,
          },
        ]}>
        {checked ? (
          <Text style={[styles.checkboxTick, { color: theme.primaryText }]}>✓</Text>
        ) : null}
      </View>
      <View style={styles.checkboxTextCol}>
        <Text style={[styles.checkboxLabel, { color: theme.text }]}>{label}</Text>
        {subtitle ? (
          <Text style={[styles.checkboxSub, { color: theme.textSecondary }]}>{subtitle}</Text>
        ) : null}
      </View>
    </Pressable>
  );
}

interface ConnectionPermissionCardProps {
  connection: ConnectionRecord;
  ownChecklists: Checklist[];
  onUpdated: () => Promise<void>;
  defaultExpanded?: boolean;
  showQuickApproveRow?: boolean;
}

export function ConnectionPermissionCard({
  connection,
  ownChecklists,
  onUpdated,
  defaultExpanded = false,
  showQuickApproveRow = false,
}: ConnectionPermissionCardProps) {
  const theme = useTheme();
  const { saveConnectionConfig, removeConnection } = useAuth();
  const [dropdownOpen, setDropdownOpen] = useState(defaultExpanded);
  const [accessMode, setAccessMode] = useState<ChecklistAccessMode>(
    connection.checklistAccessMode
  );
  const [selectedIds, setSelectedIds] = useState<string[]>(connection.allowedChecklistIds);
  const [permissions, setPermissions] = useState<ConnectionPermissions>(connection.permissions);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    setAccessMode(connection.checklistAccessMode);
    setSelectedIds(connection.allowedChecklistIds);
    setPermissions(connection.permissions);
  }, [connection]);

  const toggleChecklistId = (checklistId: string) => {
    setSelectedIds((prev) =>
      prev.includes(checklistId) ? prev.filter((id) => id !== checklistId) : [...prev, checklistId]
    );
  };

  const applyPreset = (preset: 'all' | 'purchase_only') => {
    if (preset === 'all') {
      setPermissions((prev) => ({
        ...prev,
        canDoAll: true,
        canCreateChecklist: true,
        canAddItems: true,
        canPurchase: true,
      }));
    } else {
      setPermissions((prev) => ({
        ...prev,
        canDoAll: false,
        canCreateChecklist: false,
        canAddItems: false,
        canPurchase: true,
      }));
    }
  };

  const handleSave = async (nextStatus: 'approved' | 'rejected') => {
    setBusy(true);
    setMsg(null);
    try {
      const res = await saveConnectionConfig(connection.id, {
        status: nextStatus,
        checklistAccessMode: accessMode,
        allowedChecklistIds: selectedIds,
        permissions,
      });
      if (!res.queuedOffline) {
        await onUpdated();
      }
      setMsg(
        res.queuedOffline
          ? 'Saved offline — will upload when back online.'
          : nextStatus === 'approved'
            ? 'Permissions saved & approved.'
            : 'Invite declined.'
      );
      if (nextStatus === 'approved') {
        setDropdownOpen(false);
      }
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Failed to update connection.');
    } finally {
      setBusy(false);
    }
  };

  const handleRemove = async () => {
    setBusy(true);
    try {
      const res = await removeConnection(connection.id);
      if (!res.queuedOffline) {
        await onUpdated();
      }
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Failed to remove connection.');
    } finally {
      setBusy(false);
    }
  };

  const requester = connection.requester;
  const isPending = connection.status === 'pending';

  return (
    <View
      style={[
        styles.connCard,
        {
          backgroundColor: theme.inputBg,
          borderColor: isPending ? theme.primary : theme.border,
        },
      ]}>
      <View style={styles.connTop}>
        <UserAvatar name={requester.name} photo={requester.profilePhoto} size={40} />
        <View style={styles.connInfo}>
          <View style={styles.connNameRow}>
            <Text style={[styles.connName, { color: theme.text }]} numberOfLines={1}>
              {requester.name}
            </Text>
            <View
              style={[
                styles.statusBadge,
                {
                  backgroundColor:
                    connection.status === 'approved'
                      ? theme.successBg
                      : connection.status === 'rejected'
                        ? theme.dangerBg
                        : theme.warningBg,
                },
              ]}>
              <Text
                style={[
                  styles.statusBadgeText,
                  {
                    color:
                      connection.status === 'approved'
                        ? theme.success
                        : connection.status === 'rejected'
                          ? theme.danger
                          : theme.warning,
                  },
                ]}>
                {connection.status.toUpperCase()}
              </Text>
            </View>
          </View>
          <Text style={[styles.connMeta, { color: theme.textSecondary }]} numberOfLines={1}>
            ID: {requester.userCode} • {requester.email}
          </Text>
        </View>
      </View>

      {showQuickApproveRow && isPending ? (
        <View style={styles.quickActionsRow}>
          <Pressable
            disabled={busy}
            onPress={() => handleSave('approved')}
            style={({ pressed }) => [
              styles.quickApproveBtn,
              { backgroundColor: theme.success },
              (pressed || busy) && styles.pressed,
            ]}>
            {busy ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Text style={styles.quickApproveText}>Approve Request</Text>
            )}
          </Pressable>
          <Pressable
            disabled={busy}
            onPress={() => handleSave('rejected')}
            style={({ pressed }) => [
              styles.quickRejectBtn,
              { backgroundColor: theme.dangerBg, borderColor: theme.danger },
              pressed && styles.pressed,
            ]}>
            <Text style={[styles.quickRejectText, { color: theme.danger }]}>Decline</Text>
          </Pressable>
        </View>
      ) : null}

      {/* Dropdown Option for Updating Permissions */}
      <Pressable
        onPress={() => setDropdownOpen((prev) => !prev)}
        style={({ pressed }) => [
          styles.dropdownHeader,
          {
            backgroundColor: theme.card,
            borderColor: dropdownOpen ? theme.primary : theme.border,
          },
          pressed && styles.pressed,
        ]}
        accessibilityRole="button"
        accessibilityState={{ expanded: dropdownOpen }}
        accessibilityLabel={`Update permissions for ${requester.name}`}>
        <View style={styles.dropdownHeaderLeft}>
          <Text style={[styles.dropdownLabel, { color: theme.textSecondary }]}>
            {isPending ? 'CONFIGURE & APPROVE PERMISSIONS' : 'UPDATE PERMISSIONS'}
          </Text>
          <Text style={[styles.dropdownSummary, { color: theme.text }]} numberOfLines={1}>
            {summarizePermissions(permissions, accessMode, selectedIds.length)}
          </Text>
        </View>
        <Icon3D
          name={dropdownOpen ? 'chevronUp' : 'chevronDown'}
          size="xs"
          tone={dropdownOpen ? 'terracotta' : 'stone'}
        />
      </Pressable>

      {dropdownOpen ? (
        <View style={styles.dropdownBody}>
          {/* Checklist Scope: All vs Specific */}
          <View style={styles.subBlock}>
            <Text style={[styles.subTitle, { color: theme.textSecondary }]}>Checklist Access</Text>
            <View style={styles.scopeRow}>
              <Pressable
                onPress={() => setAccessMode('all')}
                style={[
                  styles.scopeBtn,
                  {
                    backgroundColor: accessMode === 'all' ? theme.primaryBg : theme.card,
                    borderColor: accessMode === 'all' ? theme.primary : theme.border,
                  },
                ]}>
                <Text
                  style={[
                    styles.scopeBtnText,
                    { color: accessMode === 'all' ? theme.primary : theme.text },
                  ]}>
                  Allow All
                </Text>
              </Pressable>

              <Pressable
                onPress={() => setAccessMode('specific')}
                style={[
                  styles.scopeBtn,
                  {
                    backgroundColor: accessMode === 'specific' ? theme.primaryBg : theme.card,
                    borderColor: accessMode === 'specific' ? theme.primary : theme.border,
                  },
                ]}>
                <Text
                  style={[
                    styles.scopeBtnText,
                    { color: accessMode === 'specific' ? theme.primary : theme.text },
                  ]}>
                  Specific ({selectedIds.length})
                </Text>
              </Pressable>
            </View>

            {accessMode === 'specific' ? (
              <View
                style={[
                  styles.specificListBox,
                  { backgroundColor: theme.card, borderColor: theme.border },
                ]}>
                {ownChecklists.length === 0 ? (
                  <Text style={[styles.emptySmall, { color: theme.textSecondary }]}>
                    Create a checklist first to select specific lists.
                  </Text>
                ) : (
                  ownChecklists.map((list) => {
                    const checked = selectedIds.includes(list.id);
                    return (
                      <CheckboxRow
                        key={list.id}
                        checked={checked}
                        label={list.title}
                        subtitle={`${list.items.length} items • ${
                          list.isCompleted ? 'Completed' : 'Active'
                        }`}
                        onToggle={() => toggleChecklistId(list.id)}
                      />
                    );
                  })
                )}
              </View>
            ) : null}
          </View>

          {/* Permission Presets & Checkboxes */}
          <View style={styles.subBlock}>
            <Text style={[styles.subTitle, { color: theme.textSecondary }]}>
              Connector Permissions
            </Text>

            <View style={styles.presetRow}>
              <Pressable
                onPress={() => applyPreset('all')}
                style={[
                  styles.presetChip,
                  {
                    backgroundColor: permissions.canDoAll ? theme.primaryBg : theme.card,
                    borderColor: permissions.canDoAll ? theme.primary : theme.border,
                  },
                ]}>
                <Text
                  style={[
                    styles.presetText,
                    { color: permissions.canDoAll ? theme.primary : theme.textSecondary },
                  ]}>
                  Can Do All
                </Text>
              </Pressable>

              <Pressable
                onPress={() => applyPreset('purchase_only')}
                style={[
                  styles.presetChip,
                  {
                    backgroundColor:
                      !permissions.canDoAll &&
                      !permissions.canCreateChecklist &&
                      !permissions.canAddItems &&
                      permissions.canPurchase
                        ? theme.accentBg
                        : theme.card,
                    borderColor:
                      !permissions.canDoAll &&
                      !permissions.canCreateChecklist &&
                      !permissions.canAddItems &&
                      permissions.canPurchase
                        ? theme.accent
                        : theme.border,
                  },
                ]}>
                <Text
                  style={[
                    styles.presetText,
                    {
                      color:
                        !permissions.canDoAll &&
                        !permissions.canCreateChecklist &&
                        !permissions.canAddItems &&
                        permissions.canPurchase
                          ? theme.accent
                          : theme.textSecondary,
                    },
                  ]}>
                  Only Purchase (No Add)
                </Text>
              </Pressable>
            </View>

            <View
              style={[
                styles.checkboxGroup,
                { backgroundColor: theme.card, borderColor: theme.border },
              ]}>
              <CheckboxRow
                checked={permissions.canDoAll}
                label="Can Do All"
                subtitle="Create checklists, add/edit/delete items & purchase"
                onToggle={() =>
                  setPermissions((prev) => {
                    const next = !prev.canDoAll;
                    return {
                      ...prev,
                      canDoAll: next,
                      canCreateChecklist: next ? true : prev.canCreateChecklist,
                      canAddItems: next ? true : prev.canAddItems,
                      canPurchase: next ? true : prev.canPurchase,
                    };
                  })
                }
              />

              <CheckboxRow
                checked={permissions.canCreateChecklist}
                label="Can Create Checklist"
                subtitle="Create new lists, add payments & finish checklists"
                onToggle={() =>
                  setPermissions((prev) => ({
                    ...prev,
                    canDoAll: false,
                    canCreateChecklist: !prev.canCreateChecklist,
                  }))
                }
              />

              <CheckboxRow
                checked={permissions.canAddItems}
                label="Can Add / Edit Items"
                subtitle="Uncheck so connector can only purchase and cannot add new items"
                onToggle={() =>
                  setPermissions((prev) => ({
                    ...prev,
                    canDoAll: false,
                    canAddItems: !prev.canAddItems,
                  }))
                }
              />

              <CheckboxRow
                checked={permissions.canPurchase}
                label="Can Purchase Items"
                subtitle="Mark items purchased and enter item prices"
                onToggle={() =>
                  setPermissions((prev) => ({
                    ...prev,
                    canDoAll: false,
                    canPurchase: !prev.canPurchase,
                  }))
                }
              />

              <CheckboxRow
                checked={permissions.canViewHistory}
                label="Can View History"
                subtitle="Allow connector to view completed checklists & calendar history"
                onToggle={() =>
                  setPermissions((prev) => ({
                    ...prev,
                    canViewHistory: !prev.canViewHistory,
                  }))
                }
              />
            </View>
          </View>

          <View style={styles.connActionsRow}>
            <Pressable
              disabled={busy}
              onPress={() => handleSave('approved')}
              style={({ pressed }) => [
                styles.approveBtn,
                { backgroundColor: theme.primary },
                (pressed || busy) && styles.pressed,
              ]}>
              {busy ? (
                <ActivityIndicator size="small" color={theme.primaryText} />
              ) : (
                <Text style={[styles.approveBtnText, { color: theme.primaryText }]}>
                  {isPending ? 'Approve & Save' : 'Update Permissions'}
                </Text>
              )}
            </Pressable>

            {isPending ? (
              <Pressable
                disabled={busy}
                onPress={() => handleSave('rejected')}
                style={({ pressed }) => [
                  styles.rejectBtn,
                  { backgroundColor: theme.dangerBg, borderColor: theme.danger },
                  pressed && styles.pressed,
                ]}>
                <Text style={[styles.rejectBtnText, { color: theme.danger }]}>Reject</Text>
              </Pressable>
            ) : (
              <Pressable
                disabled={busy}
                onPress={handleRemove}
                style={({ pressed }) => [
                  styles.rejectBtn,
                  { backgroundColor: theme.dangerBg, borderColor: theme.danger },
                  pressed && styles.pressed,
                ]}>
                <Text style={[styles.rejectBtnText, { color: theme.danger }]}>Remove</Text>
              </Pressable>
            )}
          </View>
        </View>
      ) : null}

      {msg ? <Text style={[styles.msgText, { color: theme.primary }]}>{msg}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  connCard: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    gap: 10,
  },
  connTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  connInfo: {
    flex: 1,
    gap: 2,
  },
  connNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  connName: {
    flex: 1,
    fontFamily: FontFamily.bold,
    fontSize: 14,
  },
  connMeta: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  statusBadgeText: {
    fontFamily: FontFamily.extrabold,
    fontSize: 10,
  },
  quickActionsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  quickApproveBtn: {
    flex: 1.4,
    height: 40,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickApproveText: {
    color: '#FFFFFF',
    fontFamily: FontFamily.bold,
    fontSize: 13,
  },
  quickRejectBtn: {
    flex: 0.9,
    height: 40,
    borderRadius: 9,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickRejectText: {
    fontFamily: FontFamily.bold,
    fontSize: 13,
  },
  dropdownHeader: {
    borderRadius: 9,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  dropdownHeaderLeft: {
    flex: 1,
    gap: 2,
  },
  dropdownLabel: {
    fontFamily: FontFamily.bold,
    fontSize: 10,
    letterSpacing: 0.4,
  },
  dropdownSummary: {
    fontFamily: FontFamily.semibold,
    fontSize: 12,
  },
  dropdownBody: {
    gap: 12,
    paddingTop: 2,
  },
  subBlock: {
    gap: 6,
  },
  subTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 11,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  scopeRow: {
    flexDirection: 'row',
    gap: 8,
  },
  scopeBtn: {
    flex: 1,
    paddingVertical: 9,
    paddingHorizontal: 8,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
  },
  scopeBtnText: {
    fontFamily: FontFamily.bold,
    fontSize: 12,
  },
  specificListBox: {
    borderRadius: 10,
    borderWidth: 1,
    padding: 10,
    gap: 8,
  },
  emptySmall: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
  },
  presetRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  presetChip: {
    flex: 1,
    minWidth: 120,
    paddingVertical: 9,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
  },
  presetText: {
    fontFamily: FontFamily.bold,
    fontSize: 11,
  },
  checkboxGroup: {
    borderRadius: 10,
    borderWidth: 1,
    padding: 10,
    gap: 10,
  },
  checkboxRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  checkboxBox: {
    width: 20,
    height: 20,
    borderRadius: 5,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  checkboxTick: {
    fontFamily: FontFamily.extrabold,
    fontSize: 12,
  },
  checkboxTextCol: {
    flex: 1,
    gap: 1,
  },
  checkboxLabel: {
    fontFamily: FontFamily.bold,
    fontSize: 13,
  },
  checkboxSub: {
    fontFamily: FontFamily.regular,
    fontSize: 11,
  },
  msgText: {
    fontFamily: FontFamily.semibold,
    fontSize: 12,
  },
  connActionsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  approveBtn: {
    flex: 1.4,
    height: 40,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  approveBtnText: {
    fontFamily: FontFamily.bold,
    fontSize: 13,
  },
  rejectBtn: {
    flex: 0.8,
    height: 40,
    borderRadius: 9,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rejectBtnText: {
    fontFamily: FontFamily.bold,
    fontSize: 13,
  },
  pressed: {
    opacity: 0.78,
  },
});
