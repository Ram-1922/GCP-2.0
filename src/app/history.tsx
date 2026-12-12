import { memo, useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AmbientBackground } from '@/components/AmbientBackground';
import { ChecklistDetailModal } from '@/components/history/ChecklistDetailModal';
import { NotionCalendarView } from '@/components/history/NotionCalendarView';
import { MenuButton } from '@/components/menu/MenuButton';
import { WorkspaceBanner } from '@/components/menu/WorkspaceBanner';
import { ActorBadge } from '@/components/ui/ActorBadge';
import { AnimatedCardPressable } from '@/components/ui/AnimatedCardPressable';
import { GlassCard } from '@/components/ui/GlassCard';
import { Icon3D } from '@/components/ui/Icon3D';
import { PaymentModeBadge } from '@/components/ui/PaymentModeBadge';
import { BottomTabInset, FontFamily, IosShadow, Radii, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useChecklistContext } from '@/context/ChecklistContext';
import { useKeyboardInset } from '@/hooks/use-keyboard-inset';
import { useResponsive } from '@/hooks/use-responsive';
import { useTheme, useThemeMode } from '@/hooks/use-theme';
import { Checklist, ChecklistItem } from '@/types/checklist';
import {
  formatDateTime,
  formatItemWeight,
  formatPrice,
  formatQuantity,
  formatShortDate,
  formatWeightKg,
  getChecklistStats,
} from '@/utils/checklist-helpers';

type HistoryTab = 'calendar' | 'checklists' | 'items';

interface PurchasedItemEntry {
  key: string;
  checklistTitle: string;
  item: ChecklistItem;
}

const HistorySeparator = () => <View style={styles.separator} />;
const checklistKeyExtractor = (item: Checklist) => item.id;
const purchasedItemKeyExtractor = (entry: PurchasedItemEntry) => entry.key;

const HistoryChecklistCard = memo(function HistoryChecklistCard({
  item,
  cardPadding,
  edgePadding,
  horizontalPadding,
  isCompact,
  isTablet,
  onSelect,
}: {
  item: Checklist;
  cardPadding: number;
  edgePadding: number;
  horizontalPadding: number;
  isCompact: boolean;
  isTablet: boolean;
  onSelect: (checklist: Checklist) => void;
}) {
  const theme = useTheme();
  const stats = getChecklistStats(item);
  const isOverBudget = stats.remainingAmount < 0;

  return (
    <View style={[styles.rowWrap, { paddingHorizontal: edgePadding }]}>
      <AnimatedCardPressable
        onPress={() => onSelect(item)}
        activeBorderColor={theme.primary}
        borderRadius={isTablet ? Radii.card : 0}
        style={[
          styles.historyCard,
          isTablet && IosShadow,
          !isTablet && styles.flushCard,
          {
            backgroundColor: theme.card,
            borderColor: theme.border,
            paddingVertical: cardPadding,
            paddingHorizontal: isTablet ? cardPadding : horizontalPadding,
          },
        ]}>
        <View style={styles.historyHeader}>
          <View style={styles.historyTitleCol}>
            <View style={styles.badgesRow}>
              <PaymentModeBadge method={item.paymentMethod} compact />
              <View style={[styles.pill, { backgroundColor: theme.successBg }]}>
                <Text style={[styles.pillText, { color: theme.success }]}>Completed</Text>
              </View>
            </View>

            <Text style={[styles.historyTitle, { color: theme.text }]}>{item.title}</Text>

            <View style={styles.historyCreatorRow}>
              <ActorBadge actor={item.createdBy} prefix="Created by" />
              <Text style={[styles.historyMeta, { color: theme.textSecondary }]}>
                Finished {formatShortDate(item.completedAt ?? item.createdAt)} •{' '}
                {stats.purchasedCount}/{stats.totalItems} bought
                {stats.totalKg > 0 ? ` • ${formatWeightKg(stats.totalKg)}` : ''}
              </Text>
            </View>
          </View>

          <Text style={[styles.expandHint, { color: theme.primary }]}>Details ›</Text>
        </View>

        <View
          style={[
            styles.historyMetricsRow,
            isCompact && styles.historyMetricsRowCompact,
            { backgroundColor: theme.inputBg, borderColor: theme.border },
          ]}>
          <View style={[styles.historyMetricCell, isCompact && styles.historyMetricCellCompact]}>
            <Text style={[styles.historyMetricLabel, { color: theme.textSecondary }]}>Budget</Text>
            <Text style={[styles.historyMetricValue, { color: theme.text }]} numberOfLines={1}>
              {formatPrice(stats.overallBudget)}
            </Text>
          </View>
          {!isCompact ? (
            <View style={[styles.historyMetricDivider, { backgroundColor: theme.border }]} />
          ) : null}
          <View style={[styles.historyMetricCell, isCompact && styles.historyMetricCellCompact]}>
            <Text style={[styles.historyMetricLabel, { color: theme.textSecondary }]}>Spent</Text>
            <Text style={[styles.historyMetricValue, { color: theme.primary }]} numberOfLines={1}>
              {formatPrice(stats.totalSpent)}
            </Text>
          </View>
          {!isCompact ? (
            <View style={[styles.historyMetricDivider, { backgroundColor: theme.border }]} />
          ) : null}
          <View style={[styles.historyMetricCell, isCompact && styles.historyMetricCellCompact]}>
            <Text style={[styles.historyMetricLabel, { color: theme.textSecondary }]}>
              Remaining
            </Text>
            <Text
              style={[
                styles.historyMetricValue,
                { color: isOverBudget ? theme.danger : theme.success },
              ]}
              numberOfLines={1}>
              {formatPrice(stats.remainingAmount)}
            </Text>
          </View>
        </View>
      </AnimatedCardPressable>
    </View>
  );
});

const HistoryPurchasedItemRow = memo(function HistoryPurchasedItemRow({
  entry,
  cardPadding,
  edgePadding,
  horizontalPadding,
  isTablet,
}: {
  entry: PurchasedItemEntry;
  cardPadding: number;
  edgePadding: number;
  horizontalPadding: number;
  isTablet: boolean;
}) {
  const theme = useTheme();
  const weightLabel = formatItemWeight(entry.item);

  return (
    <View style={[styles.rowWrap, { paddingHorizontal: edgePadding }]}>
      <View
        style={[
          styles.itemLogCard,
          isTablet && IosShadow,
          !isTablet && styles.flushCard,
          {
            backgroundColor: theme.card,
            borderColor: theme.border,
            paddingVertical: cardPadding,
            paddingHorizontal: isTablet ? cardPadding : horizontalPadding,
          },
        ]}>
        <View style={styles.itemLogLeft}>
          <View style={styles.itemLogTopLine}>
            <Text style={[styles.itemLogName, { color: theme.text }]}>{entry.item.name}</Text>
            {entry.item.category ? (
              <View style={[styles.pill, { backgroundColor: theme.secondaryBg }]}>
                <Text style={[styles.pillText, { color: theme.secondary }]}>
                  {entry.item.category}
                </Text>
              </View>
            ) : null}
          </View>
          <Text style={[styles.itemLogMeta, { color: theme.textSecondary }]}>
            {entry.checklistTitle} • Qty: {formatQuantity(entry.item.quantity)}
            {weightLabel ? ` • ${weightLabel}` : ''}
          </Text>
          <View style={styles.itemLogFooterRow}>
            <ActorBadge actor={entry.item.addedBy} prefix="Added by" />
            <Text style={[styles.itemLogDate, { color: theme.textSecondary }]}>
              {formatDateTime(entry.item.purchasedAt ?? entry.item.createdAt)}
            </Text>
          </View>
        </View>

        <View
          style={[
            styles.priceTag,
            {
              backgroundColor: entry.item.inBill ? theme.secondaryBg : theme.successBg,
            },
          ]}>
          <Text
            style={[
              styles.priceTagText,
              { color: entry.item.inBill ? theme.secondary : theme.success },
            ]}>
            {entry.item.inBill
              ? 'In Bill'
              : entry.item.price !== null
                ? formatPrice(entry.item.price)
                : '0.00'}
          </Text>
        </View>
      </View>
    </View>
  );
});

export default function HistoryScreen() {
  const theme = useTheme();
  const { isDark } = useThemeMode();
  const safeAreaInsets = useSafeAreaInsets();
  const keyboardHeight = useKeyboardInset();
  const { isCompact, isNarrow, isTablet, horizontalPadding, cardPadding } = useResponsive();
  const edgePadding = isTablet ? horizontalPadding : 0;
  const { isViewingConnector, activePermissions, switchWorkspace } = useAuth();
  const { checklists, isLoaded } = useChecklistContext();

  const [historyTab, setHistoryTab] = useState<HistoryTab>('calendar');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDetailChecklist, setSelectedDetailChecklist] = useState<Checklist | null>(null);

  const canViewHistory = !isViewingConnector || activePermissions.canViewHistory;

  const completedChecklists = useMemo(
    () =>
      checklists
        .filter((list) => list.isCompleted)
        .sort((a, b) => (b.completedAt ?? b.createdAt) - (a.completedAt ?? a.createdAt)),
    [checklists]
  );

  const purchasedItemsLog = useMemo<PurchasedItemEntry[]>(() => {
    const entries: PurchasedItemEntry[] = [];
    for (const list of checklists) {
      for (const item of list.items) {
        if (item.isPurchased) {
          entries.push({
            key: `${list.id}-${item.id}`,
            checklistTitle: list.title,
            item,
          });
        }
      }
    }
    return entries.sort(
      (a, b) => (b.item.purchasedAt ?? b.item.createdAt) - (a.item.purchasedAt ?? a.item.createdAt)
    );
  }, [checklists]);

  // History search strictly searches ONLY by checklist name
  const filteredCalendarChecklists = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const sorted = [...checklists].sort(
      (a, b) => (b.completedAt ?? b.createdAt) - (a.completedAt ?? a.createdAt)
    );
    if (!q) return sorted;
    return sorted.filter((list) => list.title.toLowerCase().includes(q));
  }, [checklists, searchQuery]);

  const filteredCompletedChecklists = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return completedChecklists;
    return completedChecklists.filter((list) => list.title.toLowerCase().includes(q));
  }, [completedChecklists, searchQuery]);

  const filteredPurchasedItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return purchasedItemsLog;
    return purchasedItemsLog.filter((entry) => entry.checklistTitle.toLowerCase().includes(q));
  }, [purchasedItemsLog, searchQuery]);

  const totals = useMemo(() => {
    let totalSpent = 0;
    for (const list of checklists) {
      totalSpent += getChecklistStats(list).totalSpent;
    }
    return {
      completedTrips: completedChecklists.length,
      itemsPurchased: purchasedItemsLog.length,
      totalSpent: Math.round(totalSpent * 100) / 100,
    };
  }, [checklists, completedChecklists.length, purchasedItemsLog.length]);

  const renderCompletedChecklist = useCallback(
    ({ item }: { item: Checklist }) => (
      <HistoryChecklistCard
        item={item}
        cardPadding={cardPadding}
        edgePadding={edgePadding}
        horizontalPadding={horizontalPadding}
        isCompact={isCompact}
        isTablet={isTablet}
        onSelect={setSelectedDetailChecklist}
      />
    ),
    [cardPadding, edgePadding, horizontalPadding, isCompact, isTablet]
  );

  const renderPurchasedItem = useCallback(
    ({ item: entry }: { item: PurchasedItemEntry }) => (
      <HistoryPurchasedItemRow
        entry={entry}
        cardPadding={cardPadding}
        edgePadding={edgePadding}
        horizontalPadding={horizontalPadding}
        isTablet={isTablet}
      />
    ),
    [cardPadding, edgePadding, horizontalPadding, isTablet]
  );

  const topPadding =
    Platform.OS === 'web' ? 68 : safeAreaInsets.top + Spacing.two;
  const bottomPadding =
    Platform.OS === 'android' && keyboardHeight > 0
      ? Spacing.three
      : safeAreaInsets.bottom + BottomTabInset + Spacing.four;

  const renderTopHeader = () => (
    <View
      style={[
        styles.topHeaderBar,
        {
          backgroundColor: theme.heroSurface,
          paddingTop: topPadding,
          paddingHorizontal: horizontalPadding,
        },
      ]}>
      <View style={styles.titleTopRow}>
        <View style={styles.titleLeftCol}>
          <View
            style={[
              styles.eyebrowPill,
              {
                backgroundColor: theme.heroGlassPillBg,
                borderColor: theme.heroGlassPillBorder,
              },
            ]}>
            <View style={[styles.eyebrowDot, { backgroundColor: theme.heroOnSurface }]} />
            <Text style={[styles.eyebrowText, { color: theme.heroOnSurface }]}>
              HISTORY & ANALYTICS
            </Text>
          </View>
          <Text
            style={[
              styles.screenTitle,
              isCompact && styles.screenTitleCompact,
              { color: theme.heroOnSurface },
            ]}>
            Purchase History
          </Text>
          <Text style={[styles.heroSubtext, { color: theme.heroOnSurfaceMuted }]}>
            Calendar, completed trips, and purchased item logs
          </Text>
        </View>
        <MenuButton variant="hero" />
      </View>
    </View>
  );

  const listHeader = (
    <View style={styles.headerContent}>
      {renderTopHeader()}

      <View style={[styles.bodyHeaderWrap, { paddingHorizontal: edgePadding }]}>
        <View
          style={[
            styles.descCallout,
            !isTablet && styles.flushCard,
            {
              backgroundColor: theme.card,
              borderColor: theme.border,
              borderLeftColor: isDark ? 'rgba(255, 255, 255, 0.28)' : theme.secondary,
              paddingHorizontal: horizontalPadding,
            },
          ]}>
          <Text style={[styles.screenSubtitle, { color: theme.textSecondary }]}>
            Select a date on the calendar to see its checklists, then tap any checklist to inspect
            items, contributors, payments, and remaining balance.
          </Text>
        </View>

        <WorkspaceBanner />

        <GlassCard
          fullBleed={!isTablet}
          style={[
            styles.summaryCard,
            isCompact && styles.summaryCardCompact,
            { paddingHorizontal: isTablet ? 12 : horizontalPadding },
          ]}>
          <View style={[styles.summaryItem, isCompact && styles.summaryItemCompact]}>
            <Text style={[styles.summaryLabel, { color: theme.secondary }]}>Trips Done</Text>
            <Text style={[styles.summaryValue, { color: theme.secondary }]}>
              {totals.completedTrips}
            </Text>
          </View>
          {!isCompact ? (
            <View style={[styles.summaryDivider, { backgroundColor: theme.border }]} />
          ) : null}
          <View style={[styles.summaryItem, isCompact && styles.summaryItemCompact]}>
            <Text style={[styles.summaryLabel, { color: theme.textSecondary }]}>Items Bought</Text>
            <Text style={[styles.summaryValue, { color: theme.success }]}>
              {totals.itemsPurchased}
            </Text>
          </View>
          {!isCompact ? (
            <View style={[styles.summaryDivider, { backgroundColor: theme.border }]} />
          ) : null}
          <View style={[styles.summaryItem, isCompact && styles.summaryItemFullCompact]}>
            <Text style={[styles.summaryLabel, { color: theme.textSecondary }]}>Total Spend</Text>
            <Text style={[styles.summaryValue, { color: theme.primary }]} numberOfLines={1}>
              {formatPrice(totals.totalSpent)}
            </Text>
          </View>
        </GlassCard>

        <View
          style={[
            styles.segmentedControl,
            !isTablet && styles.flushCard,
            {
              backgroundColor: isDark ? theme.inputBg : theme.backgroundElement,
              borderColor: theme.border,
              paddingHorizontal: isTablet ? 4 : horizontalPadding,
            },
          ]}>
          <Pressable
            onPress={() => setHistoryTab('calendar')}
            style={[
              styles.segmentBtn,
              historyTab === 'calendar' && {
                backgroundColor: isDark ? theme.backgroundElement : theme.card,
                borderColor: isDark ? 'rgba(255, 255, 255, 0.16)' : 'transparent',
                borderWidth: isDark ? 1 : 0,
              },
            ]}>
            <Text
              style={[
                styles.segmentText,
                isNarrow && styles.segmentTextNarrow,
                {
                  color: historyTab === 'calendar' ? theme.primary : theme.textSecondary,
                  fontFamily: historyTab === 'calendar' ? FontFamily.bold : FontFamily.medium,
                },
              ]}
              numberOfLines={1}>
              Calendar
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setHistoryTab('checklists')}
            style={[
              styles.segmentBtn,
              historyTab === 'checklists' && {
                backgroundColor: isDark ? theme.backgroundElement : theme.card,
                borderColor: isDark ? 'rgba(255, 255, 255, 0.16)' : 'transparent',
                borderWidth: isDark ? 1 : 0,
              },
            ]}>
            <Text
              style={[
                styles.segmentText,
                isNarrow && styles.segmentTextNarrow,
                {
                  color: historyTab === 'checklists' ? theme.primary : theme.textSecondary,
                  fontFamily: historyTab === 'checklists' ? FontFamily.bold : FontFamily.medium,
                },
              ]}
              numberOfLines={1}>
              {isNarrow
                ? `Done (${completedChecklists.length})`
                : `Completed (${completedChecklists.length})`}
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setHistoryTab('items')}
            style={[
              styles.segmentBtn,
              historyTab === 'items' && {
                backgroundColor: isDark ? theme.backgroundElement : theme.card,
                borderColor: isDark ? 'rgba(255, 255, 255, 0.16)' : 'transparent',
                borderWidth: isDark ? 1 : 0,
              },
            ]}>
            <Text
              style={[
                styles.segmentText,
                isNarrow && styles.segmentTextNarrow,
                {
                  color: historyTab === 'items' ? theme.secondary : theme.textSecondary,
                  fontFamily: historyTab === 'items' ? FontFamily.bold : FontFamily.medium,
                },
              ]}
              numberOfLines={1}>
              Items ({purchasedItemsLog.length})
            </Text>
          </Pressable>
        </View>

        <View
          style={[
            styles.searchBox,
            !isTablet && styles.flushCard,
            {
              backgroundColor: theme.card,
              borderColor: theme.border,
              paddingHorizontal: horizontalPadding,
            },
          ]}>
          <Icon3D name="search" size="xs" tone="stone" />
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search checklist by name..."
            placeholderTextColor={theme.textSecondary}
            style={[styles.searchInput, { color: theme.text }]}
            accessibilityLabel="Search checklist by name"
          />
          {searchQuery.length > 0 ? (
            <Pressable
              onPress={() => setSearchQuery('')}
              hitSlop={8}
              accessibilityLabel="Clear search">
              <Icon3D name="close" size="xs" tone="stone" />
            </Pressable>
          ) : null}
        </View>
      </View>
    </View>
  );

  if (!isLoaded) {
    return (
      <View style={[styles.screen, { backgroundColor: theme.background }]}>
        <AmbientBackground />
        {renderTopHeader()}
        <View style={[styles.fullCenterBody, { paddingBottom: bottomPadding }]}>
          <ActivityIndicator size="small" color={theme.primary} />
          <Text style={[styles.emptySubtitle, { color: theme.textSecondary }]}>
            Loading history...
          </Text>
        </View>
      </View>
    );
  }

  if (!canViewHistory) {
    return (
      <View style={[styles.screen, { backgroundColor: theme.background }]}>
        <AmbientBackground />
        {renderTopHeader()}
        <View
          style={[
            styles.restrictedWrap,
            {
              backgroundColor: theme.card,
              paddingHorizontal: 0,
              paddingTop: Spacing.three,
              paddingBottom: bottomPadding,
            },
          ]}>
          <WorkspaceBanner />
          <View style={[styles.restrictedCenter, { paddingHorizontal: horizontalPadding }]}>
            <Icon3D name="lock" size="xl" tone="amber" />
            <Text style={[styles.emptyTitle, { color: theme.text }]}>
              History Access Restricted
            </Text>
            <Text style={[styles.emptySubtitle, { color: theme.textSecondary }]}>
              The owner of this workspace has not enabled "Can View History" for your connection.
            </Text>
            <Pressable
              onPress={() => switchWorkspace(null)}
              style={({ pressed }) => [
                styles.backOwnBtn,
                { backgroundColor: theme.primary },
                pressed && styles.pressed,
              ]}>
              <Text style={[styles.backOwnBtnText, { color: theme.primaryText }]}>
                Switch to Own History
              </Text>
            </Pressable>
          </View>
        </View>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={[
        styles.screen,
        { backgroundColor: theme.background },
        Platform.OS === 'android' && keyboardHeight > 0 ? { paddingBottom: keyboardHeight } : null,
      ]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <AmbientBackground />
      {historyTab === 'calendar' ? (
        <ScrollView
          style={styles.foregroundList}
          nestedScrollEnabled
          showsVerticalScrollIndicator
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[
            styles.listContent,
            {
              paddingBottom: bottomPadding,
            },
          ]}>
          {listHeader}
          <View style={[styles.calendarBodyWrap, { paddingHorizontal: edgePadding }]}>
            {searchQuery.trim().length > 0 ? (
              <View
                style={[
                  styles.searchResultsCard,
                  !isTablet && styles.flushCard,
                  {
                    backgroundColor: theme.card,
                    borderColor: theme.border,
                    paddingVertical: cardPadding,
                    paddingHorizontal: isTablet ? cardPadding : horizontalPadding,
                  },
                ]}>
                <View style={styles.searchResultsHeader}>
                  <Text style={[styles.searchResultsTitle, { color: theme.text }]}>
                    Matching Checklists ({filteredCalendarChecklists.length})
                  </Text>
                  <Text style={[styles.searchResultsSub, { color: theme.textSecondary }]}>
                    Tap any checklist to inspect items & payments
                  </Text>
                </View>
                {filteredCalendarChecklists.length === 0 ? (
                  <View
                    style={[
                      styles.searchEmptyBox,
                      { backgroundColor: theme.inputBg, borderColor: theme.border },
                    ]}>
                    <Text style={[styles.emptySubtitle, { color: theme.textSecondary }]}>
                      No checklists named "{searchQuery.trim()}" found.
                    </Text>
                  </View>
                ) : (
                  <View style={styles.searchResultsList}>
                    {filteredCalendarChecklists.map((list) => {
                      const stats = getChecklistStats(list);
                      const isOverBudget = stats.remainingAmount < 0;
                      return (
                        <AnimatedCardPressable
                          key={list.id}
                          onPress={() => setSelectedDetailChecklist(list)}
                          activeBorderColor={theme.primary}
                          style={[
                            styles.searchResultRow,
                            { backgroundColor: theme.inputBg, borderColor: theme.border },
                          ]}>
                          <View style={styles.searchResultLeft}>
                            <View style={styles.badgesRow}>
                              <View
                                style={[
                                  styles.pill,
                                  {
                                    backgroundColor: list.isCompleted
                                      ? theme.successBg
                                      : theme.accentBg,
                                  },
                                ]}>
                                <Text
                                  style={[
                                    styles.pillText,
                                    { color: list.isCompleted ? theme.success : theme.accent },
                                  ]}>
                                  {list.isCompleted ? 'Completed' : 'Active'}
                                </Text>
                              </View>
                              <PaymentModeBadge method={list.paymentMethod} compact />
                            </View>
                            <Text style={[styles.historyTitle, { color: theme.text }]} numberOfLines={1}>
                              {list.title}
                            </Text>
                            <ActorBadge actor={list.createdBy} prefix="Created by" />
                            <Text style={[styles.historyMeta, { color: theme.textSecondary }]}>
                              {formatShortDate(list.completedAt ?? list.createdAt)} •{' '}
                              {stats.purchasedCount}/{stats.totalItems} items • Spent{' '}
                              {formatPrice(stats.totalSpent)}
                            </Text>
                            <Text
                              style={[
                                styles.remainingLine,
                                { color: isOverBudget ? theme.danger : theme.success },
                              ]}>
                              Remaining: {formatPrice(stats.remainingAmount)}
                            </Text>
                          </View>
                          <Icon3D name="chevronRight" size="xs" tone="terracotta" />
                        </AnimatedCardPressable>
                      );
                    })}
                  </View>
                )}
              </View>
            ) : null}
            <NotionCalendarView
              checklists={filteredCalendarChecklists}
              onSelectChecklist={(list) => setSelectedDetailChecklist(list)}
            />
          </View>
        </ScrollView>
      ) : historyTab === 'checklists' ? (
        <FlatList
          style={styles.foregroundList}
          data={filteredCompletedChecklists}
          keyExtractor={checklistKeyExtractor}
          ListHeaderComponent={listHeader}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator
          nestedScrollEnabled
          initialNumToRender={10}
          maxToRenderPerBatch={10}
          windowSize={7}
          updateCellsBatchingPeriod={50}
          contentContainerStyle={[
            styles.listContent,
            {
              paddingBottom: bottomPadding,
            },
          ]}
          ItemSeparatorComponent={HistorySeparator}
          ListEmptyComponent={
            <View style={[styles.emptyWrap, { paddingHorizontal: edgePadding }]}>
              <View
                style={[
                  styles.emptyCard,
                  !isTablet && styles.flushEmptyCard,
                  {
                    backgroundColor: theme.card,
                    borderColor: theme.border,
                    paddingHorizontal: horizontalPadding,
                  },
                ]}>
                <Icon3D name="history" size="xl" tone="slate" />
                <Text style={[styles.emptyTitle, { color: theme.text }]}>
                  {completedChecklists.length === 0
                    ? 'No completed checklists yet'
                    : 'No matching completed lists'}
                </Text>
                <Text style={[styles.emptySubtitle, { color: theme.textSecondary }]}>
                  {completedChecklists.length === 0
                    ? 'Open a checklist and tap "Finish Checklist" when your shopping trip is done.'
                    : 'Try another checklist name.'}
                </Text>
              </View>
            </View>
          }
          renderItem={renderCompletedChecklist}
        />
      ) : (
        <FlatList
          style={styles.foregroundList}
          data={filteredPurchasedItems}
          keyExtractor={purchasedItemKeyExtractor}
          ListHeaderComponent={listHeader}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator
          nestedScrollEnabled
          initialNumToRender={12}
          maxToRenderPerBatch={12}
          windowSize={7}
          updateCellsBatchingPeriod={50}
          contentContainerStyle={[
            styles.listContent,
            {
              paddingBottom: bottomPadding,
            },
          ]}
          ItemSeparatorComponent={HistorySeparator}
          ListEmptyComponent={
            <View style={[styles.emptyWrap, { paddingHorizontal: edgePadding }]}>
              <View
                style={[
                  styles.emptyCard,
                  !isTablet && styles.flushEmptyCard,
                  {
                    backgroundColor: theme.card,
                    borderColor: theme.border,
                    paddingHorizontal: horizontalPadding,
                  },
                ]}>
                <Icon3D name="receipt" size="xl" tone="plum" />
                <Text style={[styles.emptyTitle, { color: theme.text }]}>
                  {purchasedItemsLog.length === 0
                    ? 'No purchased items yet'
                    : 'No items in matching checklists'}
                </Text>
                <Text style={[styles.emptySubtitle, { color: theme.textSecondary }]}>
                  {purchasedItemsLog.length === 0
                    ? 'When you tap an item card and enter its price, it appears here.'
                    : 'Try another checklist name.'}
                </Text>
              </View>
            </View>
          }
          renderItem={renderPurchasedItem}
        />
      )}

      <ChecklistDetailModal
        checklist={selectedDetailChecklist}
        onClose={() => setSelectedDetailChecklist(null)}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  foregroundList: {
    flex: 1,
    zIndex: 1,
  },
  fullCenterBody: {
    flex: 1,
    width: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10,
    zIndex: 1,
  },
  restrictedWrap: {
    flex: 1,
    width: '100%',
    gap: Spacing.three,
    zIndex: 1,
  },
  restrictedCenter: {
    flex: 1,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  backOwnBtn: {
    marginTop: 8,
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: Radii.button,
  },
  backOwnBtnText: {
    fontFamily: FontFamily.bold,
    fontSize: 13,
  },
  topHeaderBar: {
    width: '100%',
    paddingBottom: Spacing.three,
    borderBottomWidth: 0,
    zIndex: 2,
  },
  listContent: {
    flexGrow: 1,
    width: '100%',
  },
  headerContent: {
    gap: Spacing.three + 2,
    marginBottom: Spacing.three + 2,
  },
  bodyHeaderWrap: {
    width: '100%',
    gap: Spacing.three + 2,
  },
  calendarBodyWrap: {
    width: '100%',
    flexGrow: 1,
  },
  rowWrap: {
    width: '100%',
  },
  titleTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  titleLeftCol: {
    flex: 1,
    alignItems: 'flex-start',
    gap: 4,
  },
  eyebrowPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: 6,
    borderWidth: 1,
  },
  eyebrowDot: {
    width: 5.5,
    height: 5.5,
    borderRadius: 3,
  },
  eyebrowText: {
    fontFamily: FontFamily.bold,
    fontSize: 10,
    letterSpacing: 0.7,
  },
  screenTitle: {
    fontFamily: FontFamily.extrabold,
    fontSize: 22,
    letterSpacing: -0.4,
  },
  screenTitleCompact: {
    fontSize: 19,
  },
  heroSubtext: {
    fontFamily: FontFamily.medium,
    fontSize: 12.5,
    lineHeight: 18,
  },
  descCallout: {
    borderRadius: Radii.inner,
    borderWidth: 1,
    borderLeftWidth: 3.5,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  screenSubtitle: {
    fontFamily: FontFamily.medium,
    fontSize: 12.5,
    lineHeight: 19,
  },
  summaryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: Radii.card,
    borderWidth: 1,
    paddingVertical: 16,
    paddingHorizontal: 12,
  },
  summaryCardCompact: {
    flexWrap: 'wrap',
    gap: 12,
    paddingHorizontal: 14,
  },
  summaryItem: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
  },
  summaryItemCompact: {
    minWidth: '45%',
  },
  summaryItemFullCompact: {
    minWidth: '100%',
  },
  summaryLabel: {
    fontFamily: FontFamily.semibold,
    fontSize: 11,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  summaryValue: {
    fontFamily: FontFamily.extrabold,
    fontSize: 16,
  },
  summaryDivider: {
    width: 1,
    height: 28,
  },
  segmentedControl: {
    flexDirection: 'row',
    borderRadius: Radii.inner,
    borderWidth: 1,
    padding: 4,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    height: 40,
    borderRadius: Radii.chip,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  segmentText: {
    fontSize: 12,
  },
  segmentTextNarrow: {
    fontSize: 11,
  },
  searchBox: {
    height: 48,
    borderRadius: Radii.input,
    borderWidth: 1,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontFamily: FontFamily.medium,
    fontSize: 15,
    height: '100%',
    includeFontPadding: false,
  },
  searchResultsCard: {
    borderRadius: Radii.card,
    borderWidth: 1,
    padding: Spacing.three + 2,
    gap: 12,
    marginBottom: Spacing.three + 2,
  },
  searchResultsHeader: {
    gap: 2,
  },
  searchResultsTitle: {
    fontFamily: FontFamily.extrabold,
    fontSize: 15,
  },
  searchResultsSub: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
  },
  searchEmptyBox: {
    borderRadius: Radii.inner,
    borderWidth: 1,
    padding: 16,
    alignItems: 'center',
  },
  searchResultsList: {
    gap: 10,
  },
  searchResultRow: {
    borderRadius: Radii.inner,
    borderWidth: 1,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  searchResultLeft: {
    flex: 1,
    gap: 5,
  },
  remainingLine: {
    fontFamily: FontFamily.extrabold,
    fontSize: 12.5,
  },
  separator: {
    height: 14,
  },
  historyCard: {
    borderRadius: Radii.card,
    borderWidth: 1,
    padding: Spacing.three + 4,
    gap: 14,
  },
  historyHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
  },
  historyTitleCol: {
    flex: 1,
    gap: 6,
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
    includeFontPadding: false,
  },
  historyTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 17.5,
    lineHeight: 23,
  },
  historyCreatorRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  historyMeta: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    lineHeight: 18,
  },
  expandHint: {
    fontFamily: FontFamily.bold,
    fontSize: 12.5,
    paddingTop: 4,
  },
  historyMetricsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: Radii.inner,
    borderWidth: 1,
    paddingVertical: 11,
    paddingHorizontal: 10,
  },
  historyMetricsRowCompact: {
    flexWrap: 'wrap',
    gap: 10,
    paddingHorizontal: 12,
  },
  historyMetricCell: {
    flex: 1,
    alignItems: 'center',
    gap: 3,
  },
  historyMetricCellCompact: {
    minWidth: '30%',
  },
  historyMetricLabel: {
    fontFamily: FontFamily.semibold,
    fontSize: 10.5,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  historyMetricValue: {
    fontFamily: FontFamily.extrabold,
    fontSize: 14.5,
  },
  historyMetricDivider: {
    width: 1,
    height: 24,
  },
  itemLogCard: {
    borderRadius: Radii.card,
    borderWidth: 1,
    padding: Spacing.three + 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  itemLogLeft: {
    flex: 1,
    gap: 6,
  },
  itemLogTopLine: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  itemLogName: {
    fontFamily: FontFamily.bold,
    fontSize: 15.5,
  },
  itemLogMeta: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
  },
  itemLogFooterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  itemLogDate: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
  },
  priceTag: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radii.button,
  },
  priceTagText: {
    fontFamily: FontFamily.extrabold,
    fontSize: 14,
  },
  emptyWrap: {
    flexGrow: 1,
    width: '100%',
  },
  emptyCard: {
    flexGrow: 1,
    borderRadius: Radii.card,
    borderWidth: 1,
    paddingVertical: 38,
    paddingHorizontal: Spacing.four,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  flushCard: {
    borderRadius: 0,
    borderLeftWidth: 0,
    borderRightWidth: 0,
  },
  flushEmptyCard: {
    borderRadius: 0,
    borderLeftWidth: 0,
    borderRightWidth: 0,
    borderBottomWidth: 0,
  },
  emptyTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 16,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
  pressed: {
    opacity: 0.78,
  },
});
