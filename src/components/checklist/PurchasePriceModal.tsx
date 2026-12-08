import { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { BlueGradientButton } from '@/components/ui/BlueGradientButton';
import { Icon3D } from '@/components/ui/Icon3D';
import { FontFamily, IosShadow, Radii, Spacing } from '@/constants/theme';
import { useKeyboardInset } from '@/hooks/use-keyboard-inset';
import { useTheme } from '@/hooks/use-theme';
import { ChecklistItem } from '@/types/checklist';
import { formatItemWeight, formatQuantity } from '@/utils/checklist-helpers';

interface PurchasePriceModalProps {
  item: ChecklistItem | null;
  onClose: () => void;
  onConfirmPurchase: (id: string, price: number | null, inBill?: boolean) => void;
  onMarkUnpurchased: (id: string) => void;
}

export function PurchasePriceModal({
  item,
  onClose,
  onConfirmPurchase,
  onMarkUnpurchased,
}: PurchasePriceModalProps) {
  const theme = useTheme();
  const keyboardHeight = useKeyboardInset();
  const [priceText, setPriceText] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (item) {
      setPriceText(!item.inBill && item.price !== null ? String(item.price) : '');
      setError(null);
    }
  }, [item]);

  if (!item) return null;

  const handleConfirmAmount = () => {
    const trimmed = priceText.trim();
    if (!trimmed) {
      setError('Enter the purchase amount or tap "In Bill".');
      return;
    }

    const parsed = Number(trimmed.replace(',', '.'));
    if (!Number.isFinite(parsed) || parsed < 0) {
      setError('Please enter a valid amount (0 or greater).');
      return;
    }

    onConfirmPurchase(item.id, parsed, false);
    onClose();
  };

  const handleSelectInBill = () => {
    onConfirmPurchase(item.id, null, true);
    onClose();
  };

  const weightText = formatItemWeight(item);
  const weightLabel = weightText ? ` • ${weightText}` : '';

  return (
    <Modal visible={Boolean(item)} transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={[
          styles.backdrop,
          Platform.OS === 'android' && keyboardHeight > 0 ? { paddingBottom: keyboardHeight } : null,
        ]}>
        <View style={styles.backdropDismiss}>
          <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
          <View
            style={[
              styles.card,
              IosShadow,
              {
                backgroundColor: theme.cardSolid,
                borderColor: theme.border,
              },
            ]}>
            <View style={styles.headerRow}>
              <View style={styles.titleRow}>
                <Icon3D name="cart" size="sm" tone="terracotta" />
                <Text style={[styles.title, { color: theme.text }]}>
                  {item.isPurchased ? 'Update Purchase' : 'Purchase Item'}
                </Text>
              </View>
              <Pressable onPress={onClose} style={({ pressed }) => [pressed && styles.pressed]}>
                <Icon3D name="close" size="xs" tone="stone" />
              </Pressable>
            </View>

            <ScrollView
              style={styles.scrollArea}
              contentContainerStyle={styles.scrollContent}
              nestedScrollEnabled
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator>
              <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
                {item.name}
                {item.category ? ` (${item.category})` : ''} • Qty: {formatQuantity(item.quantity)}
                {weightLabel}
              </Text>

              <View style={styles.fieldGroup}>
                <Text style={[styles.label, { color: theme.textSecondary }]}>
                  Amount or In Bill
                </Text>

                <View style={styles.priceInputRow}>
                  <TextInput
                    value={priceText}
                    onChangeText={(value) => {
                      setPriceText(value);
                      if (error) setError(null);
                    }}
                    placeholder={item.inBill ? 'In Bill (or enter amount)' : 'Enter amount'}
                    placeholderTextColor={theme.textSecondary}
                    keyboardType="decimal-pad"
                    autoFocus={!item.inBill}
                    returnKeyType="done"
                    onSubmitEditing={handleConfirmAmount}
                    style={[
                      styles.input,
                      {
                        backgroundColor: theme.inputBg,
                        color: theme.text,
                        borderColor: error ? theme.danger : theme.border,
                      },
                    ]}
                    accessibilityLabel="Purchase amount"
                  />

                  <Pressable
                    onPress={handleSelectInBill}
                    style={({ pressed }) => [
                      styles.inBillButton,
                      {
                        backgroundColor: item.inBill ? theme.secondary : theme.secondaryBg,
                        borderColor: theme.secondary,
                      },
                      pressed && styles.pressed,
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel="Mark item as In Bill">
                    <Text
                      style={[
                        styles.inBillButtonText,
                        { color: item.inBill ? theme.secondaryText : theme.secondary },
                      ]}>
                      In Bill
                    </Text>
                  </Pressable>
                </View>

                <Text style={[styles.helperHint, { color: theme.textSecondary }]}>
                  {item.inBill
                    ? 'Currently marked "In Bill". Enter an amount to switch, or tap In Bill to keep.'
                    : 'Tap "In Bill" if the item price is combined into the category bill at Finish.'}
                </Text>

                {error ? <Text style={[styles.errorText, { color: theme.danger }]}>{error}</Text> : null}
              </View>

              <View style={styles.actionsRow}>
                <Pressable
                  onPress={onClose}
                  style={({ pressed }) => [
                    styles.cancelButton,
                    { backgroundColor: theme.backgroundElement, borderColor: theme.border },
                    pressed && styles.pressed,
                  ]}>
                  <Text style={[styles.buttonText, { color: theme.text }]}>Cancel</Text>
                </Pressable>

                <BlueGradientButton
                  onPress={handleConfirmAmount}
                  height={44}
                  borderRadius={Radii.button}
                  style={styles.confirmBtn}>
                  <Text style={[styles.buttonText, { color: theme.primaryText }]}>
                    {item.isPurchased ? 'Save Amount' : 'Save Purchase'}
                  </Text>
                </BlueGradientButton>
              </View>

              {item.isPurchased ? (
                <Pressable
                  onPress={() => {
                    onMarkUnpurchased(item.id);
                    onClose();
                  }}
                  style={({ pressed }) => [
                    styles.unpurchaseButton,
                    { borderColor: theme.border, backgroundColor: theme.dangerBg },
                    pressed && styles.pressed,
                  ]}>
                  <Text style={[styles.unpurchaseText, { color: theme.danger }]}>
                    Mark as Not Purchased
                  </Text>
                </Pressable>
              ) : null}
            </ScrollView>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
  },
  backdropDismiss: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.four,
  },
  card: {
    width: '100%',
    maxWidth: 410,
    maxHeight: '88%',
    borderRadius: Radii.modal,
    borderWidth: 1,
    padding: Spacing.four,
    gap: Spacing.three,
  },
  scrollArea: {
    flexGrow: 0,
    flexShrink: 1,
  },
  scrollContent: {
    gap: Spacing.three,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  title: {
    fontFamily: FontFamily.bold,
    fontSize: 18,
  },
  subtitle: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
    marginTop: -6,
  },
  fieldGroup: {
    gap: 7,
  },
  label: {
    fontFamily: FontFamily.semibold,
    fontSize: 11,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  priceInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  input: {
    flex: 1,
    height: 46,
    borderRadius: Radii.input,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontFamily: FontFamily.semibold,
    fontSize: 15,
  },
  inBillButton: {
    height: 46,
    paddingHorizontal: 16,
    borderRadius: Radii.button,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inBillButtonText: {
    fontFamily: FontFamily.bold,
    fontSize: 13,
    includeFontPadding: false,
  },
  helperHint: {
    fontFamily: FontFamily.regular,
    fontSize: 11.5,
    lineHeight: 16,
  },
  errorText: {
    fontFamily: FontFamily.semibold,
    fontSize: 13,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  cancelButton: {
    flex: 0.85,
    height: 44,
    borderRadius: Radii.button,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  confirmBtn: {
    flex: 1.15,
  },
  buttonText: {
    fontFamily: FontFamily.bold,
    fontSize: 14,
  },
  unpurchaseButton: {
    height: 40,
    borderRadius: Radii.button,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unpurchaseText: {
    fontFamily: FontFamily.semibold,
    fontSize: 13,
  },
  pressed: {
    opacity: 0.78,
  },
});
