import { useEffect, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { BlueGradientButton } from '@/components/ui/BlueGradientButton';
import { Icon3D } from '@/components/ui/Icon3D';
import { KeyboardModalShell } from '@/components/ui/KeyboardModalShell';
import { PaymentModeSelector } from '@/components/ui/PaymentModeBadge';
import { FontFamily, Radii, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { Checklist, PaymentMethod } from '@/types/checklist';

interface EditChecklistModalProps {
  checklist: Checklist | null;
  onClose: () => void;
  onSave: (
    id: string,
    updates: {
      title: string;
      budget: number;
      paymentMethod: PaymentMethod;
    }
  ) => void;
}

export function EditChecklistModal({ checklist, onClose, onSave }: EditChecklistModalProps) {
  const theme = useTheme();
  const [title, setTitle] = useState('');
  const [budgetText, setBudgetText] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (checklist) {
      setTitle(checklist.title);
      setBudgetText(String(checklist.budget ?? checklist.initialPayment ?? 0));
      setPaymentMethod(checklist.paymentMethod);
      setError(null);
    }
  }, [checklist]);

  if (!checklist) return null;

  const handleSave = () => {
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setError('Checklist name cannot be empty.');
      return;
    }

    const trimmedBudget = budgetText.trim();
    const parsedBudget = Number(trimmedBudget.replace(',', '.'));
    if (!trimmedBudget || !Number.isFinite(parsedBudget) || parsedBudget < 0) {
      setError('Please enter a valid budget amount (0 or greater).');
      return;
    }

    onSave(checklist.id, {
      title: trimmedTitle,
      budget: Math.round(parsedBudget * 100) / 100,
      paymentMethod,
    });
    onClose();
  };

  return (
    <KeyboardModalShell
      visible={Boolean(checklist)}
      onClose={onClose}
      maxWidth={410}
      maxHeightRatio={0.9}
      cardStyle={styles.cardOverride}>
      <View style={styles.headerRow}>
              <View style={styles.titleRow}>
                <Icon3D name="edit" size="sm" tone="slate" />
                <Text style={[styles.title, { color: theme.text }]}>Edit Checklist Details</Text>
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
              <View style={styles.fieldGroup}>
                <Text style={[styles.label, { color: theme.textSecondary }]}>Checklist Name</Text>
                <TextInput
                  value={title}
                  onChangeText={(value) => {
                    setTitle(value);
                    if (error) setError(null);
                  }}
                  placeholder="e.g., Weekly Groceries"
                  placeholderTextColor={theme.placeholder}
                  style={[
                    styles.input,
                    {
                      backgroundColor: theme.modalInputBg,
                      color: theme.text,
                      borderColor: theme.inputBorder,
                    },
                  ]}
                  accessibilityLabel="Edit checklist name"
                />
              </View>

              <View style={styles.fieldGroup}>
                <Text style={[styles.label, { color: theme.textSecondary }]}>Overall Budget</Text>
                <TextInput
                  value={budgetText}
                  onChangeText={(value) => {
                    setBudgetText(value);
                    if (error) setError(null);
                  }}
                  placeholder="e.g., 1000"
                  placeholderTextColor={theme.placeholder}
                  keyboardType="decimal-pad"
                  style={[
                    styles.input,
                    {
                      backgroundColor: theme.modalInputBg,
                      color: theme.text,
                      borderColor: theme.inputBorder,
                    },
                  ]}
                  accessibilityLabel="Edit overall budget"
                />
              </View>

              <View style={styles.fieldGroup}>
                <Text style={[styles.label, { color: theme.textSecondary }]}>Payment Through</Text>
                <PaymentModeSelector value={paymentMethod} onChange={setPaymentMethod} />
              </View>

              {error ? <Text style={[styles.errorText, { color: theme.danger }]}>{error}</Text> : null}

              <View style={styles.actionsRow}>
                <Pressable
                  onPress={onClose}
                  style={({ pressed }) => [
                    styles.button,
                    { backgroundColor: theme.lightBlue },
                    pressed && styles.pressed,
                  ]}>
                  <Text style={[styles.buttonText, { color: theme.deepSlate }]}>Cancel</Text>
                </Pressable>

                <BlueGradientButton
                  onPress={handleSave}
                  height={44}
                  borderRadius={Radii.button}
                  style={styles.saveBtn}>
                  <Text style={[styles.buttonText, { color: theme.primaryText }]}>Save Details</Text>
                </BlueGradientButton>
              </View>
      </ScrollView>
    </KeyboardModalShell>
  );
}

const styles = StyleSheet.create({
  cardOverride: {
    padding: Spacing.four,
    gap: 14,
  },
  scrollArea: {
    flexGrow: 0,
    flexShrink: 1,
  },
  scrollContent: {
    gap: 14,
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
    fontFamily: FontFamily.medium,
    fontSize: 15,
  },
  errorText: {
    fontFamily: FontFamily.semibold,
    fontSize: 13,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 2,
  },
  button: {
    flex: 0.85,
    height: 44,
    borderRadius: Radii.button,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtn: {
    flex: 1.15,
  },
  buttonText: {
    fontFamily: FontFamily.bold,
    fontSize: 14,
  },
  pressed: {
    opacity: 0.78,
  },
});
