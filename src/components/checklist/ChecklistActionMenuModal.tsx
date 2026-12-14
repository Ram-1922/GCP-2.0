import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon3D } from '@/components/ui/Icon3D';
import { FontFamily, IosShadow, Radii, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/hooks/use-theme';
import { Checklist } from '@/types/checklist';
import {
  formatPaymentMethod,
  formatPrice,
  getChecklistPermissions,
} from '@/utils/checklist-helpers';

interface ChecklistActionMenuModalProps {
  checklist: Checklist | null;
  onClose: () => void;
  onEditDetails: (checklist: Checklist) => void;
  onAddPayment: (checklist: Checklist) => void;
  onManageGroup?: (checklist: Checklist) => void;
  onDelete: (checklist: Checklist) => void;
}

export function ChecklistActionMenuModal({
  checklist,
  onClose,
  onEditDetails,
  onAddPayment,
  onManageGroup,
  onDelete,
}: ChecklistActionMenuModalProps) {
  const theme = useTheme();
  const { user } = useAuth();

  if (!checklist) return null;

  const perms = getChecklistPermissions(checklist, user?.id);
  const canEditOrPay = perms.isCreator || perms.canDoAll || perms.canAddPayment;
  const memberCount = Array.isArray(checklist.members) ? checklist.members.length : 0;

  return (
    <Modal visible={Boolean(checklist)} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable
        style={[styles.backdrop, { backgroundColor: theme.modalBackdrop }]}
        onPress={onClose}>
        <Pressable
          onPress={(e) => e.stopPropagation()}
          style={[
            styles.card,
            IosShadow,
            {
              backgroundColor: theme.cardSolid,
              borderColor: theme.border,
            },
          ]}>
          <View style={styles.header}>
            <Text style={[styles.title, { color: theme.text }]} numberOfLines={2}>
              {checklist.title}
            </Text>
            <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
              {formatPaymentMethod(checklist.paymentMethod)} • Budget:{' '}
              {formatPrice(checklist.budget ?? checklist.initialPayment ?? 0)}
            </Text>
          </View>

          <View style={[styles.divider, { backgroundColor: theme.border }]} />

          {canEditOrPay ? (
            <Pressable
              onPress={() => {
                const target = checklist;
                onClose();
                onEditDetails(target);
              }}
              style={({ pressed }) => [
                styles.optionRow,
                { backgroundColor: theme.lightBlue },
                pressed && styles.pressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Edit checklist details">
              <Icon3D name="edit" size="md" tone="slate" />
              <View style={styles.optionTextCol}>
                <Text style={[styles.optionTitle, { color: theme.deepSlate }]}>
                  Edit Checklist Details
                </Text>
                <Text style={[styles.optionSub, { color: theme.textSecondary }]}>
                  Rename list, change payment mode or budget
                </Text>
              </View>
            </Pressable>
          ) : null}

          {canEditOrPay ? (
            <Pressable
              onPress={() => {
                const target = checklist;
                onClose();
                onAddPayment(target);
              }}
              style={({ pressed }) => [
                styles.optionRow,
                { backgroundColor: theme.primaryBg },
                pressed && styles.pressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Add payment to budget">
              <Icon3D name="wallet" size="md" tone="sage" />
              <View style={styles.optionTextCol}>
                <Text style={[styles.optionTitle, { color: theme.deepSlate }]}>Add Payment</Text>
                <Text style={[styles.optionSub, { color: theme.textSecondary }]}>
                  Add extra money via Cash or GPay to overall budget
                </Text>
              </View>
            </Pressable>
          ) : null}

          {onManageGroup ? (
            <Pressable
              onPress={() => {
                const target = checklist;
                onClose();
                onManageGroup(target);
              }}
              style={({ pressed }) => [
                styles.optionRow,
                {
                  backgroundColor: theme.elevatedSurface,
                  borderColor: theme.border,
                  borderWidth: 1,
                },
                pressed && styles.pressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Manage group and members">
              <Icon3D name="connections" size="md" tone="terracotta" />
              <View style={styles.optionTextCol}>
                <Text style={[styles.optionTitle, { color: theme.text }]}>
                  {perms.isCreator ? 'Manage Group & Permissions' : 'View Group Members'} (
                  {memberCount})
                </Text>
                <Text style={[styles.optionSub, { color: theme.textSecondary }]}>
                  {perms.isCreator
                    ? 'Add connected members & set permissions for this checklist'
                    : 'See who is in this checklist group or leave'}
                </Text>
              </View>
            </Pressable>
          ) : null}

          {perms.isCreator ? (
            <Pressable
              onPress={() => {
                const target = checklist;
                onClose();
                onDelete(target);
              }}
              style={({ pressed }) => [
                styles.optionRow,
                { backgroundColor: theme.dangerBg },
                pressed && styles.pressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Delete checklist">
              <Icon3D name="trash" size="md" tone="crimson" />
              <View style={styles.optionTextCol}>
                <Text style={[styles.optionTitle, { color: theme.dangerText }]}>
                  Delete Checklist
                </Text>
                <Text style={[styles.optionSub, { color: theme.textSecondary }]}>
                  Permanently remove this checklist and all items
                </Text>
              </View>
            </Pressable>
          ) : null}

          <Pressable
            onPress={onClose}
            style={({ pressed }) => [
              styles.cancelBtn,
              {
                backgroundColor: theme.lightBlue,
                borderColor: theme.secondaryBorder,
              },
              pressed && styles.pressed,
            ]}>
            <Text style={[styles.cancelText, { color: theme.deepSlate }]}>Close</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.four,
  },
  card: {
    width: '100%',
    maxWidth: 390,
    borderRadius: Radii.modal,
    borderWidth: 1,
    padding: Spacing.three + 4,
    gap: 12,
  },
  header: {
    gap: 4,
  },
  title: {
    fontFamily: FontFamily.extrabold,
    fontSize: 18,
  },
  subtitle: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
  },
  divider: {
    height: 1,
    opacity: 0.8,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: Radii.inner,
  },
  optionTextCol: {
    flex: 1,
    gap: 2,
  },
  optionTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 15,
  },
  optionSub: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    lineHeight: 16,
  },
  cancelBtn: {
    height: 42,
    borderRadius: Radii.button,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  cancelText: {
    fontFamily: FontFamily.semibold,
    fontSize: 14,
  },
  pressed: {
    opacity: 0.78,
  },
});
