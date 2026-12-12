import { router } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AmbientBackground } from '@/components/AmbientBackground';
import { AddPaymentModal } from '@/components/checklist/AddPaymentModal';
import { ChecklistForm } from '@/components/checklist/ChecklistForm';
import { ChecklistItemCard } from '@/components/checklist/ChecklistItemCard';
import { ConfirmDeleteModal } from '@/components/checklist/ConfirmDeleteModal';
import { EditItemModal } from '@/components/checklist/EditItemModal';
import { FinishChecklistModal } from '@/components/checklist/FinishChecklistModal';
import { PurchasePriceModal } from '@/components/checklist/PurchasePriceModal';
import { SearchAndSortBar } from '@/components/checklist/SearchAndSortBar';
import { MenuButton } from '@/components/menu/MenuButton';
import { WorkspaceBanner } from '@/components/menu/WorkspaceBanner';
import { ActorBadge } from '@/components/ui/ActorBadge';
import { BlueGradientButton } from '@/components/ui/BlueGradientButton';
import { GlassCard } from '@/components/ui/GlassCard';
import { Icon3D } from '@/components/ui/Icon3D';
import { PaymentModeBadge } from '@/components/ui/PaymentModeBadge';
import { BottomTabInset, FontFamily, IosShadow, Radii, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useChecklistContext } from '@/context/ChecklistContext';
import { useKeyboardInset } from '@/hooks/use-keyboard-inset';
import { useResponsive } from '@/hooks/use-responsive';
import { useTheme, useThemeMode } from '@/hooks/use-theme';
import { CategoryFilter, ChecklistItem, SortOption, StatusFilter } from '@/types/checklist';
import {
  filterAndSortItems,
  formatPrice,
  formatWeightKg,
  getChecklistStats,
  getInBillCategorySummary,
} from '@/utils/checklist-helpers';

const ItemSeparator = () => <View style={styles.itemSeparator} />;
const itemKeyExtractor = (item: ChecklistItem) => item.id;

export default function ChecklistScreen() {
  const theme = useTheme();
  const { isDark } = useThemeMode();
  const safeAreaInsets = useSafeAreaInsets();
  const keyboardHeight = useKeyboardInset();
  const { isCompact, isTablet, horizontalPadding, cardPadding } = useResponsive();
  const edgePadding = isTablet ? horizontalPadding : 0;
  const { activePermissions } = useAuth();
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
  } = useChecklistContext();

  const canCreateOrFinish =
    activePermissions.canDoAll || activePermissions.canCreateChecklist;
  const canAddOrEditItems = activePermissions.canDoAll || activePermissions.canAddItems;
  const canPurchaseItems = activePermissions.canDoAll || activePermissions.canPurchase;

  const [searchQuery, setSearchQuery] = useState('');
  const [sortOption, setSortOption] = useState<SortOption>('newest');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');

  const [editingItem, setEditingItem] = useState<ChecklistItem | null>(null);
  const [purchasingItem, setPurchasingItem] = useState<ChecklistItem | null>(null);
  const [deletingItem, setDeletingItem] = useState<ChecklistItem | null>(null);
  const [showAddPaymentModal, setShowAddPaymentModal] = useState(false);
  const [showFinishModal, setShowFinishModal] = useState(false);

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
      <View style={[styles.itemRowWrap, { paddingHorizontal: edgePadding }]}>
        <ChecklistItemCard
          item={item}
          canPurchase={canPurchaseItems}
          canManageItems={canAddOrEditItems}
          onEdit={setEditingItem}
          onAddQuantity={handleIncrementQty}
          onDelete={setDeletingItem}
          onPurchasePress={setPurchasingItem}
        />
      </View>
    ),
    [canPurchaseItems, canAddOrEditItems, handleIncrementQty, edgePadding]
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
    Platform.OS === 'android' && keyboardHeight > 0
      ? Spacing.three
      : safeAreaInsets.bottom + BottomTabInset + Spacing.four;

  const renderTopHeader = (titleText: string, subtitleText: string) => (
    <View
      style={[
        styles.topHeaderBar,
        {
          backgroundColor: theme.heroSurface,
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
            <View style={[styles.heroEyebrowDot, { backgroundColor: theme.heroOnSurface }]} />
            <Text style={[styles.heroEyebrowText, { color: theme.heroOnSurface }]}>
              ACTIVE CHECKLIST
            </Text>
          </View>
          <Text
            style={[
              styles.heroTitle,
              isCompact && styles.heroTitleCompact,
              { color: theme.heroOnSurface },
            ]}
            numberOfLines={1}>
            {titleText}
          </Text>
          <Text
            style={[styles.heroSubtitle, { color: theme.heroOnSurfaceMuted }]}
            numberOfLines={1}>
            {subtitleText}
          </Text>
        </View>
        <MenuButton variant="hero" />
      </View>
    </View>
  );

  if (!isLoaded) {
    return (
      <View style={[styles.screen, { backgroundColor: theme.background }]}>
        <AmbientBackground />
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
        <AmbientBackground />
        {renderTopHeader('Checklist', 'Select or start a shopping checklist')}
        <View
          style={[
            styles.emptyScreenBody,
            {
              backgroundColor: theme.card,
              paddingHorizontal: 0,
              paddingTop: Spacing.three,
              paddingBottom: bottomPadding,
            },
          ]}>
          <WorkspaceBanner />
          <View style={[styles.emptyCenterContent, { paddingHorizontal: horizontalPadding }]}>
            <Icon3D name="checklist" size="xl" tone="terracotta" />
            <Text style={[styles.noListTitle, { color: theme.text }]}>No Active Checklist</Text>
            <Text style={[styles.emptySubtitle, { color: theme.textSecondary }]}>
              {canCreateOrFinish
                ? 'Create a checklist with your starting budget on the Home tab, or start a quick grocery list here.'
                : 'No active checklists are available in this workspace.'}
            </Text>

            <View style={[styles.noListActions, isCompact && styles.noListActionsCompact]}>
              <Pressable
                onPress={() => router.navigate('/')}
                style={({ pressed }) => [
                  styles.noListBtn,
                  { backgroundColor: theme.backgroundElement, borderColor: theme.border, borderWidth: 1 },
                  pressed && styles.pressed,
                ]}>
                <Text style={[styles.noListBtnText, { color: theme.text }]}>Go to Home</Text>
              </Pressable>

              {canCreateOrFinish ? (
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
              ) : null}
            </View>
          </View>
        </View>
      </View>
    );
  }

  const isOverBudget = stats.remainingAmount < 0;
  const payments = Array.isArray(activeChecklist.payments) ? activeChecklist.payments : [];

  const listHeader = (
    <View style={styles.headerContent}>
      {renderTopHeader(
        activeChecklist.title,
        `${stats.purchasedCount} of ${stats.totalItems} items purchased • Remaining ${formatPrice(stats.remainingAmount)}`
      )}

      <View style={[styles.bodyHeaderWrap, { paddingHorizontal: edgePadding }]}>
        <WorkspaceBanner />

        {activeLists.length > 1 ? (
          <ScrollView
            horizontal
            nestedScrollEnabled
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={[
              styles.switcherRow,
              { paddingHorizontal: isTablet ? 0 : horizontalPadding },
            ]}>
            {activeLists.map((list) => {
              const isSelected = list.id === activeChecklist.id;
              return (
                <Pressable
                  key={list.id}
                  onPress={() => selectChecklist(list.id)}
                  style={({ pressed }) => [
                    styles.switcherPill,
                    {
                      backgroundColor: isSelected ? theme.primary : theme.card,
                      borderColor: isSelected ? theme.primary : theme.border,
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

        <View
          style={[
            styles.checklistHeaderCard,
            isTablet && IosShadow,
            !isTablet && styles.flushCard,
            {
              backgroundColor: theme.card,
              borderColor: theme.border,
              borderLeftColor: isDark ? 'rgba(255, 255, 255, 0.26)' : theme.secondary,
              paddingVertical: cardPadding,
              paddingHorizontal: isTablet ? cardPadding : horizontalPadding,
            },
          ]}>
          <View style={styles.titleTextGroup}>
            <View style={styles.topPillsRow}>
              <PaymentModeBadge method={activeChecklist.paymentMethod} />
              <ActorBadge actor={activeChecklist.createdBy} prefix="Created by" />
            </View>
            <Text style={[styles.headerDescText, { color: theme.textSecondary }]}>
              {stats.purchasedCount} of {stats.totalItems} items purchased • Remaining{' '}
              {formatPrice(stats.remainingAmount)}
            </Text>
          </View>

          {canCreateOrFinish ? (
            <View style={[styles.headerButtonsRow, isCompact && styles.headerButtonsRowCompact]}>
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

              <Pressable
                onPress={() => setShowAddPaymentModal(true)}
                style={({ pressed }) => [
                  styles.addBudgetChip,
                  { backgroundColor: theme.secondaryBg, borderColor: theme.secondaryBorder },
                  pressed && styles.pressed,
                ]}>
                <Icon3D name="wallet" size="xs" tone="slate" />
                <Text style={[styles.addBudgetChipText, { color: theme.secondary }]}>
                  Payments ({payments.length}) +
                </Text>
              </Pressable>
            </View>
          ) : null}
        </View>

        {/* Budget & Items Overview Card */}
        <GlassCard
          fullBleed={!isTablet}
          style={[
            styles.summaryCard,
            {
              paddingVertical: cardPadding - 2,
              paddingHorizontal: isTablet ? cardPadding - 2 : horizontalPadding,
            },
          ]}>
          <View style={[styles.summaryRow, isCompact && styles.summaryRowCompact]}>
            <View
              style={[
                styles.summaryCell,
                isCompact && styles.summaryCellCompact,
                {
                  backgroundColor: isDark ? theme.inputBg : theme.secondaryBg,
                  borderColor: isDark ? theme.border : theme.secondaryBorder,
                  borderWidth: 1,
                },
              ]}>
              <Text style={[styles.summaryLabel, { color: theme.secondary }]}>No. of Items</Text>
              <Text style={[styles.summaryValue, { color: theme.secondary }]}>
                {stats.purchasedCount}/{stats.totalItems}
              </Text>
            </View>

            <View
              style={[
                styles.summaryCell,
                isCompact && styles.summaryCellCompact,
                {
                  backgroundColor: theme.inputBg,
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
                  backgroundColor: isDark ? theme.inputBg : theme.primaryBg,
                  borderColor: theme.border,
                  borderWidth: 1,
                },
              ]}>
              <Text style={[styles.summaryLabel, { color: theme.primary }]}>
                Purchased Amount
              </Text>
              <Text style={[styles.summaryValue, { color: theme.primary }]}>
                {formatPrice(stats.totalSpent)}
              </Text>
            </View>

            <View
              style={[
                styles.summaryCell,
                isCompact && styles.summaryCellCompact,
                {
                  backgroundColor: isOverBudget ? theme.dangerBg : theme.successBg,
                  borderColor: isOverBudget
                    ? isDark
                      ? 'rgba(248, 113, 113, 0.28)'
                      : 'rgba(220, 38, 38, 0.20)'
                    : isDark
                      ? 'rgba(74, 222, 128, 0.26)'
                      : theme.cashGreenBorder,
                  borderWidth: 1,
                },
              ]}>
              <Text
                style={[
                  styles.summaryLabel,
                  { color: isOverBudget ? theme.danger : theme.success },
                ]}>
                Remaining Amount
              </Text>
              <Text
                style={[
                  styles.summaryValue,
                  { color: isOverBudget ? theme.danger : theme.success },
                ]}>
                {formatPrice(stats.remainingAmount)}
              </Text>
            </View>
          </View>

          {payments.length > 0 ? (
            <View
              style={[
                styles.paymentsContributorsBox,
                { borderTopColor: theme.border },
              ]}>
              <Pressable
                onPress={() => setShowAddPaymentModal(true)}
                hitSlop={6}
                style={({ pressed }) => [styles.paymentsContribHeader, pressed && styles.pressed]}>
                <Text style={[styles.paymentsContribTitle, { color: theme.textSecondary }]}>
                  PAYMENTS ADDED BY ({payments.length})
                </Text>
                <Text style={[styles.paymentsContribHint, { color: theme.primary }]}>
                  View all ›
                </Text>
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
                      { backgroundColor: theme.inputBg, borderColor: theme.border },
                    ]}>
                    <ActorBadge
                      actor={entry.addedBy ?? activeChecklist.createdBy}
                      size="xs"
                    />
                    <Text style={[styles.paymentEntryAmt, { color: theme.primary }]}>
                      +{formatPrice(entry.amount)}
                    </Text>
                  </View>
                ))}
              </ScrollView>
            </View>
          ) : null}

          {stats.totalKg > 0 ? (
            <View style={[styles.weightFooter, { borderTopColor: theme.border }]}>
              <Text style={[styles.weightFooterText, { color: theme.weight }]}>
                Total Weight Logged: {formatWeightKg(stats.totalKg)}
              </Text>
            </View>
          ) : null}
        </GlassCard>

        {canAddOrEditItems ? (
          <ChecklistForm onAdd={handleAddItem} />
        ) : (
          <View
            style={[
              styles.purchaseOnlyCard,
              !isTablet && styles.flushCard,
              {
                backgroundColor: theme.card,
                borderColor: theme.border,
                paddingVertical: cardPadding,
                paddingHorizontal: isTablet ? cardPadding : horizontalPadding,
              },
            ]}>
            <Text style={[styles.purchaseOnlyTitle, { color: theme.text }]}>
              Purchase-Only Permission
            </Text>
            <Text style={[styles.purchaseOnlySub, { color: theme.textSecondary }]}>
              Tap any item card below to record purchase prices. Adding or editing items is disabled
              for your connection.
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
    <View style={[styles.emptyWrap, { paddingHorizontal: edgePadding }]}>
      <View
        style={[
          styles.emptyState,
          !isTablet && styles.flushEmptyCard,
          {
            backgroundColor: theme.card,
            borderColor: theme.border,
            paddingHorizontal: horizontalPadding,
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
              : 'The checklist owner has not added products yet.'
            : 'Try clearing your search or switching the category/status filter.'}
        </Text>
      </View>
    </View>
  );

  return (
    <KeyboardAvoidingView
      style={[
        styles.screen,
        { backgroundColor: theme.background },
        Platform.OS === 'android' && keyboardHeight > 0 ? { paddingBottom: keyboardHeight } : null,
      ]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <AmbientBackground />
      <FlatList
        style={styles.foregroundList}
        data={visibleItems}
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

      <AddPaymentModal
        checklist={showAddPaymentModal ? activeChecklist : null}
        onClose={() => setShowAddPaymentModal(false)}
        onAddPayment={addPaymentToChecklist}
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
        visible={Boolean(deletingItem)}
        title="Delete Item"
        message={
          deletingItem ? `Are you sure you want to remove "${deletingItem.name}" from this list?` : ''
        }
        onClose={() => setDeletingItem(null)}
        onConfirm={() => {
          if (deletingItem) {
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
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
  },
  topHeaderBar: {
    width: '100%',
    paddingBottom: Spacing.three,
    borderBottomWidth: 0,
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
    fontSize: 22,
    letterSpacing: -0.4,
  },
  heroTitleCompact: {
    fontSize: 19,
  },
  heroSubtitle: {
    fontFamily: FontFamily.medium,
    fontSize: 12.5,
    lineHeight: 18,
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
    gap: Spacing.three + 2,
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
    paddingBottom: 2,
  },
  switcherPill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: Radii.chip,
    borderWidth: 1,
    maxWidth: 200,
  },
  switcherText: {
    fontFamily: FontFamily.semibold,
    fontSize: 13,
  },
  checklistHeaderCard: {
    borderRadius: Radii.card,
    borderWidth: 1,
    borderLeftWidth: 3.5,
    padding: 16,
    gap: 14,
  },
  titleTextGroup: {
    gap: 8,
    alignItems: 'flex-start',
  },
  headerDescText: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
    lineHeight: 19,
  },
  topPillsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  headerButtonsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  headerButtonsRowCompact: {
    flexDirection: 'column',
    alignItems: 'stretch',
  },
  finishButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingHorizontal: 14,
    height: 42,
    borderRadius: Radii.button,
    borderWidth: 1,
  },
  finishButtonText: {
    fontFamily: FontFamily.bold,
    fontSize: 13.5,
    lineHeight: 18,
    includeFontPadding: false,
    textAlignVertical: 'center',
  },
  addBudgetChip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingHorizontal: 14,
    height: 42,
    borderRadius: Radii.button,
    borderWidth: 1,
  },
  addBudgetChipText: {
    fontFamily: FontFamily.bold,
    fontSize: 13,
    includeFontPadding: false,
  },
  summaryCard: {
    borderRadius: Radii.card,
    borderWidth: 1,
    padding: 14,
    gap: 10,
  },
  summaryRow: {
    flexDirection: 'row',
    gap: 10,
  },
  summaryRowCompact: {
    flexWrap: 'wrap',
  },
  summaryCell: {
    flex: 1,
    borderRadius: Radii.inner,
    paddingVertical: 12,
    paddingHorizontal: 14,
    gap: 4,
  },
  summaryCellCompact: {
    minWidth: '46%',
  },
  summaryLabel: {
    fontFamily: FontFamily.semibold,
    fontSize: 11,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  summaryValue: {
    fontFamily: FontFamily.extrabold,
    fontSize: 16,
  },
  paymentsContributorsBox: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 10,
    gap: 8,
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
  weightFooter: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 10,
    alignItems: 'center',
  },
  weightFooterText: {
    fontFamily: FontFamily.bold,
    fontSize: 12.5,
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
