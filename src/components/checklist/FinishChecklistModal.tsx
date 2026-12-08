import { useEffect, useMemo, useState } from 'react';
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
import { Checklist } from '@/types/checklist';
import {
  formatPrice,
  getChecklistStats,
  getInBillCategorySummary,
  roundCurrency,
} from '@/utils/checklist-helpers';

interface FinishChecklistModalProps {
  checklist: Checklist | null;
  onClose: () => void;
  onConfirmFinish: (checklistId: string, categoryInBillTotals: Record<string, number>) => void;
}

/**
 * Shown when finishing a checklist that contains items marked "In Bill".
 * Prompts ONLY for categories that actually have "In Bill" items, then adds
 * those overall bill amounts into totalSpent (reducing remaining budget).
 */
export function FinishChecklistModal({
  checklist,
  onClose,
  onConfirmFinish,
}: FinishChecklistModalProps) {
  const theme = useTheme();
  const keyboardHeight = useKeyboardInset();
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  const inBillGroups = useMemo(
    () => (checklist ? getInBillCategorySummary(checklist) : []),
    [checklist]
  );

  useEffect(() => {
    if (!checklist) return;
    const initial: Record<string, string> = {};
    for (const group of getInBillCategorySummary(checklist)) {
      const existing = checklist.categoryInBillTotals?.[group.category];
      initial[group.category] =
        typeof existing === 'number' && Number.isFinite(existing) ? String(existing) : '';
    }
    setAmounts(initial);
    setError(null);
  }, [checklist]);

  if (!checklist) return null;

  const baseStats = getChecklistStats(checklist);

  let liveInBillTotal = 0;
  for (const group of inBillGroups) {
    const raw = (amounts[group.category] ?? '').trim();
    if (!raw) continue;
    const parsed = Number(raw.replace(',', '.'));
    if (Number.isFinite(parsed) && parsed >= 0) {
      liveInBillTotal += parsed;
    }
  }
  liveInBillTotal = roundCurrency(liveInBillTotal);

  const projectedTotalSpent = roundCurrency(baseStats.directItemsSpent + liveInBillTotal);
  const projectedRemaining = roundCurrency(baseStats.overallBudget - projectedTotalSpent);
  const isOverBudget = projectedRemaining < 0;

  const handleFinish = () => {
    const finalTotals: Record<string, number> = {};

    for (const group of inBillGroups) {
      const raw = (amounts[group.category] ?? '').trim();
      if (!raw) {
        setError(`Please enter the In Bill amount for "${group.category}".`);
        return;
      }
      const parsed = Number(raw.replace(',', '.'));
      if (!Number.isFinite(parsed) || parsed < 0) {
        setError(`Enter a valid amount (0 or greater) for "${group.category}".`);
        return;
      }
      finalTotals[group.category] = roundCurrency(parsed);
    }

    onConfirmFinish(checklist.id, finalTotals);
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
                <Icon3D name="receipt" size="sm" tone="terracotta" />
                <View style={styles.titleCol}>
                  <Text style={[styles.title, { color: theme.text }]}>
                    Enter In-Bill Totals
                  </Text>
                  <Text style={[styles.subtitle, { color: theme.textSecondary }]} numberOfLines={1}>
                    {checklist.title}
                  </Text>
                </View>
              </View>
              <Pressable onPress={onClose} style={({ pressed }) => [pressed && styles.pressed]}>
                <Icon3D name="close" size="xs" tone="stone" />
              </Pressable>
            </View>

            <Text style={[styles.helperCopy, { color: theme.textSecondary }]}>
              Enter the overall bill amount for each category that has "In Bill" items. It will be
              deducted from your remaining budget.
            </Text>

            <ScrollView
              style={styles.groupsScroll}
              contentContainerStyle={styles.groupsContent}
              nestedScrollEnabled
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator>
              {inBillGroups.map((group) => {
                const itemNamesPreview = group.items
                  .slice(0, 3)
                  .map((i) => i.name)
                  .join(', ');
                const extraCount = group.items.length > 3 ? ` +${group.items.length - 3} more` : '';

                return (
                  <View
                    key={group.category}
                    style={[
                      styles.categoryBox,
                      {
                        backgroundColor: theme.inputBg,
                        borderColor: theme.border,
                      },
                    ]}>
                    <View style={styles.categoryTopRow}>
                      <Text style={[styles.categoryName, { color: theme.text }]}>
                        {group.category}
                      </Text>
                      <View style={[styles.countPill, { backgroundColor: theme.secondaryBg }]}>
                        <Text style={[styles.countPillText, { color: theme.secondary }]}>
                          {group.count} In Bill
                        </Text>
                      </View>
                    </View>

                    <Text style={[styles.itemsPreview, { color: theme.textSecondary }]} numberOfLines={2}>
                      {itemNamesPreview}
                      {extraCount}
                    </Text>

                    <TextInput
                      value={amounts[group.category] ?? ''}
                      onChangeText={(value) => {
                        setAmounts((prev) => ({ ...prev, [group.category]: value }));
                        if (error) setError(null);
                      }}
                      placeholder={`Overall ${group.category} bill amount`}
                      placeholderTextColor={theme.textSecondary}
                      keyboardType="decimal-pad"
                      style={[
                        styles.input,
                        {
                          backgroundColor: theme.cardSolid,
                          color: theme.text,
                          borderColor: theme.border,
                        },
                      ]}
                      accessibilityLabel={`Overall In Bill amount for ${group.category}`}
                    />
                  </View>
                );
              })}

              <View
                style={[
                  styles.summaryCard,
                  {
                    backgroundColor: theme.backgroundElement,
                    borderColor: theme.border,
                  },
                ]}>
                <View style={styles.summaryRow}>
                  <Text style={[styles.summaryLabel, { color: theme.textSecondary }]}>
                    Overall Budget
                  </Text>
                  <Text style={[styles.summaryValue, { color: theme.text }]}>
                    {formatPrice(baseStats.overallBudget)}
                  </Text>
                </View>
                <View style={styles.summaryRow}>
                  <Text style={[styles.summaryLabel, { color: theme.textSecondary }]}>
                    Direct Item Prices
                  </Text>
                  <Text style={[styles.summaryValue, { color: theme.text }]}>
                    {formatPrice(baseStats.directItemsSpent)}
                  </Text>
                </View>
                <View style={styles.summaryRow}>
                  <Text style={[styles.summaryLabel, { color: theme.textSecondary }]}>
                    Category In-Bill Total
                  </Text>
                  <Text style={[styles.summaryValue, { color: theme.secondary }]}>
                    {formatPrice(liveInBillTotal)}
                  </Text>
                </View>
                <View style={[styles.divider, { backgroundColor: theme.border }]} />
                <View style={styles.summaryRow}>
                  <Text style={[styles.summaryBoldLabel, { color: theme.text }]}>
                    Remaining After Finish
                  </Text>
                  <Text
                    style={[
                      styles.summaryBoldValue,
                      { color: isOverBudget ? theme.danger : theme.success },
                    ]}>
                    {formatPrice(projectedRemaining)}
                  </Text>
                </View>
              </View>
            </ScrollView>

            {error ? <Text style={[styles.errorText, { color: theme.danger }]}>{error}</Text> : null}

            <View style={styles.actionsRow}>
              <Pressable
                onPress={onClose}
                style={({ pressed }) => [
                  styles.cancelBtn,
                  { backgroundColor: theme.backgroundElement, borderColor: theme.border },
                  pressed && styles.pressed,
                ]}>
                <Text style={[styles.btnText, { color: theme.text }]}>Cancel</Text>
              </Pressable>

              <BlueGradientButton
                onPress={handleFinish}
                height={46}
                borderRadius={Radii.button}
                style={styles.finishBtn}>
                <Icon3D name="check" size="xs" tone="espresso" />
                <Text style={[styles.btnText, { color: theme.primaryText }]}>
                  Finish Checklist
                </Text>
              </BlueGradientButton>
            </View>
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
    padding: Spacing.three + 4,
    gap: 12,
  },
  headerRow: {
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
  titleCol: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontFamily: FontFamily.extrabold,
    fontSize: 18,
  },
  subtitle: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
  },
  helperCopy: {
    fontFamily: FontFamily.regular,
    fontSize: 12.5,
    lineHeight: 18,
  },
  groupsScroll: {
    flexGrow: 0,
    flexShrink: 1,
  },
  groupsContent: {
    gap: 10,
  },
  categoryBox: {
    borderRadius: Radii.card,
    borderWidth: 1,
    padding: 12,
    gap: 7,
  },
  categoryTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  categoryName: {
    fontFamily: FontFamily.bold,
    fontSize: 15,
  },
  countPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radii.badge,
  },
  countPillText: {
    fontFamily: FontFamily.bold,
    fontSize: 11,
  },
  itemsPreview: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
  },
  input: {
    height: 44,
    borderRadius: Radii.input,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontFamily: FontFamily.semibold,
    fontSize: 15,
  },
  summaryCard: {
    borderRadius: Radii.card,
    borderWidth: 1,
    padding: 12,
    gap: 6,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  summaryLabel: {
    fontFamily: FontFamily.medium,
    fontSize: 12.5,
  },
  summaryValue: {
    fontFamily: FontFamily.bold,
    fontSize: 13.5,
  },
  divider: {
    height: 1,
    marginVertical: 2,
  },
  summaryBoldLabel: {
    fontFamily: FontFamily.bold,
    fontSize: 13.5,
  },
  summaryBoldValue: {
    fontFamily: FontFamily.extrabold,
    fontSize: 15,
  },
  errorText: {
    fontFamily: FontFamily.semibold,
    fontSize: 12.5,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  cancelBtn: {
    flex: 0.8,
    height: 46,
    borderRadius: Radii.button,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  finishBtn: {
    flex: 1.2,
  },
  btnText: {
    fontFamily: FontFamily.bold,
    fontSize: 14,
  },
  pressed: {
    opacity: 0.78,
  },
});
