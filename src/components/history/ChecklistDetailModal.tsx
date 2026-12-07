import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Icon3D } from '@/components/ui/Icon3D';
import { PaymentModeBadge } from '@/components/ui/PaymentModeBadge';
import { FontFamily, Radii, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { Checklist, PaymentEntry } from '@/types/checklist';
import {
  formatDateTime,
  formatItemWeight,
  formatPaymentMethod,
  formatPrice,
  formatQuantity,
  formatWeightKg,
  getChecklistStats,
  roundCurrency,
} from '@/utils/checklist-helpers';

interface ChecklistDetailModalProps {
  checklist: Checklist | null;
  onClose: () => void;
}

export function ChecklistDetailModal({ checklist, onClose }: ChecklistDetailModalProps) {
  const theme = useTheme();

  if (!checklist) return null;

  const stats = getChecklistStats(checklist);
  const displayDate = checklist.completedAt ?? checklist.createdAt;
  const isOverBudget = stats.remainingAmount < 0;

  const payments: PaymentEntry[] =
    Array.isArray(checklist.payments) && checklist.payments.length > 0
      ? checklist.payments
      : stats.overallBudget > 0
        ? [
            {
              id: `${checklist.id}-fallback`,
              amount: stats.overallBudget,
              paymentMethod: checklist.paymentMethod,
              timestamp: checklist.createdAt,
              note: 'Initial Payment',
            },
          ]
        : [];

  const totalPayments = roundCurrency(
    payments.reduce(
      (sum, entry) =>
        sum + (typeof entry.amount === 'number' && Number.isFinite(entry.amount) ? entry.amount : 0),
      0
    )
  );

  return (
    <Modal visible={Boolean(checklist)} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable
          onPress={(e) => e.stopPropagation()}
          style={[
            styles.sheet,
            {
              backgroundColor: theme.cardSolid,
              borderColor: theme.border,
            },
          ]}>
          <View style={styles.topHeader}>
            <View style={styles.titleCol}>
              <View style={styles.badgesRow}>
                <View
                  style={[
                    styles.pill,
                    {
                      backgroundColor: checklist.isCompleted ? theme.successBg : theme.accentBg,
                    },
                  ]}>
                  <Text
                    style={[
                      styles.pillText,
                      { color: checklist.isCompleted ? theme.success : theme.accent },
                    ]}>
                    {checklist.isCompleted ? 'Completed' : 'Active'}
                  </Text>
                </View>
                <PaymentModeBadge method={checklist.paymentMethod} compact />
              </View>

              <Text style={[styles.title, { color: theme.text }]}>{checklist.title}</Text>
              <Text style={[styles.dateText, { color: theme.textSecondary }]}>
                {checklist.isCompleted ? 'Completed' : 'Created'} {formatDateTime(displayDate)}
                {stats.totalKg > 0 ? ` • ${formatWeightKg(stats.totalKg)}` : ''}
              </Text>
            </View>

            <Pressable
              onPress={onClose}
              accessibilityLabel="Close checklist details">
              <Icon3D name="close" size="sm" tone="stone" />
            </Pressable>
          </View>

          <ScrollView
            style={styles.bodyScroll}
            contentContainerStyle={styles.bodyContent}
            showsVerticalScrollIndicator={false}>
            {/* Checklist Budget & Count Details */}
            <View
              style={[
                styles.metricsGrid,
                {
                  backgroundColor: theme.backgroundElement,
                  borderColor: theme.border,
                },
              ]}>
              <View style={styles.metricCell}>
                <Text style={[styles.metricLabel, { color: theme.textSecondary }]}>
                  No. of Items
                </Text>
                <Text style={[styles.metricValue, { color: theme.text }]}>
                  {stats.purchasedCount}/{stats.totalItems}
                </Text>
              </View>
              <View style={styles.metricCell}>
                <Text style={[styles.metricLabel, { color: theme.textSecondary }]}>
                  Overall Budget
                </Text>
                <Text style={[styles.metricValue, { color: theme.text }]}>
                  {formatPrice(stats.overallBudget)}
                </Text>
              </View>
              <View style={styles.metricCell}>
                <Text style={[styles.metricLabel, { color: theme.textSecondary }]}>Purchased</Text>
                <Text style={[styles.metricValue, { color: theme.primary }]}>
                  {formatPrice(stats.totalSpent)}
                </Text>
              </View>
              <View style={styles.metricCell}>
                <Text style={[styles.metricLabel, { color: theme.textSecondary }]}>Remaining</Text>
                <Text
                  style={[
                    styles.metricValue,
                    { color: isOverBudget ? theme.danger : theme.success },
                  ]}>
                  {formatPrice(stats.remainingAmount)}
                </Text>
              </View>
            </View>

            {/* Items List Section */}
            <View style={styles.sectionBlock}>
              <View style={styles.sectionHeaderRow}>
                <Text style={[styles.sectionHeading, { color: theme.text }]}>
                  Items ({checklist.items.length})
                </Text>
                <Text style={[styles.sectionSubTotal, { color: theme.primary }]}>
                  Total: {formatPrice(stats.totalSpent)}
                </Text>
              </View>

              {checklist.items.length === 0 ? (
                <View style={[styles.emptyBox, { borderColor: theme.border }]}>
                  <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
                    No items were added to this checklist.
                  </Text>
                </View>
              ) : (
                <View style={styles.sectionList}>
                  {checklist.items.map((item) => {
                    const weightLabel = formatItemWeight(item);
                    return (
                    <View
                      key={item.id}
                      style={[
                        styles.itemRow,
                        {
                          backgroundColor: theme.inputBg,
                          borderColor: theme.border,
                        },
                      ]}>
                      <View style={styles.itemLeft}>
                        <View style={styles.itemTopLine}>
                          <Text style={[styles.itemName, { color: theme.text }]}>
                            {item.isPurchased ? '✓ ' : '• '}
                            {item.name}
                          </Text>
                          {item.category ? (
                            <View style={[styles.itemCatPill, { backgroundColor: theme.secondaryBg }]}>
                              <Text style={[styles.itemCatPillText, { color: theme.secondary }]}>
                                {item.category}
                              </Text>
                            </View>
                          ) : null}
                        </View>
                        <Text style={[styles.itemMeta, { color: theme.textSecondary }]}>
                          Qty: {formatQuantity(item.quantity)}
                          {weightLabel ? ` • ${weightLabel}` : ''}
                        </Text>
                      </View>

                      <View
                        style={[
                          styles.itemPriceBadge,
                          {
                            backgroundColor: !item.isPurchased
                              ? theme.warningBg
                              : item.inBill
                                ? theme.secondaryBg
                                : theme.successBg,
                          },
                        ]}>
                        <Text
                          style={[
                            styles.itemPriceText,
                            {
                              color: !item.isPurchased
                                ? theme.warning
                                : item.inBill
                                  ? theme.secondary
                                  : theme.success,
                            },
                          ]}>
                          {!item.isPurchased
                            ? 'Pending'
                            : item.inBill
                              ? 'In Bill'
                              : item.price !== null
                                ? formatPrice(item.price)
                                : '0.00'}
                        </Text>
                      </View>
                    </View>
                    );
                  })}
                </View>
              )}
            </View>

            {/* Category In-Bill Amounts Section */}
            {checklist.categoryInBillTotals &&
            Object.keys(checklist.categoryInBillTotals).length > 0 ? (
              <View style={styles.sectionBlock}>
                <View style={styles.sectionHeaderRow}>
                  <Text style={[styles.sectionHeading, { color: theme.text }]}>
                    Category In-Bill Totals
                  </Text>
                  <Text style={[styles.sectionSubTotal, { color: theme.primary }]}>
                    Total: {formatPrice(stats.categoryInBillSpent)}
                  </Text>
                </View>

                <View style={styles.sectionList}>
                  {Object.entries(checklist.categoryInBillTotals).map(([catName, amount]) => (
                    <View
                      key={catName}
                      style={[
                        styles.paymentRow,
                        {
                          backgroundColor: theme.inputBg,
                          borderColor: theme.border,
                        },
                      ]}>
                      <Text style={[styles.paymentNote, { color: theme.text }]}>{catName}</Text>
                      <Text style={[styles.paymentAmount, { color: theme.primary }]}>
                        {formatPrice(amount)}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>
            ) : null}

            {/* Budget Payments Section */}
            <View style={styles.sectionBlock}>
              <View style={styles.sectionHeaderRow}>
                <Text style={[styles.sectionHeading, { color: theme.text }]}>
                  Budget Payments ({payments.length})
                </Text>
                <Text style={[styles.sectionSubTotal, { color: theme.success }]}>
                  Total: {formatPrice(totalPayments)}
                </Text>
              </View>

              {payments.length === 0 ? (
                <View style={[styles.emptyBox, { borderColor: theme.border }]}>
                  <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
                    No budget payments recorded for this checklist.
                  </Text>
                </View>
              ) : (
                <View style={styles.sectionList}>
                  {payments.map((entry) => (
                    <View
                      key={entry.id}
                      style={[
                        styles.paymentRow,
                        {
                          backgroundColor: theme.inputBg,
                          borderColor: theme.border,
                        },
                      ]}>
                      <View style={styles.paymentLeft}>
                        <View style={styles.paymentTopLine}>
                          <Text style={[styles.paymentNote, { color: theme.text }]}>
                            {entry.note ?? 'Payment'}
                          </Text>
                          <PaymentModeBadge method={entry.paymentMethod} compact />
                        </View>
                        <Text style={[styles.paymentTime, { color: theme.textSecondary }]}>
                          {formatDateTime(entry.timestamp)}
                        </Text>
                      </View>

                      <Text style={[styles.paymentAmount, { color: theme.primary }]}>
                        +{formatPrice(entry.amount)}
                      </Text>
                    </View>
                  ))}

                  <View
                    style={[
                      styles.totalRow,
                      {
                        backgroundColor: theme.primaryBg,
                        borderColor: theme.primary,
                      },
                    ]}>
                    <Text style={[styles.totalLabel, { color: theme.primary }]}>
                      Total Budget Payments
                    </Text>
                    <Text style={[styles.totalValue, { color: theme.primary }]}>
                      {formatPrice(totalPayments)}
                    </Text>
                  </View>
                </View>
              )}
            </View>
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    borderWidth: 1,
    padding: Spacing.three + 4,
    maxHeight: '88%',
    gap: 12,
  },
  topHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
  },
  titleCol: {
    flex: 1,
    gap: 5,
  },
  badgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  pill: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: Radii.badge,
  },
  pillText: {
    fontFamily: FontFamily.bold,
    fontSize: 11,
  },
  title: {
    fontFamily: FontFamily.extrabold,
    fontSize: 20,
  },
  dateText: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bodyScroll: {
    flexGrow: 0,
  },
  bodyContent: {
    gap: 16,
    paddingBottom: 12,
  },
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    borderRadius: Radii.inner,
    borderWidth: 1,
    padding: 10,
    gap: 8,
  },
  metricCell: {
    width: '47%',
    gap: 2,
  },
  metricLabel: {
    fontFamily: FontFamily.semibold,
    fontSize: 11,
    textTransform: 'uppercase',
  },
  metricValue: {
    fontFamily: FontFamily.extrabold,
    fontSize: 15,
  },
  sectionBlock: {
    gap: 8,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionHeading: {
    fontFamily: FontFamily.bold,
    fontSize: 15,
  },
  sectionSubTotal: {
    fontFamily: FontFamily.extrabold,
    fontSize: 13,
  },
  sectionList: {
    gap: 8,
  },
  emptyBox: {
    borderRadius: Radii.inner,
    borderWidth: 1,
    padding: 16,
    alignItems: 'center',
  },
  emptyText: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
  },
  itemRow: {
    borderRadius: Radii.inner,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  itemLeft: {
    flex: 1,
    gap: 4,
  },
  itemTopLine: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  itemCatPill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: Radii.badge,
  },
  itemCatPillText: {
    fontFamily: FontFamily.bold,
    fontSize: 10,
    includeFontPadding: false,
  },
  itemName: {
    fontFamily: FontFamily.bold,
    fontSize: 14,
  },
  itemMeta: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
  },
  itemPriceBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 7,
  },
  itemPriceText: {
    fontFamily: FontFamily.bold,
    fontSize: 12,
  },
  paymentRow: {
    borderRadius: Radii.inner,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  paymentLeft: {
    flex: 1,
    gap: 3,
  },
  paymentTopLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  paymentNote: {
    fontFamily: FontFamily.bold,
    fontSize: 14,
  },
  methodBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: Radii.badge,
  },
  methodBadgeText: {
    fontFamily: FontFamily.bold,
    fontSize: 10,
  },
  paymentTime: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
  },
  paymentAmount: {
    fontFamily: FontFamily.extrabold,
    fontSize: 14,
  },
  totalRow: {
    borderRadius: Radii.inner,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  totalLabel: {
    fontFamily: FontFamily.bold,
    fontSize: 13,
  },
  totalValue: {
    fontFamily: FontFamily.extrabold,
    fontSize: 15,
  },
});
