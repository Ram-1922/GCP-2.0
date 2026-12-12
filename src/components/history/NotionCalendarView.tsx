import { Image } from 'expo-image';
import { memo, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

const CHEVRON_LEFT_ICON = require('@/assets/images/icons/chevronLeft.png');
const CHEVRON_RIGHT_ICON = require('@/assets/images/icons/chevronRight.png');

import { ActorBadge } from '@/components/ui/ActorBadge';
import { AnimatedCardPressable } from '@/components/ui/AnimatedCardPressable';
import { Icon3D } from '@/components/ui/Icon3D';
import { PaymentModeBadge } from '@/components/ui/PaymentModeBadge';
import { FontFamily, IosShadow, Radii, Spacing } from '@/constants/theme';
import { useResponsive } from '@/hooks/use-responsive';
import { useTheme } from '@/hooks/use-theme';
import { Checklist } from '@/types/checklist';
import {
  dateKeyFromParts,
  formatDateTime,
  formatPrice,
  getChecklistStats,
  toLocalDateKey,
} from '@/utils/checklist-helpers';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

interface NotionCalendarViewProps {
  checklists: Checklist[];
  onSelectChecklist: (checklist: Checklist) => void;
}

interface CalendarCell {
  key: string;
  dateKey: string;
  dayNumber: number;
  inCurrentMonth: boolean;
}

export const NotionCalendarView = memo(function NotionCalendarView({
  checklists,
  onSelectChecklist,
}: NotionCalendarViewProps) {
  const theme = useTheme();
  const { isCompact, isTablet, cardPadding, horizontalPadding } = useResponsive();
  const today = useMemo(() => new Date(), []);
  const todayKey = toLocalDateKey(today.getTime());

  const [cursor, setCursor] = useState(() => ({
    year: today.getFullYear(),
    month: today.getMonth(),
  }));
  const [selectedDateKey, setSelectedDateKey] = useState<string>(todayKey);

  const checklistsByDate = useMemo(() => {
    const map: Record<string, Checklist[]> = {};
    for (const list of checklists) {
      const targetTs = list.completedAt ?? list.createdAt;
      const key = toLocalDateKey(targetTs);
      if (!map[key]) map[key] = [];
      map[key].push(list);
    }
    return map;
  }, [checklists]);

  const monthLabel = useMemo(() => {
    return new Date(cursor.year, cursor.month, 1).toLocaleDateString(undefined, {
      month: 'long',
      year: 'numeric',
    });
  }, [cursor.year, cursor.month]);

  const weeks = useMemo(() => {
    const firstDayWeekday = new Date(cursor.year, cursor.month, 1).getDay();
    const daysInMonth = new Date(cursor.year, cursor.month + 1, 0).getDate();
    const daysInPrevMonth = new Date(cursor.year, cursor.month, 0).getDate();

    const cells: CalendarCell[] = [];

    for (let i = firstDayWeekday - 1; i >= 0; i--) {
      const dayNumber = daysInPrevMonth - i;
      const prevMonthDate = new Date(cursor.year, cursor.month - 1, dayNumber);
      const dateKey = dateKeyFromParts(
        prevMonthDate.getFullYear(),
        prevMonthDate.getMonth(),
        prevMonthDate.getDate()
      );
      cells.push({
        key: `prev-${dateKey}`,
        dateKey,
        dayNumber,
        inCurrentMonth: false,
      });
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const dateKey = dateKeyFromParts(cursor.year, cursor.month, day);
      cells.push({
        key: `curr-${dateKey}`,
        dateKey,
        dayNumber: day,
        inCurrentMonth: true,
      });
    }

    const remainder = cells.length % 7;
    if (remainder !== 0) {
      const trailingCount = 7 - remainder;
      for (let day = 1; day <= trailingCount; day++) {
        const nextMonthDate = new Date(cursor.year, cursor.month + 1, day);
        const dateKey = dateKeyFromParts(
          nextMonthDate.getFullYear(),
          nextMonthDate.getMonth(),
          nextMonthDate.getDate()
        );
        cells.push({
          key: `next-${dateKey}`,
          dateKey,
          dayNumber: day,
          inCurrentMonth: false,
        });
      }
    }

    const rows: CalendarCell[][] = [];
    for (let i = 0; i < cells.length; i += 7) {
      rows.push(cells.slice(i, i + 7));
    }
    return rows;
  }, [cursor.year, cursor.month]);

  const goPrevMonth = () => {
    setCursor((prev) =>
      prev.month === 0 ? { year: prev.year - 1, month: 11 } : { year: prev.year, month: prev.month - 1 }
    );
  };

  const goNextMonth = () => {
    setCursor((prev) =>
      prev.month === 11 ? { year: prev.year + 1, month: 0 } : { year: prev.year, month: prev.month + 1 }
    );
  };

  const goToday = () => {
    const now = new Date();
    setCursor({ year: now.getFullYear(), month: now.getMonth() });
    setSelectedDateKey(toLocalDateKey(now.getTime()));
  };

  const selectedDayLists = checklistsByDate[selectedDateKey] ?? [];
  const selectedDayFormatted = useMemo(() => {
    const [y, m, d] = selectedDateKey.split('-').map(Number);
    return new Date(y || 2026, (m || 1) - 1, d || 1).toLocaleDateString(undefined, {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  }, [selectedDateKey]);

  const dayMinHeight = isCompact ? 54 : isTablet ? 74 : 64;

  return (
    <View style={styles.container}>
      <View
        style={[
          styles.calendarCard,
          isTablet && IosShadow,
          !isTablet && styles.cardFlush,
          {
            backgroundColor: theme.card,
            borderColor: theme.border,
          },
        ]}>
        <View style={[styles.toolbar, isCompact && styles.toolbarCompact]}>
          <Text style={[styles.monthTitle, isCompact && styles.monthTitleCompact, { color: theme.text }]}>
            {monthLabel}
          </Text>

          <View style={styles.navControls}>
            <Pressable
              onPress={goToday}
              style={({ pressed }) => [
                styles.todayBtn,
                { backgroundColor: theme.secondaryBg, borderColor: theme.secondaryBorder },
                pressed && styles.pressed,
              ]}>
              <Text style={[styles.todayBtnText, { color: theme.secondary }]}>Today</Text>
            </Pressable>

            <Pressable
              onPress={goPrevMonth}
              style={({ pressed }) => [
                styles.arrowBtn,
                { backgroundColor: theme.backgroundElement, borderColor: theme.border },
                pressed && styles.pressed,
              ]}
              accessibilityLabel="Previous month">
              <Image
                source={CHEVRON_LEFT_ICON}
                contentFit="contain"
                tintColor={theme.text}
                style={{ width: 15, height: 15 }}
              />
            </Pressable>

            <Pressable
              onPress={goNextMonth}
              style={({ pressed }) => [
                styles.arrowBtn,
                { backgroundColor: theme.backgroundElement, borderColor: theme.border },
                pressed && styles.pressed,
              ]}
              accessibilityLabel="Next month">
              <Image
                source={CHEVRON_RIGHT_ICON}
                contentFit="contain"
                tintColor={theme.text}
                style={{ width: 15, height: 15 }}
              />
            </Pressable>
          </View>
        </View>

        <View style={[styles.weekdayRow, { borderColor: theme.border }]}>
          {WEEKDAYS.map((day, idx) => (
            <View
              key={day}
              style={[
                styles.weekdayCell,
                idx < 6 && {
                  borderRightWidth: StyleSheet.hairlineWidth,
                  borderRightColor: theme.border,
                },
              ]}>
              <Text style={[styles.weekdayText, { color: theme.textSecondary }]}>{day}</Text>
            </View>
          ))}
        </View>

        <View style={[styles.gridWrap, { borderColor: theme.border }]}>
          {weeks.map((week, rowIdx) => (
            <View
              key={`week-${rowIdx}`}
              style={[
                styles.weekRow,
                rowIdx < weeks.length - 1 && {
                  borderBottomWidth: StyleSheet.hairlineWidth,
                  borderBottomColor: theme.border,
                },
              ]}>
              {week.map((cell, colIdx) => {
                const dayLists = checklistsByDate[cell.dateKey] ?? [];
                const isToday = cell.dateKey === todayKey;
                const isSelected = cell.dateKey === selectedDateKey;
                const allCompleted =
                  dayLists.length > 0 && dayLists.every((list) => list.isCompleted);

                return (
                  <Pressable
                    key={cell.key}
                    onPress={() => setSelectedDateKey(cell.dateKey)}
                    style={[
                      styles.dayCell,
                      { minHeight: dayMinHeight },
                      colIdx < 6 && {
                        borderRightWidth: StyleSheet.hairlineWidth,
                        borderRightColor: theme.border,
                      },
                      !cell.inCurrentMonth && { backgroundColor: theme.inputBg },
                      isSelected && {
                        backgroundColor: theme.primaryBg,
                      },
                    ]}
                    accessibilityLabel={`${cell.dateKey}, ${dayLists.length} ${dayLists.length === 1 ? 'list' : 'lists'}`}>
                    <View style={styles.dayHeaderRow}>
                      <View
                        style={[
                          styles.dayNumberWrap,
                          isToday && { backgroundColor: theme.primary },
                        ]}>
                        <Text
                          style={[
                            styles.dayNumber,
                            {
                              color: isToday
                                ? theme.primaryText
                                : cell.inCurrentMonth
                                  ? theme.text
                                  : theme.textSecondary,
                              opacity: cell.inCurrentMonth || isToday ? 1 : 0.55,
                            },
                          ]}>
                          {cell.dayNumber}
                        </Text>
                      </View>
                    </View>

                    {dayLists.length > 0 ? (
                      <View style={styles.countBadgeWrap}>
                        <View
                          style={[
                            styles.listCountBadge,
                            {
                              backgroundColor: allCompleted ? theme.successBg : theme.secondaryBg,
                              borderColor: allCompleted
                                ? theme.cashGreenBorder
                                : theme.secondaryBorder,
                            },
                          ]}>
                          <Text
                            style={[
                              styles.listCountBadgeText,
                              { color: allCompleted ? theme.success : theme.secondary },
                            ]}>
                            {dayLists.length}
                          </Text>
                        </View>
                      </View>
                    ) : null}
                  </Pressable>
                );
              })}
            </View>
          ))}
        </View>
      </View>

      {/* Lists on Selected Date */}
      <View
        style={[
          styles.dayAgendaCard,
          isTablet && IosShadow,
          !isTablet && styles.cardFlush,
          {
            backgroundColor: theme.card,
            borderColor: theme.border,
            paddingVertical: cardPadding,
            paddingHorizontal: isTablet ? cardPadding : horizontalPadding,
          },
        ]}>
        <View style={styles.agendaHeader}>
          <View style={styles.agendaHeaderTextCol}>
            <Text style={[styles.agendaTitle, { color: theme.text }]}>{selectedDayFormatted}</Text>
            <Text style={[styles.agendaSubtitle, { color: theme.textSecondary }]}>
              Tap a checklist to view its items and payment details
            </Text>
          </View>
          <View style={[styles.countPill, { backgroundColor: theme.secondaryBg }]}>
            <Text style={[styles.countPillText, { color: theme.secondary }]}>
              {selectedDayLists.length} {selectedDayLists.length === 1 ? 'list' : 'lists'}
            </Text>
          </View>
        </View>

        {selectedDayLists.length === 0 ? (
          <View
            style={[
              styles.emptyDayBox,
              { backgroundColor: theme.inputBg, borderColor: theme.border },
            ]}>
            <Text style={[styles.emptyDayText, { color: theme.textSecondary }]}>
              No checklists recorded on this date.
            </Text>
          </View>
        ) : (
          <View style={styles.agendaList}>
            {selectedDayLists.map((list) => {
              const stats = getChecklistStats(list);
              const isOverBudget = stats.remainingAmount < 0;
              return (
                <AnimatedCardPressable
                  key={list.id}
                  onPress={() => onSelectChecklist(list)}
                  activeBorderColor={theme.primary}
                  style={[
                    styles.agendaItem,
                    {
                      backgroundColor: theme.inputBg,
                      borderColor: theme.border,
                    },
                  ]}>
                  <View style={styles.agendaItemLeft}>
                    <View style={styles.agendaBadges}>
                      <View
                        style={[
                          styles.miniPill,
                          {
                            backgroundColor: list.isCompleted ? theme.successBg : theme.accentBg,
                          },
                        ]}>
                        <Text
                          style={[
                            styles.miniPillText,
                            { color: list.isCompleted ? theme.success : theme.accent },
                          ]}>
                          {list.isCompleted ? 'Completed' : 'Active'}
                        </Text>
                      </View>
                      <PaymentModeBadge method={list.paymentMethod} compact />
                    </View>
                    <Text style={[styles.agendaItemTitle, { color: theme.text }]} numberOfLines={1}>
                      {list.title}
                    </Text>
                    <ActorBadge actor={list.createdBy} prefix="Created by" />
                    <Text style={[styles.agendaItemMeta, { color: theme.textSecondary }]}>
                      {formatDateTime(list.completedAt ?? list.createdAt)} • {stats.purchasedCount}/
                      {stats.totalItems} items
                    </Text>
                    <View style={styles.agendaFinanceRow}>
                      <Text style={[styles.agendaItemMeta, { color: theme.textSecondary }]}>
                        Budget {formatPrice(stats.overallBudget)} • Spent{' '}
                        {formatPrice(stats.totalSpent)}
                      </Text>
                      <View
                        style={[
                          styles.remainingPill,
                          { backgroundColor: isOverBudget ? theme.dangerBg : theme.successBg },
                        ]}>
                        <Text
                          style={[
                            styles.remainingPillText,
                            { color: isOverBudget ? theme.danger : theme.success },
                          ]}>
                          Remaining: {formatPrice(stats.remainingAmount)}
                        </Text>
                      </View>
                    </View>
                  </View>

                  <Icon3D name="chevronRight" size="xs" tone="terracotta" />
                </AnimatedCardPressable>
              );
            })}
          </View>
        )}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    gap: Spacing.three + 2,
  },
  calendarCard: {
    borderRadius: Radii.card,
    borderWidth: 1,
    overflow: 'hidden',
  },
  cardFlush: {
    borderRadius: 0,
    borderLeftWidth: 0,
    borderRightWidth: 0,
  },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 13,
    gap: 8,
  },
  toolbarCompact: {
    flexWrap: 'wrap',
  },
  monthTitle: {
    fontFamily: FontFamily.extrabold,
    fontSize: 17,
  },
  monthTitleCompact: {
    fontSize: 15.5,
  },
  navControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  todayBtn: {
    height: 32,
    paddingHorizontal: 11,
    borderRadius: Radii.chip,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  todayBtnText: {
    fontFamily: FontFamily.semibold,
    fontSize: 12,
  },
  arrowBtn: {
    width: 32,
    height: 32,
    borderRadius: Radii.chip,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weekdayRow: {
    flexDirection: 'row',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  weekdayCell: {
    flex: 1,
    paddingVertical: 7,
    alignItems: 'center',
  },
  weekdayText: {
    fontFamily: FontFamily.bold,
    fontSize: 10,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  gridWrap: {},
  weekRow: {
    flexDirection: 'row',
  },
  dayCell: {
    flex: 1,
    minHeight: 62,
    padding: 5,
    justifyContent: 'space-between',
  },
  dayHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'flex-start',
  },
  dayNumberWrap: {
    minWidth: 20,
    height: 20,
    borderRadius: Radii.badge,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  dayNumber: {
    fontFamily: FontFamily.bold,
    fontSize: 11,
  },
  countBadgeWrap: {
    alignItems: 'flex-end',
    justifyContent: 'flex-end',
  },
  listCountBadge: {
    minWidth: 22,
    height: 20,
    paddingHorizontal: 6,
    borderRadius: Radii.badge,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listCountBadgeText: {
    fontFamily: FontFamily.extrabold,
    fontSize: 11,
  },
  dayAgendaCard: {
    borderRadius: Radii.card,
    borderWidth: 1,
    padding: Spacing.three + 4,
    gap: 14,
  },
  agendaHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  agendaHeaderTextCol: {
    flex: 1,
    gap: 3,
  },
  agendaTitle: {
    fontFamily: FontFamily.extrabold,
    fontSize: 16.5,
  },
  agendaSubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
  },
  countPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radii.badge,
  },
  countPillText: {
    fontFamily: FontFamily.bold,
    fontSize: 12,
  },
  emptyDayBox: {
    borderRadius: Radii.inner,
    borderWidth: 1,
    padding: 18,
    alignItems: 'center',
  },
  emptyDayText: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
  },
  agendaList: {
    gap: 10,
  },
  agendaItem: {
    borderRadius: Radii.inner,
    borderWidth: 1,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  agendaItemLeft: {
    flex: 1,
    gap: 6,
  },
  agendaBadges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  miniPill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: Radii.badge,
  },
  miniPillText: {
    fontFamily: FontFamily.bold,
    fontSize: 10,
  },
  agendaItemTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 15.5,
  },
  agendaItemMeta: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
  },
  agendaFinanceRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  remainingPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radii.badge,
  },
  remainingPillText: {
    fontFamily: FontFamily.extrabold,
    fontSize: 11.5,
  },
  pressed: {
    opacity: 0.78,
  },
});
