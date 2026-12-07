import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon3D } from '@/components/ui/Icon3D';
import { FontFamily, Radii, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { Checklist } from '@/types/checklist';
import { formatPaymentMethod, formatPrice } from '@/utils/checklist-helpers';

interface ChecklistActionMenuModalProps {
  checklist: Checklist | null;
  onClose: () => void;
  onEditDetails: (checklist: Checklist) => void;
  onAddPayment: (checklist: Checklist) => void;
  onDelete: (checklist: Checklist) => void;
}

export function ChecklistActionMenuModal({
  checklist,
  onClose,
  onEditDetails,
  onAddPayment,
  onDelete,
}: ChecklistActionMenuModalProps) {
  const theme = useTheme();

  if (!checklist) return null;

  return (
    <Modal visible={Boolean(checklist)} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable
          onPress={(e) => e.stopPropagation()}
          style={[
            styles.card,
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

          <Pressable
            onPress={() => {
              const target = checklist;
              onClose();
              onEditDetails(target);
            }}
            style={({ pressed }) => [
              styles.optionRow,
              { backgroundColor: theme.secondaryBg },
              pressed && styles.pressed,
            ]}
            accessibilityRole="button"
            accessibilityLabel="Edit checklist details">
            <Icon3D name="edit" size="md" tone="slate" />
            <View style={styles.optionTextCol}>
              <Text style={[styles.optionTitle, { color: theme.secondary }]}>
                Edit Checklist Details
              </Text>
              <Text style={[styles.optionSub, { color: theme.textSecondary }]}>
                Rename list, change category, payment mode or budget
              </Text>
            </View>
          </Pressable>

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
            <Icon3D name="wallet" size="md" tone="terracotta" />
            <View style={styles.optionTextCol}>
              <Text style={[styles.optionTitle, { color: theme.primary }]}>Add Payment</Text>
              <Text style={[styles.optionSub, { color: theme.textSecondary }]}>
                Add extra money via Cash or GPay to overall budget
              </Text>
            </View>
          </Pressable>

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
              <Text style={[styles.optionTitle, { color: theme.danger }]}>Delete Checklist</Text>
              <Text style={[styles.optionSub, { color: theme.textSecondary }]}>
                Permanently remove this checklist and all items
              </Text>
            </View>
          </Pressable>

          <Pressable
            onPress={onClose}
            style={({ pressed }) => [
              styles.cancelBtn,
              { borderColor: theme.border },
              pressed && styles.pressed,
            ]}>
            <Text style={[styles.cancelText, { color: theme.textSecondary }]}>Close</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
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
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: Radii.button,
    alignItems: 'center',
    justifyContent: 'center',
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
