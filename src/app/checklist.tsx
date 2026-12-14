import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { CardBackdropImage } from '@/components/ui/CardBackdropImage';
import {
  ActivityIndicator,
  BackHandler,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AmbientBackground } from '@/components/AmbientBackground';
import { AddPaymentModal } from '@/components/checklist/AddPaymentModal';
import { ChecklistForm } from '@/components/checklist/ChecklistForm';
import { ChecklistGroupModal } from '@/components/checklist/ChecklistGroupModal';
import { ChecklistItemCard } from '@/components/checklist/ChecklistItemCard';
import { ConfirmDeleteModal } from '@/components/checklist/ConfirmDeleteModal';
import { EditItemModal } from '@/components/checklist/EditItemModal';
import { FinishChecklistModal } from '@/components/checklist/FinishChecklistModal';
import { PurchasePriceModal } from '@/components/checklist/PurchasePriceModal';
import { SearchAndSortBar } from '@/components/checklist/SearchAndSortBar';
import { MenuButton } from '@/components/menu/MenuButton';
import { UserAvatar } from '@/components/menu/UserAvatar';
import { ActorBadge } from '@/components/ui/ActorBadge';
import { BlueGradientButton } from '@/components/ui/BlueGradientButton';
import { Icon3D } from '@/components/ui/Icon3D';
import { PaymentModeBadge } from '@/components/ui/PaymentModeBadge';
import { BottomTabInset, FontFamily, IosShadow, Radii, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useChecklistContext } from '@/context/ChecklistContext';
import { useMeasuredKeyboardAvoidance } from '@/hooks/use-keyboard-inset';
import { useResponsive } from '@/hooks/use-responsive';
import { useTheme, useThemeMode } from '@/hooks/use-theme';
import { CategoryFilter, ChecklistItem, SortOption, StatusFilter } from '@/types/checklist';
import {
  filterAndSortItems,
  formatPrice,
  formatWeightKg,
  getChecklistPermissions,
  getChecklistStats,
  getInBillCategorySummary,
  summarizeMemberPermissions,
} from '@/utils/checklist-helpers';

const ItemSeparator = () => <View style={styles.itemSeparator} />;
const itemKeyExtractor = (item: ChecklistItem) => item.id;

export default function ChecklistScreen() {
  const theme = useTheme();
  const { isDark } = useThemeMode();
  const safeAreaInsets = useSafeAreaInsets();
  const { keyboardHeight, androidBottomInset, onContainerLayout } = useMeasuredKeyboardAvoidance();
  const { isCompact, horizontalPadding, cardPadding } = useResponsive();
  const { user } = useAuth();
  const {
    checklists,
    activeChecklist,
    isLoaded,
    createChecklist,
    addPaymentToChecklist,
    selectChecklist,
    completeChecklist,
    addItem,
    updateItem,
    incrementQuantity,
    deleteItem,
    markAsPurchased,
    markAsUnpurchased,
    bulkIncrementQuantity,
    bulkDeleteItems,
    bulkMarkAsInBill,
    bulkMarkAsUnpurchased,
  } = useChecklistContext();

  const perms = useMemo(
    () => getChecklistPermissions(activeChecklist, user?.id),
    [activeChecklist, user?.id]
  );

  const canFinishList = perms.isCreator || perms.canDoAll || perms.canFinish;
  const canAddPaymentOrEdit = perms.isCreator || perms.canDoAll || perms.canAddPayment;
  const canAddOrEditItems = perms.isCreator || perms.canDoAll || perms.canAddItems;
  const canPurchaseItems = perms.isCreator || perms.canDoAll || perms.canPurchase;

  const [searchQuery, setSearchQuery] = useState('');
  const [sortOption, setSortOption] = useState<SortOption>('newest');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');

  const [editingItem, setEditingItem] = useState<ChecklistItem | null>(null);
  const [purchasingItem, setPurchasingItem] = useState<ChecklistItem | null>(null);
  const [deletingItem, setDeletingItem] = useState<ChecklistItem | null>(null);
  const [selectedItemIds, setSelectedItemIds] = useState<string[]>([]);
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);
  const [showAddPaymentModal, setShowAddPaymentModal] = useState(false);
  const [showFinishModal, setShowFinishModal] = useState(false);
  const [showGroupModal, setShowGroupModal] = useState(false);

  const activeLists = useMemo(
    () => checklists.filter((list) => !list.isCompleted),
    [checklists]
  );

  const stats = useMemo(() => {
    if (!activeChecklist) {
      return {
        totalItems: 0,
        purchasedCount: 0,
        pendingCount: 0,
        totalSpent: 0,
        directItemsSpent: 0,
        categoryInBillSpent: 0,
        overallBudget: 0,
        remainingAmount: 0,
        totalKg: 0,
      };
    }
    return getChecklistStats(activeChecklist);
  }, [activeChecklist]);

  const visibleItems = useMemo(() => {
    if (!activeChecklist) return [];
    return filterAndSortItems(
      activeChecklist.items,
      searchQuery,
      sortOption,
      statusFilter,
      categoryFilter
    );
  }, [activeChecklist, searchQuery, sortOption, statusFilter, categoryFilter]);

  const activeChecklistId = activeChecklist?.id ?? '';
  const canSelectItems = canPurchaseItems || canAddOrEditItems;
  const selectedSet = useMemo(() => new Set(selectedItemIds), [selectedItemIds]);
  const selectionMode = selectedItemIds.length > 0;

  useEffect(() => {
    setSelectedItemIds([]);
    setConfirmBulkDelete(false);
  }, [activeChecklistId]);

  useEffect(() => {
    if (!activeChecklist) {
      setSelectedItemIds([]);
      return;
    }
    const existingIds = new Set(activeChecklist.items.map((i) => i.id));
    setSelectedItemIds((prev) => {
      const next = prev.filter((id) => existingIds.has(id));
      return next.length === prev.length ? prev : next;
    });
  }, [activeChecklist]);

  useEffect(() => {
    if (Platform.OS !== 'android' || !selectionMode) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setSelectedItemIds([]);
      return true;
    });
    return () => sub.remove();
  }, [selectionMode]);

  const selectedItems = useMemo(() => {
    if (!activeChecklist || selectedItemIds.length === 0) return [];
    return activeChecklist.items.filter((i) => selectedSet.has(i.id));
  }, [activeChecklist, selectedItemIds.length, selectedSet]);

  const allVisibleSelected = useMemo(
    () => visibleItems.length > 0 && visibleItems.every((i) => selectedSet.has(i.id)),
    [visibleItems, selectedSet]
  );

  const handleLongPressItem = useCallback((item: ChecklistItem) => {
    setSelectedItemIds((prev) => (prev.includes(item.id) ? prev : [...prev, item.id]));
  }, []);

  const handleToggleSelectItem = useCallback((item: ChecklistItem) => {
    setSelectedItemIds((prev) =>
      prev.includes(item.id) ? prev.filter((id) => id !== item.id) : [...prev, item.id]
    );
  }, []);

  const handleSelectAllToggle = useCallback(() => {
    if (allVisibleSelected) {
      setSelectedItemIds([]);
    } else {
      setSelectedItemIds(visibleItems.map((item) => item.id));
    }
  }, [allVisibleSelected, visibleItems]);

  const handleClearSelection = useCallback(() => {
    setSelectedItemIds([]);
  }, []);

  const handleAddItem = useCallback(
    (input: {
      name: string;
      quantity: number;
      weight?: string | null;
      weightKg: number | null;
      category?: string;
    }) => {
      if (activeChecklistId) {
        addItem(activeChecklistId, input);
      }
    },
    [activeChecklistId, addItem]
  );

  const handleIncrementQty = useCallback(
    (id: string) => {
      if (activeChecklistId) {
        incrementQuantity(activeChecklistId, id, 1);
      }
    },
    [activeChecklistId, incrementQuantity]
  );

  const renderChecklistItem = useCallback(
    ({ item }: { item: ChecklistItem }) => (
      <View style={[styles.itemRowWrap, { paddingHorizontal: horizontalPadding }]}>
        <ChecklistItemCard
          item={item}
          canPurchase={canPurchaseItems}
          canManageItems={canAddOrEditItems}
          selectionMode={selectionMode}
          isSelected={selectedSet.has(item.id)}
          onLongPressItem={canSelectItems ? handleLongPressItem : undefined}
          onToggleSelect={handleToggleSelectItem}
          onEdit={setEditingItem}
          onAddQuantity={handleIncrementQty}
          onDelete={setDeletingItem}
          onPurchasePress={setPurchasingItem}
        />
      </View>
    ),
    [
      canPurchaseItems,
      canAddOrEditItems,
      canSelectItems,
      selectionMode,
      selectedSet,
      handleLongPressItem,
      handleToggleSelectItem,
      handleIncrementQty,
      horizontalPadding,
    ]
  );

  const handleFinishPress = () => {
    if (!activeChecklist) return;
    const inBillGroups = getInBillCategorySummary(activeChecklist);
    if (inBillGroups.length > 0) {
      setShowFinishModal(true);
      return;
    }
    completeChecklist(activeChecklist.id);
    router.navigate('/history');
  };

  const topPadding =
    Platform.OS === 'web' ? 68 : safeAreaInsets.top + Spacing.two;
  const bottomPadding =
    (Platform.OS === 'android' && keyboardHeight > 0
      ? Spacing.three
      : safeAreaInsets.bottom + BottomTabInset + Spacing.four) +
    (selectionMode ? 76 : 0);

  const renderTopHeader = (titleText: string, subtitleText: string) => (
    <LinearGradient
      colors={[
        theme.checklistHeroGradient[0],
        theme.checklistHeroGradient[1],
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
      <View style={styles.topHeaderRow}>
        <View style={styles.topHeaderLeft}>
          <View
            style={[
              styles.heroEyebrowPill,
              {
                backgroundColor: theme.heroGlassPillBg,
                borderColor: theme.heroGlassPillBorder,
              },
            ]}>
            <View style={[styles.heroEyebrowDot, { backgroundColor: theme.primary }]} />
            <Text style={[styles.heroEyebrowText, { color: theme.deepSlate }]}>
              ACTIVE CHECKLIST
            </Text>
          </View>
          <Text
            style={[
              styles.heroTitle,
              isCompact && styles.heroTitleCompact,
              { color: theme.heroOnSurface },
            ]}
            numberOfLines={2}>
            {titleText}
          </Text>
          <Text
            style={[
              styles.heroSubtitle,
              isCompact && styles.heroSubtitleCompact,
              { color: theme.heroOnSurfaceMuted },
            ]}
            numberOfLines={2}>
            {subtitleText}
          </Text>
        </View>
        <MenuButton variant="hero" />
      </View>
    </LinearGradient>
  );

  if (!isLoaded) {
    return (
      <View style={[styles.screen, { backgroundColor: theme.background }]}>
        <AmbientBackground variant="checklist" />
        {renderTopHeader('Checklist', 'Loading your active shopping checklist...')}
        <View style={[styles.fullCenterBody, { paddingBottom: bottomPadding }]}>
          <ActivityIndicator size="small" color={theme.primary} />
          <Text style={[styles.emptySubtitle, { color: theme.textSecondary }]}>
            Loading checklist...
          </Text>
        </View>
      </View>
    );
  }

  if (!activeChecklist) {
    return (
      <View style={[styles.screen, { backgroundColor: theme.background }]}>
        <AmbientBackground variant="checklist" />
        {renderTopHeader('Checklist', 'Select or start a shopping checklist')}
        <View
          style={[
            styles.emptyScreenBody,
            {
              paddingHorizontal: horizontalPadding,
              paddingTop: Spacing.three,
              paddingBottom: bottomPadding,
            },
          ]}>
          <View
            style={[
              styles.emptyCenterContent,
              IosShadow,
              {
                backgroundColor: theme.card,
                borderColor: theme.border,
                paddingHorizontal: cardPadding + 4,
              },
            ]}>
            <Icon3D name="checklist" size="xl" tone="terracotta" />
            <Text style={[styles.noListTitle, { color: theme.text }]}>No Active Checklist</Text>
            <Text style={[styles.emptySubtitle, { color: theme.textSecondary }]}>
              Create a checklist with your starting budget on the Home tab, or start a quick
              grocery list here.
            </Text>

            <View style={[styles.noListActions, isCompact && styles.noListActionsCompact]}>
              <Pressable
                onPress={() => router.navigate('/')}
                style={({ pressed }) => [
                  styles.noListBtn,
                  { backgroundColor: theme.lightBlue, borderColor: theme.border, borderWidth: 1 },
                  pressed && styles.pressed,
                ]}>
                <Text style={[styles.noListBtnText, { color: theme.deepSlate }]}>Go to Home</Text>
              </Pressable>

              <BlueGradientButton
                onPress={() =>
                  createChecklist({
                    title: 'Daily Groceries',
                    initialPayment: 0,
                    paymentMethod: 'cash',
                  })
                }
                height={44}
                borderRadius={Radii.button}
                style={styles.noListBtn}>
                <Text style={[styles.noListBtnText, { color: theme.primaryText }]}>
                  Quick Start List
                </Text>
              </BlueGradientButton>
            </View>
          </View>
        </View>
      </View>
    );
  }

  const isOverBudget = stats.remainingAmount < 0;
  const payments = Array.isArray(activeChecklist.payments) ? activeChecklist.payments : [];
  const members = Array.isArray(activeChecklist.members) ? activeChecklist.members : [];
  const memberCount = members.length;
  const completionPct =
    stats.totalItems > 0 ? Math.round((stats.purchasedCount / stats.totalItems) * 100) : 0;
  const nextPendingItem = activeChecklist.items.find((it) => !it.isPurchased) ?? null;
  const avatarPeople = [
    ...(activeChecklist.createdBy
      ? [
          {
            id: activeChecklist.createdBy.id,
            name: activeChecklist.createdBy.name,
            photo: activeChecklist.createdBy.profilePhoto,
          },
        ]
      : []),
    ...members.map((m) => ({ id: m.userId, name: m.name, photo: m.profilePhoto })),
  ].slice(0, 3);
  const chipActiveBg = theme.primary;

  const listHeader = (
    <View style={styles.headerContent}>
      {renderTopHeader(
        activeChecklist.title,
        `${stats.purchasedCount} of ${stats.totalItems} items purchased • Remaining ${formatPrice(stats.remainingAmount)}`
      )}

      <View style={[styles.bodyHeaderWrap, { paddingHorizontal: horizontalPadding }]}>
        {/* Layered Frosted Progress & Budget Frame (Image 2 style) */}
        <View
          style={[
            styles.frostedFrame,
            IosShadow,
            {
              backgroundColor: theme.frostedFrameBg,
              borderColor: theme.secondaryBorder,
            },
          ]}>
          {/* Top Frosted Progress Strip */}
          <View style={styles.frostedTopStrip}>
            <View style={styles.frostedTopRow}>
              <View style={styles.frostedLabelRow}>
                <Icon3D
                  name={completionPct >= 100 ? 'check' : 'checklist'}
                  size="xs"
                  tone={completionPct >= 100 ? 'sage' : 'terracotta'}
                />
                <Text
                  style={[
                    styles.frostedTitle,
                    isCompact && styles.frostedTitleCompact,
                    { color: theme.text },
                  ]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.85}>
                  Overall progress
                </Text>
              </View>
              <Text
                style={[
                  styles.frostedPctText,
                  isCompact && styles.frostedPctTextCompact,
                  { color: theme.deepSlate },
                ]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.85}>
                {completionPct}% • {stats.purchasedCount}/{stats.totalItems} items
              </Text>
            </View>
            <View
              style={[
                styles.frostedProgressTrack,
                {
                  backgroundColor: isDark
                    ? 'rgba(255, 255, 255, 0.10)'
                    : 'rgba(65, 107, 137, 0.14)',
                },
              ]}>
              <View
                style={[
                  styles.frostedProgressFill,
                  {
                    width: `${completionPct}%`,
                    backgroundColor:
                      completionPct >= 100
                        ? theme.success
                        : isDark
                          ? theme.primary
                          : theme.deepSlate,
                  },
                ]}
              />
            </View>
          </View>

          {/* Crisp Inner Card */}
          <View
            style={[
              styles.innerHeroCard,
              {
                backgroundColor: theme.cardSolid,
                borderColor: theme.border,
                paddingVertical: cardPadding,
                paddingHorizontal: cardPadding,
              },
            ]}>
            <CardBackdropImage scene="waves" />
            <View style={styles.innerHeroTopRow}>
              <Icon3D
                name={activeChecklist.paymentMethod === 'gpay' ? 'cart' : 'basket'}
                size="md"
                tone="terracotta"
              />
              <View style={styles.topPillsRow}>
                <PaymentModeBadge method={activeChecklist.paymentMethod} />
                <ActorBadge actor={activeChecklist.createdBy} prefix="Created by" />
                {!perms.isCreator ? (
                  <View style={[styles.sharedPermsPill, { backgroundColor: theme.secondaryBg }]}>
                    <Text style={[styles.sharedPermsText, { color: theme.secondary }]}>
                      {summarizeMemberPermissions(perms)}
                    </Text>
                  </View>
                ) : null}
              </View>

              {avatarPeople.length > 0 ? (
                <Pressable
                  onPress={() => setShowGroupModal(true)}
                  hitSlop={6}
                  style={({ pressed }) => [styles.avatarStack, pressed && styles.pressed]}
                  accessibilityLabel="Manage group members">
                  {avatarPeople.map((person, idx) => (
                    <View
                      key={`${person.id}-${idx}`}
                      style={[
                        styles.avatarStackItem,
                        {
                          borderColor: theme.cardSolid,
                          marginLeft: idx === 0 ? 0 : -8,
                        },
                      ]}>
                      <UserAvatar name={person.name} photo={person.photo} size={24} />
                    </View>
                  ))}
                </Pressable>
              ) : null}
            </View>

            {/* 2x2 Budget & Items Grid */}
            <View style={styles.summaryGrid}>
              <View style={[styles.summaryRow, isCompact && styles.summaryRowCompact]}>
                <View
                  style={[
                    styles.summaryCell,
                    isCompact && styles.summaryCellCompact,
                    {
                      backgroundColor: theme.elevatedSurface,
                      borderColor: theme.border,
                      borderWidth: 1,
                    },
                  ]}>
                  <Text style={[styles.summaryLabel, { color: theme.textSecondary }]}>
                    No. of Items
                  </Text>
                  <Text style={[styles.summaryValue, { color: theme.text }]}>
                    {stats.purchasedCount}/{stats.totalItems}
                  </Text>
                </View>

                <View
                  style={[
                    styles.summaryCell,
                    isCompact && styles.summaryCellCompact,
                    {
                      backgroundColor: theme.elevatedSurface,
                      borderColor: theme.border,
                      borderWidth: 1,
                    },
                  ]}>
                  <Text style={[styles.summaryLabel, { color: theme.textSecondary }]}>
                    Overall Budget
                  </Text>
                  <Text style={[styles.summaryValue, { color: theme.text }]}>
                    {formatPrice(stats.overallBudget)}
                  </Text>
                </View>
              </View>

              <View style={[styles.summaryRow, isCompact && styles.summaryRowCompact]}>
                <View
                  style={[
                    styles.summaryCell,
                    isCompact && styles.summaryCellCompact,
                    {
                      backgroundColor: theme.lightBlue,
                      borderColor: theme.secondaryBorder,
                      borderWidth: 1,
                    },
                  ]}>
                  <Text style={[styles.summaryLabel, { color: theme.textSecondary }]}>
                    Purchased Amount
                  </Text>
                  <Text style={[styles.summaryValue, { color: theme.deepSlate }]}>
                    {formatPrice(stats.totalSpent)}
                  </Text>
                </View>

                <View
                  style={[
                    styles.summaryCell,
                    isCompact && styles.summaryCellCompact,
                    {
                      backgroundColor: isOverBudget ? theme.dangerBg : theme.successBg,
                      borderColor: isOverBudget ? theme.dangerSoft : theme.cashGreenBorder,
                      borderWidth: 1,
                    },
                  ]}>
                  <Text
                    style={[
                      styles.summaryLabel,
                      { color: isOverBudget ? theme.dangerText : theme.success },
                    ]}>
                    Remaining Amount
                  </Text>
                  <Text
                    style={[
                      styles.summaryValue,
                      { color: isOverBudget ? theme.dangerText : theme.success },
                    ]}>
                    {formatPrice(stats.remainingAmount)}
                  </Text>
                </View>
              </View>
            </View>

            {payments.length > 0 ? (
              <View style={[styles.paymentsContributorsBox, { borderTopColor: theme.border }]}>
                <Pressable
                  disabled={!canAddPaymentOrEdit}
                  onPress={() => setShowAddPaymentModal(true)}
                  hitSlop={6}
                  style={({ pressed }) => [
                    styles.paymentsContribHeader,
                    canAddPaymentOrEdit && pressed && styles.pressed,
                  ]}>
                  <Text style={[styles.paymentsContribTitle, { color: theme.textSecondary }]}>
                    PAYMENTS ADDED BY ({payments.length})
                  </Text>
                  {canAddPaymentOrEdit ? (
                    <Text style={[styles.paymentsContribHint, { color: theme.deepSlate }]}>
                      View all ›
                    </Text>
                  ) : null}
                </Pressable>
                <ScrollView
                  horizontal
                  nestedScrollEnabled
                  showsHorizontalScrollIndicator
                  contentContainerStyle={styles.paymentsContribRow}>
                  {payments.map((entry) => (
                    <View
                      key={entry.id}
                      style={[
                        styles.paymentEntryChip,
                        { backgroundColor: theme.elevatedSurface, borderColor: theme.border },
                      ]}>
                      <ActorBadge
                        actor={entry.addedBy ?? activeChecklist.createdBy}
                        size="xs"
                      />
                      <Text style={[styles.paymentEntryAmt, { color: theme.deepSlate }]}>
                        +{formatPrice(entry.amount)}
                      </Text>
                    </View>
                  ))}
                </ScrollView>
              </View>
            ) : null}

            {/* Action Pills Row */}
            <View style={[styles.headerButtonsRow, isCompact && styles.headerButtonsRowCompact]}>
              {canFinishList ? (
                <Pressable
                  onPress={handleFinishPress}
                  style={({ pressed }) => [
                    styles.finishButton,
                    { backgroundColor: theme.successBg, borderColor: theme.cashGreenBorder },
                    pressed && styles.pressed,
                  ]}>
                  <Icon3D name="check" size="xs" tone="sage" />
                  <Text style={[styles.finishButtonText, { color: theme.success }]}>
                    Finish Checklist
                  </Text>
                </Pressable>
              ) : null}

              {canAddPaymentOrEdit ? (
                <Pressable
                  onPress={() => setShowAddPaymentModal(true)}
                  style={({ pressed }) => [
                    styles.addBudgetChip,
                    { backgroundColor: theme.secondaryBg, borderColor: theme.secondaryBorder },
                    pressed && styles.pressed,
                  ]}>
                  <Icon3D name="wallet" size="xs" tone="sage" />
                  <Text style={[styles.addBudgetChipText, { color: theme.secondary }]}>
                    Payments ({payments.length}) +
                  </Text>
                </Pressable>
              ) : null}

              <Pressable
                onPress={() => setShowGroupModal(true)}
                style={({ pressed }) => [
                  styles.addBudgetChip,
                  { backgroundColor: theme.elevatedSurface, borderColor: theme.border },
                  pressed && styles.pressed,
                ]}>
                <Icon3D name="connections" size="xs" tone="terracotta" />
                <Text style={[styles.addBudgetChipText, { color: theme.text }]}>
                  Group ({memberCount + 1})
                </Text>
              </Pressable>
            </View>
          </View>

          {/* Bottom Frosted Strip: Next Up / Switcher / Weight */}
          {activeLists.length > 1 || nextPendingItem || stats.totalKg > 0 ? (
            <View style={styles.frostedBottomStrip}>
              {nextPendingItem || stats.totalKg > 0 ? (
                <View style={styles.frostedNextUpRow}>
                  {nextPendingItem ? (
                    <Text
                      style={[
                        styles.frostedNextUpText,
                        isCompact && styles.frostedNextUpCompact,
                        { color: theme.textSecondary },
                      ]}
                      numberOfLines={2}>
                      Next Up:{' '}
                      <Text
                        style={[
                          styles.frostedNextUpStrong,
                          isCompact && styles.frostedNextUpCompact,
                          { color: theme.text },
                        ]}>
                        {nextPendingItem.name}
                      </Text>
                    </Text>
                  ) : (
                    <Text style={[styles.frostedNextUpStrong, { color: theme.success }]}>
                      All items purchased
                    </Text>
                  )}
                  {stats.totalKg > 0 ? (
                    <Text style={[styles.weightFooterText, { color: theme.weight }]}>
                      {formatWeightKg(stats.totalKg)}
                    </Text>
                  ) : null}
                </View>
              ) : null}

              {activeLists.length > 1 ? (
                <ScrollView
                  horizontal
                  nestedScrollEnabled
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.switcherRow}>
                  {activeLists.map((list) => {
                    const isSelected = list.id === activeChecklist.id;
                    return (
                      <Pressable
                        key={list.id}
                        onPress={() => selectChecklist(list.id)}
                        style={({ pressed }) => [
                          styles.switcherPill,
                          {
                            backgroundColor: isSelected ? chipActiveBg : theme.cardSolid,
                            borderColor: isSelected ? chipActiveBg : theme.border,
                          },
                          pressed && styles.pressed,
                        ]}>
                        <Text
                          style={[
                            styles.switcherText,
                            { color: isSelected ? theme.primaryText : theme.text },
                          ]}
                          numberOfLines={1}>
                          {list.title}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              ) : null}
            </View>
          ) : null}
        </View>

        {canAddOrEditItems ? (
          <ChecklistForm onAdd={handleAddItem} />
        ) : (
          <View
            style={[
              styles.purchaseOnlyCard,
              IosShadow,
              {
                backgroundColor: theme.cardSolid,
                borderColor: theme.border,
                paddingVertical: cardPadding,
                paddingHorizontal: cardPadding,
              },
            ]}>
            <Text style={[styles.purchaseOnlyTitle, { color: theme.text }]}>
              {canPurchaseItems ? 'Purchase-Only Permission' : 'View-Only Permission'}
            </Text>
            <Text style={[styles.purchaseOnlySub, { color: theme.textSecondary }]}>
              {canPurchaseItems
                ? 'Tap any item card below to record purchase prices. Adding or editing items is disabled by the checklist creator.'
                : 'You have view-only access to this checklist. Ask the checklist creator to grant permissions.'}
            </Text>
          </View>
        )}

        <SearchAndSortBar
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          sortOption={sortOption}
          onSortChange={setSortOption}
          statusFilter={statusFilter}
          onStatusFilterChange={setStatusFilter}
          categoryFilter={categoryFilter}
          onCategoryFilterChange={setCategoryFilter}
          counts={{
            all: stats.totalItems,
            pending: stats.pendingCount,
            purchased: stats.purchasedCount,
          }}
        />
      </View>
    </View>
  );

  const emptyComponent = (
    <View style={[styles.emptyWrap, { paddingHorizontal: horizontalPadding }]}>
      <View
        style={[
          styles.emptyState,
          IosShadow,
          {
            backgroundColor: theme.cardSolid,
            borderColor: theme.border,
            paddingHorizontal: cardPadding,
          },
        ]}>
        <Icon3D name="cart" size="xl" tone="terracotta" />
        <Text style={[styles.emptyTitle, { color: theme.text }]}>
          {activeChecklist.items.length === 0 ? 'No products in this list yet' : 'No matching items'}
        </Text>
        <Text style={[styles.emptySubtitle, { color: theme.textSecondary }]}>
          {activeChecklist.items.length === 0
            ? canAddOrEditItems
              ? 'Enter a product name, quantity, and optional weight above, then tap Add.'
              : 'The checklist creator has not added products yet.'
            : 'Try clearing your search or switching the category/status filter.'}
        </Text>
      </View>
    </View>
  );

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
      <AmbientBackground variant="checklist" />
      <FlatList
        style={styles.foregroundList}
        data={visibleItems}
        extraData={selectedItemIds}
        keyExtractor={itemKeyExtractor}
        renderItem={renderChecklistItem}
        ListHeaderComponent={listHeader}
        ListEmptyComponent={emptyComponent}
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
        ItemSeparatorComponent={ItemSeparator}
      />

      {selectionMode ? (
        <Animated.View
          entering={FadeInDown.duration(180)}
          style={[
            styles.selectionTopBar,
            IosShadow,
            {
              top: topPadding,
              left: horizontalPadding,
              right: horizontalPadding,
              backgroundColor: theme.cardSolid,
              borderColor: isDark ? theme.primary : theme.deepSlate,
            },
          ]}>
          <View style={styles.selectionTopLeft}>
            <Pressable
              onPress={handleClearSelection}
              hitSlop={8}
              style={({ pressed }) => [
                styles.selectionCloseBtn,
                { backgroundColor: theme.elevatedSurface, borderColor: theme.border },
                pressed && styles.pressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Cancel selection">
              <Icon3D name="close" size="xs" tone="stone" />
            </Pressable>
            <View style={styles.selectionCountCol}>
              <Text style={[styles.selectionCountText, { color: theme.text }]}>
                {selectedItemIds.length} Selected
              </Text>
              <Text style={[styles.selectionSubText, { color: theme.textSecondary }]}>
                Tap items to toggle
              </Text>
            </View>
          </View>

          <Pressable
            onPress={handleSelectAllToggle}
            style={({ pressed }) => [
              styles.selectAllBtn,
              {
                backgroundColor: allVisibleSelected ? theme.lightBlue : theme.primary,
                borderColor: allVisibleSelected ? theme.secondaryBorder : theme.primary,
              },
              pressed && styles.pressed,
            ]}
            accessibilityRole="button"
            accessibilityLabel={allVisibleSelected ? 'Deselect all items' : 'Select all items'}>
            <Icon3D
              name="check"
              size="xs"
              tone={allVisibleSelected ? 'slate' : 'espresso'}
            />
            <Text
              style={[
                styles.selectAllBtnText,
                { color: allVisibleSelected ? theme.deepSlate : theme.primaryText },
              ]}>
              {allVisibleSelected ? 'Deselect All' : `Select All (${visibleItems.length})`}
            </Text>
          </Pressable>
        </Animated.View>
      ) : null}

      {selectionMode ? (
        <Animated.View
          entering={FadeInUp.duration(180)}
          style={[
            styles.selectionBottomBar,
            IosShadow,
            {
              bottom:
                Platform.OS === 'android' && keyboardHeight > 0
                  ? 10
                  : safeAreaInsets.bottom + BottomTabInset + 10,
              left: horizontalPadding,
              right: horizontalPadding,
              backgroundColor: theme.cardSolid,
              borderColor: theme.border,
            },
          ]}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.selectionActionsRow}>
            {canPurchaseItems && selectedItems.length === 1 ? (
              <Pressable
                onPress={() => {
                  const target = selectedItems[0];
                  setSelectedItemIds([]);
                  setPurchasingItem(target);
                }}
                style={({ pressed }) => [
                  styles.bulkActionChip,
                  { backgroundColor: theme.primaryBg, borderColor: theme.secondaryBorder },
                  pressed && styles.pressed,
                ]}>
                <Icon3D name="cart" size="xs" tone="terracotta" />
                <Text style={[styles.bulkActionText, { color: theme.deepSlate }]}>
                  {selectedItems[0].isPurchased ? 'Edit Price' : 'Purchase'}
                </Text>
              </Pressable>
            ) : null}

            {canPurchaseItems &&
            selectedItems.some((item) => !item.isPurchased || !item.inBill) ? (
              <Pressable
                onPress={() => {
                  bulkMarkAsInBill(activeChecklist.id, selectedItemIds);
                  setSelectedItemIds([]);
                }}
                style={({ pressed }) => [
                  styles.bulkActionChip,
                  { backgroundColor: theme.successBg, borderColor: theme.cashGreenBorder },
                  pressed && styles.pressed,
                ]}>
                <Icon3D name="receipt" size="xs" tone="sage" />
                <Text style={[styles.bulkActionText, { color: theme.success }]}>
                  In Bill
                </Text>
              </Pressable>
            ) : null}

            {canPurchaseItems && selectedItems.some((item) => item.isPurchased) ? (
              <Pressable
                onPress={() => {
                  bulkMarkAsUnpurchased(activeChecklist.id, selectedItemIds);
                  setSelectedItemIds([]);
                }}
                style={({ pressed }) => [
                  styles.bulkActionChip,
                  { backgroundColor: theme.warningBg, borderColor: theme.warningSoft },
                  pressed && styles.pressed,
                ]}>
                <Icon3D name="clock" size="xs" tone="amber" />
                <Text style={[styles.bulkActionText, { color: theme.warning }]}>
                  Unpurchase
                </Text>
              </Pressable>
            ) : null}

            {canAddOrEditItems ? (
              <Pressable
                onPress={() => {
                  bulkIncrementQuantity(activeChecklist.id, selectedItemIds, 1);
                  setSelectedItemIds([]);
                }}
                style={({ pressed }) => [
                  styles.bulkActionChip,
                  { backgroundColor: theme.lightBlue, borderColor: theme.secondaryBorder },
                  pressed && styles.pressed,
                ]}>
                <Icon3D name="plus" size="xs" tone="slate" />
                <Text style={[styles.bulkActionText, { color: theme.deepSlate }]}>+1 Qty</Text>
              </Pressable>
            ) : null}

            {canAddOrEditItems ? (
              <Pressable
                onPress={() => setConfirmBulkDelete(true)}
                style={({ pressed }) => [
                  styles.bulkActionChip,
                  { backgroundColor: theme.dangerBg, borderColor: theme.dangerSoft },
                  pressed && styles.pressed,
                ]}>
                <Icon3D name="trash" size="xs" tone="crimson" />
                <Text style={[styles.bulkActionText, { color: theme.dangerText }]}>
                  Delete ({selectedItemIds.length})
                </Text>
              </Pressable>
            ) : null}
          </ScrollView>
        </Animated.View>
      ) : null}

      <AddPaymentModal
        checklist={showAddPaymentModal ? activeChecklist : null}
        onClose={() => setShowAddPaymentModal(false)}
        onAddPayment={addPaymentToChecklist}
      />

      <ChecklistGroupModal
        checklist={showGroupModal ? activeChecklist : null}
        onClose={() => setShowGroupModal(false)}
      />

      <FinishChecklistModal
        checklist={showFinishModal ? activeChecklist : null}
        onClose={() => setShowFinishModal(false)}
        onConfirmFinish={(id, categoryInBillTotals) => {
          completeChecklist(id, categoryInBillTotals);
          router.navigate('/history');
        }}
      />

      <PurchasePriceModal
        item={purchasingItem}
        onClose={() => setPurchasingItem(null)}
        onConfirmPurchase={(itemId, price, inBill) =>
          markAsPurchased(activeChecklist.id, itemId, price, inBill)
        }
        onMarkUnpurchased={(itemId) => markAsUnpurchased(activeChecklist.id, itemId)}
      />

      <EditItemModal
        item={editingItem}
        onClose={() => setEditingItem(null)}
        onSave={(itemId, updates) => updateItem(activeChecklist.id, itemId, updates)}
      />

      <ConfirmDeleteModal
        visible={Boolean(deletingItem) || confirmBulkDelete}
        title={confirmBulkDelete ? 'Delete Selected Items' : 'Delete Item'}
        message={
          confirmBulkDelete
            ? `Are you sure you want to remove ${selectedItemIds.length} selected item${selectedItemIds.length === 1 ? '' : 's'} from this list?`
            : deletingItem
              ? `Are you sure you want to remove "${deletingItem.name}" from this list?`
              : ''
        }
        onClose={() => {
          setDeletingItem(null);
          setConfirmBulkDelete(false);
        }}
        onConfirm={() => {
          if (confirmBulkDelete) {
            bulkDeleteItems(activeChecklist.id, selectedItemIds);
            setSelectedItemIds([]);
            setConfirmBulkDelete(false);
          } else if (deletingItem) {
            deleteItem(activeChecklist.id, deletingItem.id);
          }
        }}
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
    gap: 12,
    zIndex: 1,
  },
  emptyScreenBody: {
    flex: 1,
    width: '100%',
    gap: Spacing.three,
    zIndex: 1,
  },
  emptyCenterContent: {
    flex: 1,
    width: '100%',
    borderRadius: Radii.card,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
  },
  topHeaderBar: {
    width: '100%',
    paddingBottom: Spacing.three,
    zIndex: 2,
  },
  topHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  topHeaderLeft: {
    flex: 1,
    alignItems: 'flex-start',
    gap: 4,
  },
  heroEyebrowPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: 6,
    borderWidth: 1,
  },
  heroEyebrowDot: {
    width: 5.5,
    height: 5.5,
    borderRadius: 3,
  },
  heroEyebrowText: {
    fontFamily: FontFamily.bold,
    fontSize: 10,
    letterSpacing: 0.7,
  },
  heroTitle: {
    fontFamily: FontFamily.extrabold,
    fontSize: 21,
    letterSpacing: -0.4,
  },
  heroTitleCompact: {
    fontSize: 18,
    lineHeight: 23,
  },
  heroSubtitle: {
    fontFamily: FontFamily.medium,
    fontSize: 12.5,
    lineHeight: 18,
  },
  heroSubtitleCompact: {
    fontSize: 11.5,
    lineHeight: 16,
  },
  noListTitle: {
    fontFamily: FontFamily.extrabold,
    fontSize: 20,
    textAlign: 'center',
  },
  noListActions: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
    marginTop: 4,
  },
  noListActionsCompact: {
    flexDirection: 'column',
  },
  noListBtn: {
    flex: 1,
    height: 44,
    borderRadius: Radii.button,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  noListBtnText: {
    fontFamily: FontFamily.bold,
    fontSize: 14,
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
  itemRowWrap: {
    width: '100%',
  },
  switcherRow: {
    gap: 8,
    paddingTop: 2,
  },
  switcherPill: {
    paddingHorizontal: 13,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    maxWidth: 190,
  },
  switcherText: {
    fontFamily: FontFamily.semibold,
    fontSize: 12.5,
  },
  frostedFrame: {
    borderRadius: 24,
    borderWidth: 1,
    padding: 5,
    gap: 6,
  },
  frostedTopStrip: {
    paddingHorizontal: 12,
    paddingTop: 7,
    paddingBottom: 4,
    gap: 7,
  },
  frostedTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  frostedLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  progressRingDot: {
    width: 11,
    height: 11,
    borderRadius: 6,
    borderWidth: 2,
  },
  frostedTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 12.5,
  },
  frostedTitleCompact: {
    fontSize: 11.5,
  },
  frostedPctText: {
    fontFamily: FontFamily.extrabold,
    fontSize: 12,
  },
  frostedPctTextCompact: {
    fontSize: 11,
  },
  frostedNextUpCompact: {
    fontSize: 11.5,
  },
  frostedProgressTrack: {
    height: 4,
    borderRadius: 2,
    overflow: 'hidden',
  },
  frostedProgressFill: {
    height: '100%',
    borderRadius: 2,
  },
  innerHeroCard: {
    borderRadius: Radii.card,
    borderWidth: 1,
    gap: 12,
    overflow: 'hidden',
    position: 'relative',
  },
  innerHeroWatermark: {
    position: 'absolute',
    right: 2,
    bottom: -2,
    width: 108,
    height: 108,
    opacity: 0.32,
  },
  innerHeroTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
    zIndex: 2,
  },
  topPillsRow: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  avatarStack: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarStackItem: {
    borderRadius: 14,
    borderWidth: 2,
  },
  sharedPermsPill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: Radii.badge,
  },
  sharedPermsText: {
    fontFamily: FontFamily.bold,
    fontSize: 11,
  },
  summaryGrid: {
    gap: 8,
    zIndex: 2,
  },
  frostedBottomStrip: {
    paddingHorizontal: 12,
    paddingTop: 2,
    paddingBottom: 7,
    gap: 8,
  },
  frostedNextUpRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  frostedNextUpText: {
    flex: 1,
    fontFamily: FontFamily.medium,
    fontSize: 12,
  },
  frostedNextUpStrong: {
    fontFamily: FontFamily.bold,
    fontSize: 12,
  },
  headerButtonsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    zIndex: 2,
  },
  headerButtonsRowCompact: {
    flexDirection: 'column',
    alignItems: 'stretch',
  },
  finishButton: {
    flex: 1,
    minWidth: 130,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingHorizontal: 12,
    height: 40,
    borderRadius: Radii.button,
    borderWidth: 1,
  },
  finishButtonText: {
    fontFamily: FontFamily.bold,
    fontSize: 13,
    lineHeight: 18,
    includeFontPadding: false,
    textAlignVertical: 'center',
  },
  addBudgetChip: {
    flex: 1,
    minWidth: 112,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingHorizontal: 12,
    height: 40,
    borderRadius: Radii.button,
    borderWidth: 1,
  },
  addBudgetChipText: {
    fontFamily: FontFamily.bold,
    fontSize: 13,
    includeFontPadding: false,
  },
  summaryRow: {
    flexDirection: 'row',
    gap: 8,
  },
  summaryRowCompact: {
    flexWrap: 'wrap',
  },
  summaryCell: {
    flex: 1,
    borderRadius: Radii.inner,
    paddingVertical: 11,
    paddingHorizontal: 13,
    gap: 4,
  },
  summaryCellCompact: {
    minWidth: '46%',
  },
  summaryLabel: {
    fontFamily: FontFamily.semibold,
    fontSize: 10.5,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  summaryValue: {
    fontFamily: FontFamily.extrabold,
    fontSize: 15.5,
  },
  paymentsContributorsBox: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 10,
    gap: 8,
    zIndex: 2,
  },
  paymentsContribHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  paymentsContribTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 10.5,
    letterSpacing: 0.5,
  },
  paymentsContribHint: {
    fontFamily: FontFamily.bold,
    fontSize: 11.5,
  },
  paymentsContribRow: {
    gap: 8,
    paddingVertical: 2,
  },
  paymentEntryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingRight: 10,
    paddingLeft: 4,
    paddingVertical: 4,
    borderRadius: Radii.chip,
    borderWidth: 1,
  },
  paymentEntryAmt: {
    fontFamily: FontFamily.extrabold,
    fontSize: 12.5,
  },
  weightFooterText: {
    fontFamily: FontFamily.bold,
    fontSize: 12,
  },
  purchaseOnlyCard: {
    borderRadius: Radii.card,
    borderWidth: 1,
    padding: 16,
    gap: 6,
  },
  purchaseOnlyTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 14,
  },
  purchaseOnlySub: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    lineHeight: 19,
  },
  itemSeparator: {
    height: 14,
  },
  emptyWrap: {
    flexGrow: 1,
    width: '100%',
  },
  emptyState: {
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
  selectionTopBar: {
    position: 'absolute',
    zIndex: 25,
    borderRadius: Radii.card,
    borderWidth: 1.5,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  selectionTopLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    minWidth: 0,
  },
  selectionCloseBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectionCountCol: {
    flex: 1,
    minWidth: 0,
  },
  selectionCountText: {
    fontFamily: FontFamily.extrabold,
    fontSize: 15,
  },
  selectionSubText: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
  },
  selectAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    height: 36,
    borderRadius: Radii.button,
    borderWidth: 1,
  },
  selectAllBtnText: {
    fontFamily: FontFamily.bold,
    fontSize: 12.5,
  },
  selectionBottomBar: {
    position: 'absolute',
    zIndex: 25,
    borderRadius: Radii.card,
    borderWidth: 1,
    padding: 8,
  },
  selectionActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  bulkActionChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 38,
    paddingHorizontal: 12,
    borderRadius: Radii.button,
    borderWidth: 1,
  },
  bulkActionText: {
    fontFamily: FontFamily.bold,
    fontSize: 12.5,
  },
  pressed: {
    opacity: 0.78,
  },
});
