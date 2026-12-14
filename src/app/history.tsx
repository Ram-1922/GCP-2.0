import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { memo, useCallback, useMemo, useState } from 'react';

import { CardBackdropImage } from '@/components/ui/CardBackdropImage';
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
import { UserAvatar } from '@/components/menu/UserAvatar';
import { ActorBadge } from '@/components/ui/ActorBadge';
import { AnimatedCardPressable } from '@/components/ui/AnimatedCardPressable';
import { Icon3D } from '@/components/ui/Icon3D';
import { PaymentModeBadge } from '@/components/ui/PaymentModeBadge';
import { BottomTabInset, FontFamily, IosShadow, Radii, Spacing, getCategoryChipColors } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useChecklistContext } from '@/context/ChecklistContext';
import { useMeasuredKeyboardAvoidance } from '@/hooks/use-keyboard-inset';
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
  getChecklistPermissions,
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
  horizontalPadding,
  isCompact,
  onSelect,
}: {
  item: Checklist;
  cardPadding: number;
  horizontalPadding: number;
  isCompact: boolean;
  onSelect: (checklist: Checklist) => void;
}) {
  const theme = useTheme();
  const stats = getChecklistStats(item);
  const members = Array.isArray(item.members) ? item.members : [];
  const memberCount = members.length;
  const isOverBudget = stats.remainingAmount < 0;
  const avatarPeople = [
    ...(item.createdBy
      ? [
          {
            id: item.createdBy.id,
            name: item.createdBy.name,
            photo: item.createdBy.profilePhoto,
          },
        ]
      : []),
    ...members.map((m) => ({ id: m.userId, name: m.name, photo: m.profilePhoto })),
  ].slice(0, 3);

  return (
    <View style={[styles.rowWrap, { paddingHorizontal: horizontalPadding }]}>
      <AnimatedCardPressable
        onPress={() => onSelect(item)}
        activeBorderColor={theme.primary}
        borderRadius={Radii.card}
        style={[
          styles.historyCard,
          IosShadow,
          {
            backgroundColor: theme.card,
            borderColor: theme.border,
            paddingVertical: cardPadding,
            paddingHorizontal: cardPadding,
          },
        ]}>
        <CardBackdropImage seed={item.id} />
        <View style={styles.historyHeader}>
          <Icon3D name="check" size="md" tone="sage" />
          <View style={styles.historyTitleCol}>
            <View style={styles.badgesRow}>
              <PaymentModeBadge method={item.paymentMethod} compact />
              <View style={[styles.pill, { backgroundColor: theme.successBg }]}>
                <Text style={[styles.pillText, { color: theme.success }]}>Completed</Text>
              </View>
              {memberCount > 0 ? (
                <View style={[styles.pill, { backgroundColor: theme.secondaryBg }]}>
                  <Text style={[styles.pillText, { color: theme.secondary }]}>
                    Group • {memberCount + 1}
                  </Text>
                </View>
              ) : null}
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

          <View style={styles.historyRightCol}>
            <Text style={[styles.expandHint, { color: theme.deepSlate }]}>Details ›</Text>
            {avatarPeople.length > 0 ? (
              <View style={styles.avatarStack}>
                {avatarPeople.map((person, idx) => (
                  <View
                    key={`${person.id}-${idx}`}
                    style={[
                      styles.avatarStackItem,
                      {
                        borderColor: theme.card,
                        marginLeft: idx === 0 ? 0 : -7,
                      },
                    ]}>
                    <UserAvatar name={person.name} photo={person.photo} size={20} />
                  </View>
                ))}
              </View>
            ) : null}
          </View>
        </View>

        <View
          style={[
            styles.historyMetricsRow,
            isCompact && styles.historyMetricsRowCompact,
            { backgroundColor: theme.elevatedSurface, borderColor: theme.border },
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
            <Text style={[styles.historyMetricValue, { color: theme.deepSlate }]} numberOfLines={1}>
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
                { color: isOverBudget ? theme.dangerText : theme.success },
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
  horizontalPadding,
}: {
  entry: PurchasedItemEntry;
  cardPadding: number;
  horizontalPadding: number;
}) {
  const theme = useTheme();
  const { isDark } = useThemeMode();
  const weightLabel = formatItemWeight(entry.item);
  const categoryColors = entry.item.category
    ? getCategoryChipColors(entry.item.category, isDark)
    : null;

  return (
    <View style={[styles.rowWrap, { paddingHorizontal: horizontalPadding }]}>
      <View
        style={[
          styles.itemLogCard,
          IosShadow,
          {
            backgroundColor: theme.card,
            borderColor: theme.border,
            paddingVertical: cardPadding,
            paddingHorizontal: cardPadding,
          },
        ]}>
        <CardBackdropImage scene="leaves" />
        <Icon3D
          name={entry.item.inBill ? 'receipt' : 'basket'}
          size="md"
          tone={entry.item.inBill ? 'slate' : 'sage'}
        />
        <View style={styles.itemLogLeft}>
          <View style={styles.itemLogTopLine}>
            <Text style={[styles.itemLogName, { color: theme.text }]}>{entry.item.name}</Text>
            {entry.item.category && categoryColors ? (
              <View
                style={[
                  styles.pill,
                  {
                    backgroundColor: categoryColors.bg,
                    borderColor: categoryColors.border,
                    borderWidth: 1,
                  },
                ]}>
                <Text style={[styles.pillText, { color: categoryColors.text }]}>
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
              backgroundColor: entry.item.inBill ? theme.primaryBg : theme.successBg,
            },
          ]}>
          <Text
            style={[
              styles.priceTagText,
              { color: entry.item.inBill ? theme.deepSlate : theme.success },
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
  const { keyboardHeight, androidBottomInset, onContainerLayout } = useMeasuredKeyboardAvoidance();
  const { isCompact, isNarrow, horizontalPadding, cardPadding } = useResponsive();
  const { user } = useAuth();
  const { checklists, isLoaded } = useChecklistContext();

  const [historyTab, setHistoryTab] = useState<HistoryTab>('calendar');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDetailChecklist, setSelectedDetailChecklist] = useState<Checklist | null>(null);

  const visibleHistoryChecklists = useMemo(
    () =>
      checklists.filter((list) => {
        const perms = getChecklistPermissions(list, user?.id);
        return perms.isCreator || perms.canDoAll || perms.canViewHistory;
      }),
    [checklists, user?.id]
  );

  const completedChecklists = useMemo(
    () =>
      visibleHistoryChecklists
        .filter((list) => list.isCompleted)
        .sort((a, b) => (b.completedAt ?? b.createdAt) - (a.completedAt ?? a.createdAt)),
    [visibleHistoryChecklists]
  );

  const purchasedItemsLog = useMemo<PurchasedItemEntry[]>(() => {
    const entries: PurchasedItemEntry[] = [];
    for (const list of visibleHistoryChecklists) {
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
  }, [visibleHistoryChecklists]);

  const filteredCalendarChecklists = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const sorted = [...visibleHistoryChecklists].sort(
      (a, b) => (b.completedAt ?? b.createdAt) - (a.completedAt ?? a.createdAt)
    );
    if (!q) return sorted;
    return sorted.filter((list) => list.title.toLowerCase().includes(q));
  }, [visibleHistoryChecklists, searchQuery]);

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
    for (const list of visibleHistoryChecklists) {
      totalSpent += getChecklistStats(list).totalSpent;
    }
    const activeLists = Math.max(0, visibleHistoryChecklists.length - completedChecklists.length);
    return {
      completedTrips: completedChecklists.length,
      itemsPurchased: purchasedItemsLog.length,
      activeLists,
      totalSpent: Math.round(totalSpent * 100) / 100,
    };
  }, [visibleHistoryChecklists, completedChecklists.length, purchasedItemsLog.length]);

  const renderCompletedChecklist = useCallback(
    ({ item }: { item: Checklist }) => (
      <HistoryChecklistCard
        item={item}
        cardPadding={cardPadding}
        horizontalPadding={horizontalPadding}
        isCompact={isCompact}
        onSelect={setSelectedDetailChecklist}
      />
    ),
    [cardPadding, horizontalPadding, isCompact]
  );

  const renderPurchasedItem = useCallback(
    ({ item: entry }: { item: PurchasedItemEntry }) => (
      <HistoryPurchasedItemRow
        entry={entry}
        cardPadding={cardPadding}
        horizontalPadding={horizontalPadding}
      />
    ),
    [cardPadding, horizontalPadding]
  );

  const topPadding =
    Platform.OS === 'web' ? 68 : safeAreaInsets.top + Spacing.two;
  const bottomPadding =
    Platform.OS === 'android' && keyboardHeight > 0
      ? Spacing.three
      : safeAreaInsets.bottom + BottomTabInset + Spacing.four;

  const activeSegmentBg = theme.primary;

  const renderTopHeader = () => (
    <LinearGradient
      colors={[
        theme.historyHeaderGradient[0],
        theme.historyHeaderGradient[1],
        isDark ? 'rgba(16, 24, 32, 0)' : 'rgba(241, 246, 249, 0)',
      ]}
      locations={[0, 0.72, 1]}
      style={[
        styles.topHeaderBar,
        {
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
            <View style={[styles.eyebrowDot, { backgroundColor: theme.deepSlate }]} />
            <Text style={[styles.eyebrowText, { color: theme.deepSlate }]}>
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
    </LinearGradient>
  );

  const hasAnyAnalytics =
    totals.completedTrips + totals.itemsPurchased + totals.activeLists > 0;
  const segWeightTrips = hasAnyAnalytics ? Math.max(1, totals.completedTrips * 2) : 2;
  const segWeightItems = hasAnyAnalytics ? Math.max(1.2, Math.min(6, totals.itemsPurchased * 0.6)) : 3;
  const segWeightActive = hasAnyAnalytics ? Math.max(1, totals.activeLists * 2) : 2;
  const segWeightSpend = totals.totalSpent > 0 ? 2.5 : 1.5;

  const listHeader = (
    <View style={styles.headerContent}>
      {renderTopHeader()}

      <View style={[styles.bodyHeaderWrap, { paddingHorizontal: horizontalPadding }]}>
        {/* Image 1 Screen 2: Analytics Card with colored icon, watermark, dots & segmented bar */}
        <View
          style={[
            styles.analyticsCard,
            IosShadow,
            {
              backgroundColor: theme.card,
              borderColor: theme.border,
              paddingHorizontal: cardPadding,
              paddingVertical: cardPadding,
            },
          ]}>
          <CardBackdropImage scene="mountains" />
          <View style={styles.analyticsTopRow}>
            <View style={styles.analyticsTitleGroup}>
              <Icon3D name="receipt" size="sm" tone="plum" />
              <Text style={[styles.analyticsTitle, { color: theme.text }]}>Analytics</Text>
            </View>
            <View
              style={[
                styles.analyticsPeriodPill,
                { backgroundColor: theme.elevatedSurface, borderColor: theme.border },
              ]}>
              <Text style={[styles.analyticsPeriodText, { color: theme.textSecondary }]}>
                All Time
              </Text>
            </View>
          </View>

          <View style={styles.analyticsGrid}>
            <View style={[styles.analyticsRow, isCompact && styles.analyticsRowCompact]}>
              <View style={styles.analyticsStatItem}>
                <View style={[styles.analyticsDot, { backgroundColor: theme.warningSoft }]} />
                <Text
                  style={[
                    styles.analyticsStatLabel,
                    isCompact && styles.analyticsStatLabelCompact,
                    { color: theme.textSecondary },
                  ]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.82}>
                  Trips Done
                </Text>
                <Text
                  style={[
                    styles.analyticsStatValue,
                    isCompact && styles.analyticsStatValueCompact,
                    { color: theme.text },
                  ]}>
                  {totals.completedTrips}
                </Text>
              </View>

              <View style={styles.analyticsStatItem}>
                <View style={[styles.analyticsDot, { backgroundColor: theme.primary }]} />
                <Text
                  style={[
                    styles.analyticsStatLabel,
                    isCompact && styles.analyticsStatLabelCompact,
                    { color: theme.textSecondary },
                  ]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.82}>
                  Total Spend
                </Text>
                <Text
                  style={[
                    styles.analyticsStatValue,
                    isCompact && styles.analyticsStatValueCompact,
                    { color: theme.deepSlate },
                  ]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.82}>
                  {formatPrice(totals.totalSpent)}
                </Text>
              </View>
            </View>

            <View style={[styles.analyticsRow, isCompact && styles.analyticsRowCompact]}>
              <View style={styles.analyticsStatItem}>
                <View style={[styles.analyticsDot, { backgroundColor: theme.successSoft }]} />
                <Text
                  style={[
                    styles.analyticsStatLabel,
                    isCompact && styles.analyticsStatLabelCompact,
                    { color: theme.textSecondary },
                  ]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.82}>
                  Items Bought
                </Text>
                <Text
                  style={[
                    styles.analyticsStatValue,
                    isCompact && styles.analyticsStatValueCompact,
                    { color: theme.success },
                  ]}>
                  {totals.itemsPurchased}
                </Text>
              </View>

              <View style={styles.analyticsStatItem}>
                <View style={[styles.analyticsDot, { backgroundColor: theme.lavenderText }]} />
                <Text
                  style={[
                    styles.analyticsStatLabel,
                    isCompact && styles.analyticsStatLabelCompact,
                    { color: theme.textSecondary },
                  ]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.82}>
                  Active Lists
                </Text>
                <Text
                  style={[
                    styles.analyticsStatValue,
                    isCompact && styles.analyticsStatValueCompact,
                    { color: theme.text },
                  ]}>
                  {totals.activeLists}
                </Text>
              </View>
            </View>
          </View>

          <View style={styles.segmentedBarRow}>
            <View
              style={[
                styles.segmentedBarPiece,
                { flex: segWeightItems, backgroundColor: theme.successSoft },
              ]}
            />
            <View
              style={[
                styles.segmentedBarPiece,
                { flex: segWeightSpend, backgroundColor: theme.primary },
              ]}
            />
            <View
              style={[
                styles.segmentedBarPiece,
                {
                  flex: segWeightActive,
                  backgroundColor: isDark ? theme.lavenderText : theme.lavender,
                },
              ]}
            />
            <View
              style={[
                styles.segmentedBarPiece,
                { flex: segWeightTrips, backgroundColor: theme.warningSoft },
              ]}
            />
          </View>
        </View>

        <View
          style={[
            styles.segmentedControl,
            {
              backgroundColor: theme.lightBlue,
              borderColor: theme.border,
            },
          ]}>
          <Pressable
            onPress={() => setHistoryTab('calendar')}
            style={[
              styles.segmentBtn,
              historyTab === 'calendar' && {
                backgroundColor: activeSegmentBg,
              },
            ]}>
            <Text
              style={[
                styles.segmentText,
                isNarrow && styles.segmentTextNarrow,
                {
                  color: historyTab === 'calendar' ? theme.primaryText : theme.deepSlate,
                  fontFamily: historyTab === 'calendar' ? FontFamily.bold : FontFamily.medium,
                },
              ]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.8}>
              Calendar
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setHistoryTab('checklists')}
            style={[
              styles.segmentBtn,
              historyTab === 'checklists' && {
                backgroundColor: activeSegmentBg,
              },
            ]}>
            <Text
              style={[
                styles.segmentText,
                isNarrow && styles.segmentTextNarrow,
                {
                  color: historyTab === 'checklists' ? theme.primaryText : theme.deepSlate,
                  fontFamily: historyTab === 'checklists' ? FontFamily.bold : FontFamily.medium,
                },
              ]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.8}>
              {isCompact
                ? `Done (${completedChecklists.length})`
                : `Completed (${completedChecklists.length})`}
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setHistoryTab('items')}
            style={[
              styles.segmentBtn,
              historyTab === 'items' && {
                backgroundColor: activeSegmentBg,
              },
            ]}>
            <Text
              style={[
                styles.segmentText,
                isNarrow && styles.segmentTextNarrow,
                {
                  color: historyTab === 'items' ? theme.primaryText : theme.deepSlate,
                  fontFamily: historyTab === 'items' ? FontFamily.bold : FontFamily.medium,
                },
              ]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.8}>
              Items ({purchasedItemsLog.length})
            </Text>
          </Pressable>
        </View>

        <View
          style={[
            styles.searchBox,
            IosShadow,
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
            placeholderTextColor={theme.placeholder}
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
        <AmbientBackground variant="history" />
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

  return (
    <KeyboardAvoidingView
      onLayout={onContainerLayout}
      style={[
        styles.screen,
        { backgroundColor: theme.background },
        Platform.OS === 'android' && androidBottomInset > 0
          ? { paddingBottom: androidBottomInset }
          : null,
      ]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <AmbientBackground variant="history" />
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
          <View style={[styles.calendarBodyWrap, { paddingHorizontal: horizontalPadding }]}>
            {searchQuery.trim().length > 0 ? (
              <View
                style={[
                  styles.searchResultsCard,
                  IosShadow,
                  {
                    backgroundColor: theme.card,
                    borderColor: theme.border,
                    paddingVertical: cardPadding,
                    paddingHorizontal: cardPadding,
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
                      { backgroundColor: theme.elevatedSurface, borderColor: theme.border },
                    ]}>
                    <Text style={[styles.emptySubtitle, { color: theme.textSecondary }]}>
                      No checklists named &quot;{searchQuery.trim()}&quot; found.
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
                          borderRadius={Radii.inner}
                          style={[
                            styles.searchResultRow,
                            { backgroundColor: theme.elevatedSurface, borderColor: theme.border },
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
            <View style={[styles.emptyWrap, { paddingHorizontal: horizontalPadding }]}>
              <View
                style={[
                  styles.emptyCard,
                  IosShadow,
                  {
                    backgroundColor: theme.card,
                    borderColor: theme.border,
                    paddingHorizontal: cardPadding,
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
            <View style={[styles.emptyWrap, { paddingHorizontal: horizontalPadding }]}>
              <View
                style={[
                  styles.emptyCard,
                  IosShadow,
                  {
                    backgroundColor: theme.card,
                    borderColor: theme.border,
                    paddingHorizontal: cardPadding,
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
  topHeaderBar: {
    width: '100%',
    paddingBottom: Spacing.three,
    zIndex: 2,
  },
  listContent: {
    flexGrow: 1,
    width: '100%',
  },
  headerContent: {
    gap: Spacing.two + 4,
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
  analyticsCard: {
    borderRadius: 22,
    borderWidth: 1,
    gap: 14,
    overflow: 'hidden',
    position: 'relative',
  },
  cardCornerWatermark: {
    position: 'absolute',
    right: 2,
    bottom: -2,
    width: 96,
    height: 96,
    opacity: 0.30,
  },
  itemLogWatermark: {
    position: 'absolute',
    right: 2,
    bottom: -2,
    width: 82,
    height: 82,
    opacity: 0.25,
  },
  analyticsTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 2,
  },
  analyticsTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  analyticsTitle: {
    fontFamily: FontFamily.extrabold,
    fontSize: 17.5,
  },
  analyticsPeriodPill: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  analyticsPeriodText: {
    fontFamily: FontFamily.semibold,
    fontSize: 11.5,
  },
  analyticsGrid: {
    gap: 10,
    zIndex: 2,
  },
  analyticsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  analyticsRowCompact: {
    gap: 8,
  },
  analyticsStatItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minWidth: 0,
  },
  analyticsDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  analyticsStatLabel: {
    flex: 1,
    fontFamily: FontFamily.medium,
    fontSize: 12.5,
  },
  analyticsStatLabelCompact: {
    fontSize: 11,
  },
  analyticsStatValue: {
    fontFamily: FontFamily.extrabold,
    fontSize: 14.5,
  },
  analyticsStatValueCompact: {
    fontSize: 13,
  },
  segmentedBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 10,
    zIndex: 2,
  },
  segmentedBarPiece: {
    height: '100%',
    borderRadius: 5,
  },
  historyRightCol: {
    alignItems: 'flex-end',
    gap: 8,
  },
  avatarStack: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarStackItem: {
    borderRadius: 12,
    borderWidth: 2,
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
    overflow: 'hidden',
    position: 'relative',
  },
  historyHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
    zIndex: 2,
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
    zIndex: 2,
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
    overflow: 'hidden',
    position: 'relative',
  },
  itemLogLeft: {
    flex: 1,
    gap: 6,
    zIndex: 2,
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
    zIndex: 2,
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
});
