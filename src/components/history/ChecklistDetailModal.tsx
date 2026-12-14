import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { UserAvatar } from '@/components/menu/UserAvatar';
import { ActorBadge } from '@/components/ui/ActorBadge';
import { Icon3D } from '@/components/ui/Icon3D';
import { PaymentModeBadge } from '@/components/ui/PaymentModeBadge';
import { FontFamily, IosShadow, Radii, Spacing, getCategoryChipColors } from '@/constants/theme';
import { useResponsive } from '@/hooks/use-responsive';
import { useTheme, useThemeMode } from '@/hooks/use-theme';
import { Checklist, PaymentEntry } from '@/types/checklist';
import {
  formatDateTime,
  formatItemWeight,
  formatPrice,
  formatQuantity,
  formatWeightKg,
  getChecklistStats,
  roundCurrency,
  summarizeMemberPermissions,
} from '@/utils/checklist-helpers';

interface ChecklistDetailModalProps {
  checklist: Checklist | null;
  onClose: () => void;
}

export function ChecklistDetailModal({ checklist, onClose }: ChecklistDetailModalProps) {
  const theme = useTheme();
  const { isDark } = useThemeMode();
  const { isTablet, cardPadding } = useResponsive();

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
              addedBy: checklist.createdBy,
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
      <View style={[styles.backdrop, { backgroundColor: theme.modalBackdrop }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View
          style={[
            styles.sheet,
            IosShadow,
            isTablet && styles.sheetTablet,
            {
              backgroundColor: theme.cardSolid,
              borderColor: theme.border,
              padding: cardPadding + 2,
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
              <ActorBadge actor={checklist.createdBy} prefix="Created by" showShop />
              <Text style={[styles.dateText, { color: theme.textSecondary }]}>
                {checklist.isCompleted ? 'Completed' : 'Created'} {formatDateTime(displayDate)}
                {stats.totalKg > 0 ? ` • ${formatWeightKg(stats.totalKg)}` : ''}
              </Text>
            </View>

            <Pressable
              onPress={onClose}
              hitSlop={8}
              accessibilityLabel="Close checklist details">
              <Icon3D name="close" size="sm" tone="stone" />
            </Pressable>
          </View>

          <ScrollView
            style={styles.bodyScroll}
            contentContainerStyle={styles.bodyContent}
            nestedScrollEnabled
            showsVerticalScrollIndicator>
            {/* Checklist Budget & Count Details */}
            <View
              style={[
                styles.metricsGrid,
                {
                  backgroundColor: theme.elevatedSurface,
                  borderColor: theme.border,
                },
              ]}>
              <View style={[styles.metricCell, isTablet && styles.metricCellTablet]}>
                <Text style={[styles.metricLabel, { color: theme.textSecondary }]}>
                  No. of Items
                </Text>
                <Text style={[styles.metricValue, { color: theme.text }]}>
                  {stats.purchasedCount}/{stats.totalItems}
                </Text>
              </View>
              <View style={[styles.metricCell, isTablet && styles.metricCellTablet]}>
                <Text style={[styles.metricLabel, { color: theme.textSecondary }]}>
                  Overall Budget
                </Text>
                <Text style={[styles.metricValue, { color: theme.text }]}>
                  {formatPrice(stats.overallBudget)}
                </Text>
              </View>
              <View style={[styles.metricCell, isTablet && styles.metricCellTablet]}>
                <Text style={[styles.metricLabel, { color: theme.textSecondary }]}>Purchased</Text>
                <Text style={[styles.metricValue, { color: theme.deepSlate }]}>
                  {formatPrice(stats.totalSpent)}
                </Text>
              </View>
              <View style={[styles.metricCell, isTablet && styles.metricCellTablet]}>
                <Text style={[styles.metricLabel, { color: theme.textSecondary }]}>Remaining</Text>
                <Text
                  style={[
                    styles.metricValue,
                    { color: isOverBudget ? theme.dangerText : theme.success },
                  ]}>
                  {formatPrice(stats.remainingAmount)}
                </Text>
              </View>
            </View>

            {/* Group Members Section */}
            {Array.isArray(checklist.members) && checklist.members.length > 0 ? (
              <View style={styles.sectionBlock}>
                <View style={styles.sectionHeaderRow}>
                  <Text style={[styles.sectionHeading, { color: theme.text }]}>
                    Group Members ({checklist.members.length})
                  </Text>
                </View>
                <View style={styles.sectionList}>
                  {checklist.members.map((member) => (
                    <View
                      key={member.userId}
                      style={[
                        styles.groupMemberRow,
                        {
                          backgroundColor: theme.elevatedSurface,
                          borderColor: theme.border,
                        },
                      ]}>
                      <UserAvatar name={member.name} photo={member.profilePhoto} size={32} />
                      <View style={styles.groupMemberCol}>
                        <Text style={[styles.itemName, { color: theme.text }]} numberOfLines={1}>
                          {member.name}
                          {member.shopName ? ` (${member.shopName})` : ''}
                        </Text>
                        <Text
                          style={[styles.itemMeta, { color: theme.textSecondary }]}
                          numberOfLines={1}>
                          {member.userCode} • {summarizeMemberPermissions(member.permissions)}
                        </Text>
                      </View>
                    </View>
                  ))}
                </View>
              </View>
            ) : null}

            {/* Items List Section */}
            <View style={styles.sectionBlock}>
              <View style={styles.sectionHeaderRow}>
                <Text style={[styles.sectionHeading, { color: theme.text }]}>
                  Items ({checklist.items.length})
                </Text>
                <Text style={[styles.sectionSubTotal, { color: theme.deepSlate }]}>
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
                    const catColors = item.category
                      ? getCategoryChipColors(item.category, isDark)
                      : null;
                    return (
                      <View
                        key={item.id}
                        style={[
                          styles.itemRow,
                          {
                            backgroundColor: item.isPurchased
                              ? theme.successBg
                              : theme.elevatedSurface,
                            borderColor: item.isPurchased
                              ? theme.cashGreenBorder
                              : theme.border,
                          },
                        ]}>
                        <View style={styles.itemLeft}>
                          <View style={styles.itemTopLine}>
                            <Text style={[styles.itemName, { color: theme.text }]}>
                              {item.isPurchased ? '✓ ' : '• '}
                              {item.name}
                            </Text>
                            {item.category && catColors ? (
                              <View
                                style={[
                                  styles.itemCatPill,
                                  {
                                    backgroundColor: catColors.bg,
                                    borderColor: catColors.border,
                                    borderWidth: 1,
                                  },
                                ]}>
                                <Text style={[styles.itemCatPillText, { color: catColors.text }]}>
                                  {item.category}
                                </Text>
                              </View>
                            ) : null}
                          </View>
                          <Text style={[styles.itemMeta, { color: theme.textSecondary }]}>
                            Qty: {formatQuantity(item.quantity)}
                            {weightLabel ? ` • ${weightLabel}` : ''}
                          </Text>
                          <ActorBadge actor={item.addedBy} prefix="Added by" />
                        </View>

                        <View
                          style={[
                            styles.itemPriceBadge,
                            {
                              backgroundColor: !item.isPurchased
                                ? theme.warningBg
                                : item.inBill
                                  ? theme.primaryBg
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
                                    ? theme.deepSlate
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
                          backgroundColor: theme.elevatedSurface,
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
                          backgroundColor: theme.elevatedSurface,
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
                        <ActorBadge
                          actor={entry.addedBy ?? checklist.createdBy}
                          prefix="Added by"
                        />
                        <Text style={[styles.paymentTime, { color: theme.textSecondary }]}>
                          {formatDateTime(entry.timestamp)}
                        </Text>
                      </View>

                      <Text style={[styles.paymentAmount, { color: theme.deepSlate }]}>
                        +{formatPrice(entry.amount)}
                      </Text>
                    </View>
                  ))}

                  <View
                    style={[
                      styles.totalRow,
                      {
                        backgroundColor: theme.primaryBg,
                        borderColor: theme.secondaryBorder,
                      },
                    ]}>
                    <Text style={[styles.totalLabel, { color: theme.deepSlate }]}>
                      Total Budget Payments
                    </Text>
                    <Text style={[styles.totalValue, { color: theme.deepSlate }]}>
                      {formatPrice(totalPayments)}
                    </Text>
                  </View>
                </View>
              )}
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  sheet: {
    width: '100%',
    borderTopLeftRadius: Radii.modal,
    borderTopRightRadius: Radii.modal,
    borderWidth: 1,
    padding: Spacing.three + 4,
    maxHeight: '90%',
    gap: 14,
  },
  sheetTablet: {
    maxWidth: 720,
  },
  topHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
  },
  titleCol: {
    flex: 1,
    gap: 7,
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
  bodyScroll: {
    flexGrow: 0,
    flexShrink: 1,
  },
  bodyContent: {
    gap: 18,
    paddingBottom: 14,
  },
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    borderRadius: Radii.inner,
    borderWidth: 1,
    padding: 14,
    gap: 12,
  },
  metricCell: {
    width: '47%',
    gap: 3,
  },
  metricCellTablet: {
    width: '23%',
  },
  metricLabel: {
    fontFamily: FontFamily.semibold,
    fontSize: 11,
    textTransform: 'uppercase',
  },
  metricValue: {
    fontFamily: FontFamily.extrabold,
    fontSize: 16,
  },
  sectionBlock: {
    gap: 10,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionHeading: {
    fontFamily: FontFamily.bold,
    fontSize: 15.5,
  },
  sectionSubTotal: {
    fontFamily: FontFamily.extrabold,
    fontSize: 13.5,
  },
  sectionList: {
    gap: 10,
  },
  emptyBox: {
    borderRadius: Radii.inner,
    borderWidth: 1,
    padding: 18,
    alignItems: 'center',
  },
  emptyText: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
  },
  itemRow: {
    borderRadius: Radii.inner,
    borderWidth: 1,
    paddingHorizontal: 13,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  itemLeft: {
    flex: 1,
    gap: 6,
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
    fontSize: 14.5,
  },
  itemMeta: {
    fontFamily: FontFamily.regular,
    fontSize: 12.5,
  },
  itemPriceBadge: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 7,
  },
  itemPriceText: {
    fontFamily: FontFamily.bold,
    fontSize: 12.5,
  },
  paymentRow: {
    borderRadius: Radii.inner,
    borderWidth: 1,
    paddingHorizontal: 13,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  paymentLeft: {
    flex: 1,
    gap: 5,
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
  paymentTime: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
  },
  paymentAmount: {
    fontFamily: FontFamily.extrabold,
    fontSize: 14.5,
  },
  totalRow: {
    borderRadius: Radii.inner,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  totalLabel: {
    fontFamily: FontFamily.bold,
    fontSize: 13.5,
  },
  totalValue: {
    fontFamily: FontFamily.extrabold,
    fontSize: 15.5,
  },
  groupMemberRow: {
    borderRadius: Radii.inner,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  groupMemberCol: {
    flex: 1,
    gap: 2,
  },
});
