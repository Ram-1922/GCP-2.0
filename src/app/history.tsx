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
import { AnimatedCardPressable } from '@/components/ui/AnimatedCardPressable';
import { GlassCard } from '@/components/ui/GlassCard';
import { Icon3D } from '@/components/ui/Icon3D';
import { PaymentModeBadge } from '@/components/ui/PaymentModeBadge';
import { BottomTabInset, FontFamily, IosShadow, MaxContentWidth, Radii, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useChecklistContext } from '@/context/ChecklistContext';
import { useKeyboardInset } from '@/hooks/use-keyboard-inset';
import { useTheme } from '@/hooks/use-theme';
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
  onSelect,
}: {
  item: Checklist;
  onSelect: (checklist: Checklist) => void;
}) {
  const theme = useTheme();
  const stats = getChecklistStats(item);

  return (
    <AnimatedCardPressable
      onPress={() => onSelect(item)}
      activeBorderColor={theme.primary}
      style={[
        styles.historyCard,
        IosShadow,
        { backgroundColor: theme.card, borderColor: theme.border },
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
          <Text style={[styles.historyMeta, { color: theme.textSecondary }]}>
            Finished {formatShortDate(item.completedAt ?? item.createdAt)} •{' '}
            {stats.purchasedCount}/{stats.totalItems} bought • Budget{' '}
            {formatPrice(stats.overallBudget)}
            {stats.totalKg > 0 ? ` • ${formatWeightKg(stats.totalKg)}` : ''}
          </Text>
        </View>

        <View style={styles.historyPriceCol}>
          <Text style={[styles.historyPrice, { color: theme.primary }]}>
            {formatPrice(stats.totalSpent)}
          </Text>
          <Text style={[styles.expandHint, { color: theme.textSecondary }]}>View details ›</Text>
        </View>
      </View>
    </AnimatedCardPressable>
  );
});

const HistoryPurchasedItemRow = memo(function HistoryPurchasedItemRow({
  entry,
}: {
  entry: PurchasedItemEntry;
}) {
  const theme = useTheme();
  const weightLabel = formatItemWeight(entry.item);

  return (
    <View
      style={[
        styles.itemLogCard,
        IosShadow,
        { backgroundColor: theme.card, borderColor: theme.border },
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
        <Text style={[styles.itemLogDate, { color: theme.textSecondary }]}>
          {formatDateTime(entry.item.purchasedAt ?? entry.item.createdAt)}
        </Text>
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
  );
});

export default function HistoryScreen() {
  const theme = useTheme();
  const safeAreaInsets = useSafeAreaInsets();
  const keyboardHeight = useKeyboardInset();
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
      <HistoryChecklistCard item={item} onSelect={setSelectedDetailChecklist} />
    ),
    []
  );

  const renderPurchasedItem = useCallback(
    ({ item: entry }: { item: PurchasedItemEntry }) => (
      <HistoryPurchasedItemRow entry={entry} />
    ),
    []
  );

  const topPadding =
    Platform.OS === 'web' ? Spacing.six + Spacing.three : safeAreaInsets.top + Spacing.three;
  const bottomPadding =
    Platform.OS === 'android' && keyboardHeight > 0
      ? Spacing.three
      : safeAreaInsets.bottom + BottomTabInset + Spacing.four;

  const listHeader = (
    <View style={styles.headerContent}>
      <View style={styles.titleBlock}>
        <View style={styles.titleTopRow}>
          <View style={styles.titleLeftCol}>
            <View
              style={[
                styles.eyebrowPill,
                { backgroundColor: theme.secondaryBg, borderColor: theme.secondaryBorder },
              ]}>
              <View style={[styles.eyebrowDot, { backgroundColor: theme.secondary }]} />
              <Text style={[styles.eyebrowText, { color: theme.secondary }]}>
                HISTORY & ANALYTICS
              </Text>
            </View>
            <Text style={[styles.screenTitle, { color: theme.text }]}>Purchase History</Text>
          </View>
          <MenuButton />
        </View>
        <View
          style={[
            styles.descCallout,
            {
              backgroundColor: theme.card,
              borderColor: theme.border,
              borderLeftColor: theme.secondary,
            },
          ]}>
          <Text style={[styles.screenSubtitle, { color: theme.textSecondary }]}>
            Select a date on the calendar to see its checklists, then tap any checklist to view
            items and budget payments.
          </Text>
        </View>
      </View>

      <WorkspaceBanner />

      <GlassCard style={styles.summaryCard}>
        <View style={styles.summaryItem}>
          <Text style={[styles.summaryLabel, { color: theme.secondary }]}>Trips Done</Text>
          <Text style={[styles.summaryValue, { color: theme.secondary }]}>
            {totals.completedTrips}
          </Text>
        </View>
        <View style={[styles.summaryDivider, { backgroundColor: theme.border }]} />
        <View style={styles.summaryItem}>
          <Text style={[styles.summaryLabel, { color: theme.textSecondary }]}>Items Bought</Text>
          <Text style={[styles.summaryValue, { color: theme.success }]}>
            {totals.itemsPurchased}
          </Text>
        </View>
        <View style={[styles.summaryDivider, { backgroundColor: theme.border }]} />
        <View style={styles.summaryItem}>
          <Text style={[styles.summaryLabel, { color: theme.textSecondary }]}>Total Spend</Text>
          <Text style={[styles.summaryValue, { color: theme.primary }]}>
            {formatPrice(totals.totalSpent)}
          </Text>
        </View>
      </GlassCard>

      <View
        style={[
          styles.segmentedControl,
          {
            backgroundColor: theme.backgroundElement,
            borderColor: theme.border,
          },
        ]}>
        <Pressable
          onPress={() => setHistoryTab('calendar')}
          style={[
            styles.segmentBtn,
            historyTab === 'calendar' && { backgroundColor: theme.card },
          ]}>
          <Text
            style={[
              styles.segmentText,
              {
                color: historyTab === 'calendar' ? theme.primary : theme.textSecondary,
                fontFamily: historyTab === 'calendar' ? FontFamily.bold : FontFamily.medium,
              },
            ]}>
            Calendar
          </Text>
        </Pressable>

        <Pressable
          onPress={() => setHistoryTab('checklists')}
          style={[
            styles.segmentBtn,
            historyTab === 'checklists' && { backgroundColor: theme.card },
          ]}>
          <Text
            style={[
              styles.segmentText,
              {
                color: historyTab === 'checklists' ? theme.primary : theme.textSecondary,
                fontFamily: historyTab === 'checklists' ? FontFamily.bold : FontFamily.medium,
              },
            ]}>
            Completed ({completedChecklists.length})
          </Text>
        </Pressable>

        <Pressable
          onPress={() => setHistoryTab('items')}
          style={[
            styles.segmentBtn,
            historyTab === 'items' && { backgroundColor: theme.card },
          ]}>
          <Text
            style={[
              styles.segmentText,
              {
                color: historyTab === 'items' ? theme.secondary : theme.textSecondary,
                fontFamily: historyTab === 'items' ? FontFamily.bold : FontFamily.medium,
              },
            ]}>
            Items ({purchasedItemsLog.length})
          </Text>
        </Pressable>
      </View>

      <View
        style={[
          styles.searchBox,
          {
            backgroundColor: theme.card,
            borderColor: theme.border,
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
  );

  if (!isLoaded) {
    return (
      <View style={[styles.centeredScreen, { backgroundColor: theme.background }]}>
        <AmbientBackground />
        <ActivityIndicator size="small" color={theme.primary} />
        <Text style={[styles.emptySubtitle, { color: theme.textSecondary }]}>
          Loading history...
        </Text>
      </View>
    );
  }

  if (!canViewHistory) {
    return (
      <View
        style={[
          styles.screen,
          {
            backgroundColor: theme.background,
            paddingTop: topPadding,
            paddingBottom: bottomPadding,
            paddingHorizontal: Spacing.three,
          },
        ]}>
        <AmbientBackground />
        <View style={styles.restrictedWrap}>
          <View style={styles.titleTopRow}>
            <View style={styles.titleLeftCol}>
              <View
                style={[
                  styles.eyebrowPill,
                  { backgroundColor: theme.secondaryBg, borderColor: theme.secondaryBorder },
                ]}>
                <View style={[styles.eyebrowDot, { backgroundColor: theme.secondary }]} />
                <Text style={[styles.eyebrowText, { color: theme.secondary }]}>
                  HISTORY & ANALYTICS
                </Text>
              </View>
              <Text style={[styles.screenTitle, { color: theme.text }]}>Purchase History</Text>
            </View>
            <MenuButton />
          </View>
          <WorkspaceBanner />
          <View
            style={[
              styles.emptyCard,
              { backgroundColor: theme.card, borderColor: theme.border },
            ]}>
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
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[
            styles.listContent,
            { paddingTop: topPadding, paddingBottom: bottomPadding },
          ]}>
          {listHeader}
          {searchQuery.trim().length > 0 ? (
            <View
              style={[
                styles.searchResultsCard,
                { backgroundColor: theme.card, borderColor: theme.border },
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
                          <Text style={[styles.historyMeta, { color: theme.textSecondary }]}>
                            {formatShortDate(list.completedAt ?? list.createdAt)} •{' '}
                            {stats.purchasedCount}/{stats.totalItems} items • Spent{' '}
                            {formatPrice(stats.totalSpent)}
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
        </ScrollView>
      ) : historyTab === 'checklists' ? (
        <FlatList
          style={styles.foregroundList}
          data={filteredCompletedChecklists}
          keyExtractor={checklistKeyExtractor}
          ListHeaderComponent={listHeader}
          initialNumToRender={10}
          maxToRenderPerBatch={10}
          windowSize={7}
          updateCellsBatchingPeriod={50}
          removeClippedSubviews={Platform.OS === 'android'}
          contentContainerStyle={[
            styles.listContent,
            { paddingTop: topPadding, paddingBottom: bottomPadding },
          ]}
          ItemSeparatorComponent={HistorySeparator}
          ListEmptyComponent={
            <View
              style={[
                styles.emptyCard,
                { backgroundColor: theme.card, borderColor: theme.border },
              ]}>
              <Icon3D name="history" size="xl" tone="slate" />
              <Text style={[styles.emptyTitle, { color: theme.text }]}>
                {completedChecklists.length === 0
                  ? 'No completed checklists yet'
                  : 'No matching completed lists'}
              </Text>
              <Text style={[styles.emptySubtitle, { color: theme.textSecondary }]}>
                {completedChecklists.length === 0
                  ? 'Tap "Finish" on an active checklist when your shopping trip is done.'
                  : 'Try another checklist name.'}
              </Text>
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
          initialNumToRender={12}
          maxToRenderPerBatch={12}
          windowSize={7}
          updateCellsBatchingPeriod={50}
          removeClippedSubviews={Platform.OS === 'android'}
          contentContainerStyle={[
            styles.listContent,
            { paddingTop: topPadding, paddingBottom: bottomPadding },
          ]}
          ItemSeparatorComponent={HistorySeparator}
          ListEmptyComponent={
            <View
              style={[
                styles.emptyCard,
                { backgroundColor: theme.card, borderColor: theme.border },
              ]}>
              <Icon3D name="receipt" size="xl" tone="plum" />
              <Text style={[styles.emptyTitle, { color: theme.text }]}>
                {purchasedItemsLog.length === 0
                  ? 'No purchased items yet'
                  : 'No items in matching checklists'}
              </Text>
              <Text style={[styles.emptySubtitle, { color: theme.textSecondary }]}>
                {purchasedItemsLog.length === 0
                  ? 'When you tap Purchase on an item and enter its price, it appears here.'
                  : 'Try another checklist name.'}
              </Text>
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
  centeredScreen: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10,
  },
  restrictedWrap: {
    zIndex: 1,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    gap: Spacing.three,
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
  listContent: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: Spacing.three,
  },
  headerContent: {
    gap: Spacing.three,
    marginBottom: Spacing.three,
  },
  titleBlock: {
    gap: 10,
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
    gap: 5,
  },
  eyebrowPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
  },
  eyebrowDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  eyebrowText: {
    fontFamily: FontFamily.bold,
    fontSize: 10,
    letterSpacing: 0.8,
  },
  screenTitle: {
    fontFamily: FontFamily.extrabold,
    fontSize: 27,
    letterSpacing: -0.5,
  },
  descCallout: {
    borderRadius: Radii.inner,
    borderWidth: 1,
    borderLeftWidth: 3.5,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  screenSubtitle: {
    fontFamily: FontFamily.medium,
    fontSize: 12.5,
    lineHeight: 18,
  },
  summaryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: Radii.card,
    borderWidth: 1,
    paddingVertical: 15,
    paddingHorizontal: 12,
  },
  summaryItem: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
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
    height: 38,
    borderRadius: Radii.chip,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  segmentText: {
    fontSize: 12,
  },
  searchBox: {
    height: 46,
    borderRadius: Radii.input,
    borderWidth: 1,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  searchIconSlot: {
    width: 22,
    height: 22,
    alignItems: 'center',
    justifyContent: 'center',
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
    padding: Spacing.three,
    gap: 10,
    marginBottom: Spacing.three,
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
    gap: 8,
  },
  searchResultRow: {
    borderRadius: Radii.inner,
    borderWidth: 1,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  searchResultLeft: {
    flex: 1,
    gap: 3,
  },
  searchResultChevron: {
    width: 22,
    height: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  separator: {
    height: 12,
  },
  historyCard: {
    borderRadius: Radii.card,
    borderWidth: 1,
    padding: Spacing.three,
  },
  historyHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
  },
  historyTitleCol: {
    flex: 1,
    gap: 4,
  },
  badgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 2,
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
    fontSize: 17,
  },
  historyMeta: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    lineHeight: 18,
  },
  historyPriceCol: {
    alignItems: 'flex-end',
    gap: 4,
  },
  historyPrice: {
    fontFamily: FontFamily.extrabold,
    fontSize: 17,
  },
  expandHint: {
    fontFamily: FontFamily.semibold,
    fontSize: 12,
  },
  itemLogCard: {
    borderRadius: Radii.card,
    borderWidth: 1,
    padding: Spacing.three,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  itemLogLeft: {
    flex: 1,
    gap: 3,
  },
  itemLogTopLine: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  itemLogName: {
    fontFamily: FontFamily.bold,
    fontSize: 15,
  },
  itemLogMeta: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
  },
  itemLogDate: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
  },
  priceTag: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radii.button,
  },
  priceTagText: {
    fontFamily: FontFamily.extrabold,
    fontSize: 14,
  },
  emptyCard: {
    borderRadius: Radii.card,
    borderWidth: 1,
    paddingVertical: 36,
    paddingHorizontal: Spacing.four,
    alignItems: 'center',
    gap: 8,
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
