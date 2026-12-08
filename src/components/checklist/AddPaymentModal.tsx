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

import { ActorBadge } from '@/components/ui/ActorBadge';
import { BlueGradientButton } from '@/components/ui/BlueGradientButton';
import { Icon3D } from '@/components/ui/Icon3D';
import { PaymentModeBadge, PaymentModeSelector } from '@/components/ui/PaymentModeBadge';
import { FontFamily, IosShadow, Radii, Spacing } from '@/constants/theme';
import { useKeyboardInset } from '@/hooks/use-keyboard-inset';
import { useTheme } from '@/hooks/use-theme';
import { Checklist, PaymentMethod } from '@/types/checklist';
import { formatDateTime, formatPaymentMethod, formatPrice } from '@/utils/checklist-helpers';

interface AddPaymentModalProps {
  checklist: Checklist | null;
  onClose: () => void;
  onAddPayment: (id: string, amount: number, paymentMethod: PaymentMethod) => void;
}

export function AddPaymentModal({ checklist, onClose, onAddPayment }: AddPaymentModalProps) {
  const theme = useTheme();
  const keyboardHeight = useKeyboardInset();
  const [amountText, setAmountText] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (checklist) {
      setAmountText('');
      setPaymentMethod(checklist.paymentMethod === 'gpay' ? 'gpay' : 'cash');
      setError(null);
    }
  }, [checklist]);

  if (!checklist) return null;

  const parsedPreview = Number(amountText.trim().replace(',', '.'));
  const validAddition =
    amountText.trim() !== '' && Number.isFinite(parsedPreview) && parsedPreview > 0
      ? parsedPreview
      : 0;
  const currentBudget = checklist.budget ?? 0;
  const nextBudget = Math.round((currentBudget + validAddition) * 100) / 100;
  const payments = Array.isArray(checklist.payments) ? checklist.payments : [];

  const handleConfirm = () => {
    const trimmed = amountText.trim();
    if (!trimmed) {
      setError('Please enter how much to add.');
      return;
    }

    const parsed = Number(trimmed.replace(',', '.'));
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setError('Amount must be greater than 0.');
      return;
    }

    onAddPayment(checklist.id, parsed, paymentMethod);
    onClose();
  };

  return (
    <Modal visible={Boolean(checklist)} transparent animationType="fade" onRequestClose={onClose}>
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
                <Icon3D name="wallet" size="sm" tone="sage" />
                <Text style={[styles.title, { color: theme.text }]}>Budget & Payments</Text>
              </View>
              <Pressable onPress={onClose} style={({ pressed }) => [pressed && styles.pressed]}>
                <Icon3D name="close" size="xs" tone="stone" />
              </Pressable>
            </View>
            <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
              {checklist.title} • Default: {formatPaymentMethod(checklist.paymentMethod)}
            </Text>

            <ScrollView
              showsVerticalScrollIndicator
              nestedScrollEnabled
              keyboardShouldPersistTaps="handled"
              style={styles.scrollArea}
              contentContainerStyle={styles.scrollContent}>
              <View
                style={[
                  styles.budgetBox,
                  {
                    backgroundColor: theme.backgroundElement,
                    borderColor: theme.border,
                  },
                ]}>
                <View style={styles.budgetRow}>
                  <Text style={[styles.budgetLabel, { color: theme.textSecondary }]}>
                    Current Budget
                  </Text>
                  <Text style={[styles.budgetValue, { color: theme.text }]}>
                    {formatPrice(currentBudget)}
                  </Text>
                </View>
                <View style={styles.budgetRow}>
                  <Text style={[styles.budgetLabel, { color: theme.textSecondary }]}>
                    New Budget
                  </Text>
                  <Text style={[styles.budgetValue, { color: theme.primary }]}>
                    {formatPrice(nextBudget)}
                  </Text>
                </View>
              </View>

              <View style={styles.fieldGroup}>
                <Text style={[styles.label, { color: theme.textSecondary }]}>
                  How much to add?
                </Text>
                <TextInput
                  value={amountText}
                  onChangeText={(value) => {
                    setAmountText(value);
                    if (error) setError(null);
                  }}
                  placeholder="Enter amount (e.g., 250.00)"
                  placeholderTextColor={theme.textSecondary}
                  keyboardType="decimal-pad"
                  returnKeyType="done"
                  onSubmitEditing={handleConfirm}
                  style={[
                    styles.input,
                    {
                      backgroundColor: theme.inputBg,
                      color: theme.text,
                      borderColor: error ? theme.danger : theme.border,
                    },
                  ]}
                  accessibilityLabel="Amount to add to budget"
                />
                {error ? <Text style={[styles.errorText, { color: theme.danger }]}>{error}</Text> : null}
              </View>

              <View style={styles.fieldGroup}>
                <Text style={[styles.label, { color: theme.textSecondary }]}>Payment Through</Text>
                <PaymentModeSelector value={paymentMethod} onChange={setPaymentMethod} />
              </View>

              <View style={styles.actionsRow}>
                <Pressable
                  onPress={onClose}
                  style={({ pressed }) => [
                    styles.button,
                    { backgroundColor: theme.backgroundElement },
                    pressed && styles.pressed,
                  ]}>
                  <Text style={[styles.buttonText, { color: theme.text }]}>Cancel</Text>
                </Pressable>

                <BlueGradientButton
                  onPress={handleConfirm}
                  height={44}
                  borderRadius={Radii.button}
                  style={styles.confirmBtn}>
                  <Text style={[styles.buttonText, { color: theme.primaryText }]}>
                    Add to Budget
                  </Text>
                </BlueGradientButton>
              </View>

              {payments.length > 0 ? (
                <View style={[styles.historySection, { borderTopColor: theme.border }]}>
                  <Text style={[styles.historyTitle, { color: theme.text }]}>
                    Payment Log ({payments.length})
                  </Text>
                  <View style={styles.historyList}>
                    {payments
                      .slice()
                      .reverse()
                      .map((entry) => (
                        <View
                          key={entry.id}
                          style={[
                            styles.historyRow,
                            { backgroundColor: theme.inputBg, borderColor: theme.border },
                          ]}>
                          <View style={styles.historyLeft}>
                            <View style={styles.historyTop}>
                              <Text style={[styles.historyNote, { color: theme.text }]}>
                                {entry.note ?? 'Payment'}
                              </Text>
                              <PaymentModeBadge method={entry.paymentMethod} compact />
                            </View>
                            <ActorBadge
                              actor={entry.addedBy ?? checklist.createdBy}
                              prefix="Added by"
                            />
                            <Text style={[styles.historyTime, { color: theme.textSecondary }]}>
                              {formatDateTime(entry.timestamp)}
                            </Text>
                          </View>
                          <Text style={[styles.historyAmount, { color: theme.primary }]}>
                            +{formatPrice(entry.amount)}
                          </Text>
                        </View>
                      ))}
                  </View>
                </View>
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
    padding: Spacing.three,
  },
  card: {
    width: '100%',
    maxWidth: 430,
    maxHeight: '88%',
    borderRadius: Radii.modal,
    borderWidth: 1,
    padding: Spacing.four,
    gap: 12,
  },
  scrollArea: {
    flexGrow: 0,
    flexShrink: 1,
  },
  scrollContent: {
    gap: 14,
    paddingBottom: 4,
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
    fontFamily: FontFamily.extrabold,
    fontSize: 18,
  },
  subtitle: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
    marginTop: -4,
  },
  budgetBox: {
    borderRadius: Radii.inner,
    borderWidth: 1,
    padding: 12,
    gap: 6,
  },
  budgetRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  budgetLabel: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
  },
  budgetValue: {
    fontFamily: FontFamily.extrabold,
    fontSize: 15,
  },
  fieldGroup: {
    gap: 6,
  },
  label: {
    fontFamily: FontFamily.semibold,
    fontSize: 11,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  input: {
    height: 46,
    borderRadius: Radii.input,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontFamily: FontFamily.semibold,
    fontSize: 16,
  },
  errorText: {
    fontFamily: FontFamily.semibold,
    fontSize: 13,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  button: {
    flex: 0.85,
    height: 44,
    borderRadius: Radii.button,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmBtn: {
    flex: 1.15,
  },
  buttonText: {
    fontFamily: FontFamily.bold,
    fontSize: 14,
  },
  historySection: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 12,
    gap: 10,
  },
  historyTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 14,
  },
  historyList: {
    gap: 8,
  },
  historyRow: {
    borderRadius: Radii.inner,
    borderWidth: 1,
    padding: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  historyLeft: {
    flex: 1,
    gap: 5,
  },
  historyTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  historyNote: {
    fontFamily: FontFamily.bold,
    fontSize: 13.5,
  },
  historyTime: {
    fontFamily: FontFamily.regular,
    fontSize: 11.5,
  },
  historyAmount: {
    fontFamily: FontFamily.extrabold,
    fontSize: 14.5,
  },
  pressed: {
    opacity: 0.78,
  },
});
