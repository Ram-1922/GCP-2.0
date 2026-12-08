import { Image } from 'expo-image';
import { router } from 'expo-router';
import { memo, useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  ImageBackground,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AmbientBackground } from '@/components/AmbientBackground';
import { AddPaymentModal } from '@/components/checklist/AddPaymentModal';
import { ChecklistActionMenuModal } from '@/components/checklist/ChecklistActionMenuModal';
import { ConfirmDeleteModal } from '@/components/checklist/ConfirmDeleteModal';
import { EditChecklistModal } from '@/components/checklist/EditChecklistModal';
import { MenuButton } from '@/components/menu/MenuButton';
import { WorkspaceBanner } from '@/components/menu/WorkspaceBanner';
import { ActorBadge } from '@/components/ui/ActorBadge';
import { AnimatedCardPressable } from '@/components/ui/AnimatedCardPressable';
import { BlueGradientButton } from '@/components/ui/BlueGradientButton';
import { Icon3D } from '@/components/ui/Icon3D';
import { PaymentModeBadge, PaymentModeSelector } from '@/components/ui/PaymentModeBadge';
import { BottomTabInset, FontFamily, IosShadow, MaxContentWidth, Radii, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useChecklistContext } from '@/context/ChecklistContext';
import { useKeyboardInset } from '@/hooks/use-keyboard-inset';
import { useResponsive } from '@/hooks/use-responsive';
import { useTheme } from '@/hooks/use-theme';
import { Checklist, PaymentMethod } from '@/types/checklist';
import {
  formatPrice,
  formatShortDate,
  formatWeightKg,
  getChecklistStats,
} from '@/utils/checklist-helpers';

const APP_LOGO = require('@/assets/images/app-logo.png');
const HOME_HEADER_BG = require('@/assets/images/home-header-bg.png');
const MORE_VERT_ICON = require('@/assets/images/icons/moreVert.png');

const ListSeparator = () => <View style={styles.separator} />;
const keyExtractor = (item: Checklist) => item.id;

interface HomeChecklistCardProps {
  item: Checklist;
  isCurrent: boolean;
  canManageChecklists: boolean;
  horizontalPadding: number;
  cardPadding: number;
  isCompact: boolean;
  onOpen: (id: string) => void;
  onMenu: (checklist: Checklist) => void;
}

const HomeChecklistCard = memo(function HomeChecklistCard({
  item,
  isCurrent,
  canManageChecklists,
  horizontalPadding,
  cardPadding,
  isCompact,
  onOpen,
  onMenu,
}: HomeChecklistCardProps) {
  const theme = useTheme();
  const stats = getChecklistStats(item);
  const progress = stats.totalItems > 0 ? stats.purchasedCount / stats.totalItems : 0;
  const isOverBudget = stats.remainingAmount < 0;

  return (
    <View style={[styles.contentWidthWrap, { paddingHorizontal: horizontalPadding }]}>
      <AnimatedCardPressable
        onPress={() => onOpen(item.id)}
        activeBorderColor={theme.primary}
        style={[
          styles.checklistCard,
          IosShadow,
          {
            backgroundColor: theme.card,
            borderColor: isCurrent ? theme.primary : theme.border,
            padding: cardPadding,
          },
        ]}>
        <View style={styles.checklistTopRow}>
          <View style={styles.checklistTitleCol}>
            <View style={styles.checklistBadgesRow}>
              <PaymentModeBadge method={item.paymentMethod} compact />
              {isCurrent ? (
                <View style={[styles.tagPill, { backgroundColor: theme.accentBg }]}>
                  <Text style={[styles.tagText, { color: theme.accent }]}>Active</Text>
                </View>
              ) : null}
            </View>

            <Text style={[styles.checklistTitle, { color: theme.text }]} numberOfLines={2}>
              {item.title}
            </Text>

            <View style={styles.creatorMetaRow}>
              <ActorBadge actor={item.createdBy} prefix="Created by" />
              <Text style={[styles.checklistDate, { color: theme.textSecondary }]}>
                {formatShortDate(item.createdAt)}
              </Text>
            </View>
          </View>

          {canManageChecklists ? (
            <Pressable
              onPress={(e) => {
                e.stopPropagation();
                onMenu(item);
              }}
              hitSlop={8}
              style={({ pressed }) => [
                styles.moreMenuBtn,
                { backgroundColor: theme.backgroundElement, borderColor: theme.border },
                pressed && styles.pressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel={`More options for ${item.title}`}>
              <Image
                source={MORE_VERT_ICON}
                contentFit="contain"
                tintColor={theme.text}
                style={{ width: 17, height: 17 }}
              />
            </Pressable>
          ) : null}
        </View>

        <View
          style={[
            styles.budgetSummaryRow,
            isCompact && styles.budgetSummaryRowCompact,
            {
              backgroundColor: theme.inputBg,
              borderColor: theme.border,
            },
          ]}>
          <View style={[styles.budgetStatCell, isCompact && styles.budgetStatCellCompact]}>
            <Text style={[styles.budgetStatLabel, { color: theme.textSecondary }]}>Budget</Text>
            <Text style={[styles.budgetStatValue, { color: theme.text }]} numberOfLines={1}>
              {formatPrice(stats.overallBudget)}
            </Text>
          </View>
          {!isCompact ? <View style={[styles.budgetDivider, { backgroundColor: theme.border }]} /> : null}
          <View style={[styles.budgetStatCell, isCompact && styles.budgetStatCellCompact]}>
            <Text style={[styles.budgetStatLabel, { color: theme.textSecondary }]}>Purchased</Text>
            <Text style={[styles.budgetStatValue, { color: theme.primary }]} numberOfLines={1}>
              {formatPrice(stats.totalSpent)}
            </Text>
          </View>
          {!isCompact ? <View style={[styles.budgetDivider, { backgroundColor: theme.border }]} /> : null}
          <View style={[styles.budgetStatCell, isCompact && styles.budgetStatCellCompact]}>
            <Text style={[styles.budgetStatLabel, { color: theme.textSecondary }]}>Remaining</Text>
            <Text
              style={[
                styles.budgetStatValue,
                { color: isOverBudget ? theme.danger : theme.success },
              ]}
              numberOfLines={1}>
              {formatPrice(stats.remainingAmount)}
            </Text>
          </View>
        </View>

        <View style={styles.progressBlock}>
          <View style={[styles.progressTrack, { backgroundColor: theme.backgroundElement }]}>
            <View
              style={[
                styles.progressFill,
                {
                  backgroundColor: theme.primary,
                  width: `${Math.round(progress * 100)}%`,
                },
              ]}
            />
          </View>
          <View style={styles.progressMetaRow}>
            <Text style={[styles.progressText, { color: theme.textSecondary }]}>
              {stats.purchasedCount} of {stats.totalItems} items purchased
            </Text>
            <View style={styles.progressRightRow}>
              {stats.totalKg > 0 ? (
                <Text style={[styles.progressText, { color: theme.weight }]}>
                  {formatWeightKg(stats.totalKg)}
                </Text>
              ) : null}
              <Text style={[styles.tapHintText, { color: theme.primary }]}>Open ›</Text>
            </View>
          </View>
        </View>
      </AnimatedCardPressable>
    </View>
  );
});

export default function HomeScreen() {
  const theme = useTheme();
  const safeAreaInsets = useSafeAreaInsets();
  const keyboardHeight = useKeyboardInset();
  const { isCompact, horizontalPadding, cardPadding, maxContentWidth } = useResponsive();
  const { user, activePermissions, activeWorkspaceOwner, isViewingConnector } = useAuth();
  const {
    checklists,
    activeChecklistId,
    isLoaded,
    createChecklist,
    updateChecklistDetails,
    addPaymentToChecklist,
    selectChecklist,
    deleteChecklist,
  } = useChecklistContext();

  const canManageChecklists = activePermissions.canDoAll || activePermissions.canCreateChecklist;

  const [isCreateExpanded, setIsCreateExpanded] = useState(false);
  const [title, setTitle] = useState('');
  const [initialPaymentText, setInitialPaymentText] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [error, setError] = useState<string | null>(null);

  const [menuChecklist, setMenuChecklist] = useState<Checklist | null>(null);
  const [editingChecklist, setEditingChecklist] = useState<Checklist | null>(null);
  const [addingPaymentChecklist, setAddingPaymentChecklist] = useState<Checklist | null>(null);
  const [deletingChecklist, setDeletingChecklist] = useState<Checklist | null>(null);

  const activeLists = useMemo(
    () => checklists.filter((list) => !list.isCompleted),
    [checklists]
  );

  const overview = useMemo(() => {
    let completedCount = 0;
    let totalSpent = 0;

    for (const list of checklists) {
      if (list.isCompleted) completedCount += 1;
      totalSpent += getChecklistStats(list).totalSpent;
    }

    return {
      activeCount: activeLists.length,
      completedCount,
      totalSpent: Math.round(totalSpent * 100) / 100,
    };
  }, [checklists, activeLists.length]);

  const handleCreateChecklist = () => {
    const trimmed = title.trim();
    if (!trimmed) {
      setError('Please enter a checklist name (e.g., Weekly Groceries).');
      return;
    }

    const rawPayment = initialPaymentText.trim();
    if (!rawPayment) {
      setError('Initial payment is required. Please enter your starting budget.');
      return;
    }

    const parsedPayment = Number(rawPayment.replace(',', '.'));
    if (!Number.isFinite(parsedPayment) || parsedPayment <= 0) {
      setError('Initial payment must be a valid amount greater than 0.');
      return;
    }

    const createdId = createChecklist({
      title: trimmed,
      initialPayment: parsedPayment,
      paymentMethod,
    });
    if (!createdId) return;

    setTitle('');
    setInitialPaymentText('');
    setError(null);
    setIsCreateExpanded(false);
    router.navigate('/checklist');
  };

  const handleOpenChecklist = useCallback(
    (id: string) => {
      selectChecklist(id);
      router.navigate('/checklist');
    },
    [selectChecklist]
  );

  const renderChecklistItem = useCallback(
    ({ item }: { item: Checklist }) => (
      <HomeChecklistCard
        item={item}
        isCurrent={item.id === activeChecklistId}
        canManageChecklists={canManageChecklists}
        horizontalPadding={horizontalPadding}
        cardPadding={cardPadding}
        isCompact={isCompact}
        onOpen={handleOpenChecklist}
        onMenu={setMenuChecklist}
      />
    ),
    [
      activeChecklistId,
      canManageChecklists,
      horizontalPadding,
      cardPadding,
      isCompact,
      handleOpenChecklist,
    ]
  );

  const topPadding =
    Platform.OS === 'web' ? Spacing.six + Spacing.three : safeAreaInsets.top + Spacing.two;
  const bottomPadding =
    Platform.OS === 'android' && keyboardHeight > 0
      ? Spacing.three
      : safeAreaInsets.bottom + BottomTabInset + Spacing.four;

  const displayShopName = isViewingConnector
    ? activeWorkspaceOwner?.shopName || `${activeWorkspaceOwner?.name}'s Store`
    : user?.shopName || 'GCP-2.0';

  const listHeader = (
    <View style={styles.headerContent}>
      <ImageBackground
        source={HOME_HEADER_BG}
        resizeMode="cover"
        style={[
          styles.heroBanner,
          IosShadow,
          {
            paddingTop: topPadding,
          },
        ]}
        imageStyle={styles.heroBannerImage}>
        <View
          style={[
            styles.heroScrim,
            {
              backgroundColor: 'rgba(7, 24, 68, 0.22)',
            },
          ]}
        />
        <View
          style={[
            styles.heroInner,
            { paddingHorizontal: horizontalPadding, maxWidth: maxContentWidth },
          ]}>
          <View style={styles.heroTopRow}>
            <View style={styles.logoFrame}>
              <Image source={APP_LOGO} style={styles.logoImage} contentFit="contain" />
            </View>
            <View style={styles.heroTextCol}>
              <View style={styles.heroEyebrowPill}>
                <View style={styles.heroEyebrowDot} />
                <Text style={styles.heroEyebrow} numberOfLines={1}>
                  {user ? `ID: ${user.userCode}` : 'GROCERY & GENERAL STORE'}
                </Text>
              </View>
              <Text style={[styles.heroTitle, isCompact && styles.heroTitleCompact]} numberOfLines={1}>
                {displayShopName}
              </Text>
            </View>
            <MenuButton variant="hero" />
          </View>

          <View style={styles.heroDescBox}>
            <Text style={styles.heroSubtitle}>
              Organize shopping checklists, track Cash & GPay budgets, and log every purchase price.
            </Text>
          </View>

          <View style={[styles.heroStatsRow, isCompact && styles.heroStatsRowCompact]}>
            <View style={[styles.heroStatPill, isCompact && styles.heroStatPillCompact]}>
              <Text style={styles.heroStatValue}>{overview.activeCount}</Text>
              <Text style={styles.heroStatLabel}>Active Lists</Text>
            </View>
            <View
              style={[
                styles.heroStatPill,
                styles.heroStatPillSecondary,
                isCompact && styles.heroStatPillCompact,
              ]}>
              <Text style={[styles.heroStatValue, { color: '#67E8F9' }]}>
                {overview.completedCount}
              </Text>
              <Text style={[styles.heroStatLabel, { color: '#CFFAFE' }]}>Completed</Text>
            </View>
            <View style={[styles.heroStatPill, isCompact && styles.heroStatPillFullCompact]}>
              <Text style={styles.heroStatValue} numberOfLines={1}>
                {formatPrice(overview.totalSpent)}
              </Text>
              <Text style={styles.heroStatLabel}>Total Spent</Text>
            </View>
          </View>
        </View>
      </ImageBackground>

      <View
        style={[
          styles.contentWidthWrap,
          styles.belowHeroSection,
          { paddingHorizontal: horizontalPadding, maxWidth: maxContentWidth },
        ]}>
        <WorkspaceBanner />

        {canManageChecklists ? (
          !isCreateExpanded ? (
            <BlueGradientButton
              onPress={() => setIsCreateExpanded(true)}
              height={54}
              borderRadius={Radii.card}
              style={[IosShadow, styles.createCollapsedButton]}
              accessibilityRole="button"
              accessibilityLabel="Open create checklist form">
              <Icon3D name="addChecklist" size="sm" tone="espresso" />
              <Text style={[styles.createCollapsedText, { color: theme.primaryText }]}>
                Create Checklist
              </Text>
              <Icon3D name="plus" size="xs" tone="espresso" />
            </BlueGradientButton>
          ) : (
            <Animated.View
              entering={FadeInDown.duration(220)}
              style={[
                styles.createCard,
                IosShadow,
                {
                  backgroundColor: theme.card,
                  borderColor: theme.border,
                  padding: cardPadding,
                },
              ]}>
              <View style={styles.cardHeaderRow}>
                <View style={styles.cardTitleRow}>
                  <Icon3D name="addChecklist" size="sm" tone="terracotta" />
                  <Text style={[styles.sectionTitle, { color: theme.text }]}>
                    Create a New Checklist
                  </Text>
                </View>
                <Pressable
                  onPress={() => {
                    setIsCreateExpanded(false);
                    setError(null);
                  }}
                  hitSlop={8}
                  style={({ pressed }) => [pressed && styles.pressed]}
                  accessibilityRole="button"
                  accessibilityLabel="Collapse create checklist form">
                  <Icon3D name="close" size="xs" tone="stone" />
                </Pressable>
              </View>

              <View style={styles.fieldGroup}>
                <Text style={[styles.label, { color: theme.textSecondary }]}>Checklist Name</Text>
                <TextInput
                  value={title}
                  onChangeText={(value) => {
                    setTitle(value);
                    if (error) setError(null);
                  }}
                  placeholder="e.g., Weekly Groceries, Kirana Essentials"
                  placeholderTextColor={theme.textSecondary}
                  returnKeyType="next"
                  style={[
                    styles.input,
                    {
                      backgroundColor: theme.inputBg,
                      color: theme.text,
                      borderColor: error && !title.trim() ? theme.danger : theme.border,
                    },
                  ]}
                  accessibilityLabel="Checklist name"
                />
              </View>

              <View style={[styles.paymentSplitRow, isCompact && styles.paymentSplitRowCompact]}>
                <View style={[styles.initialPaymentCol, isCompact && styles.fullWidthCol]}>
                  <Text style={[styles.label, { color: theme.textSecondary }]}>
                    Initial Payment *
                  </Text>
                  <TextInput
                    value={initialPaymentText}
                    onChangeText={(value) => {
                      setInitialPaymentText(value);
                      if (error) setError(null);
                    }}
                    placeholder="e.g., 1000"
                    placeholderTextColor={theme.textSecondary}
                    keyboardType="decimal-pad"
                    returnKeyType="done"
                    onSubmitEditing={handleCreateChecklist}
                    style={[
                      styles.input,
                      {
                        backgroundColor: theme.inputBg,
                        color: theme.text,
                        borderColor:
                          error && !initialPaymentText.trim() ? theme.danger : theme.border,
                      },
                    ]}
                    accessibilityLabel="Initial payment, required"
                  />
                </View>

                <View style={[styles.paymentModeCol, isCompact && styles.fullWidthCol]}>
                  <Text style={[styles.label, { color: theme.textSecondary }]}>Payment Mode</Text>
                  <PaymentModeSelector value={paymentMethod} onChange={setPaymentMethod} />
                </View>
              </View>

              {error ? (
                <Text style={[styles.errorText, { color: theme.danger }]}>{error}</Text>
              ) : null}

              <BlueGradientButton
                onPress={handleCreateChecklist}
                height={48}
                borderRadius={Radii.button}
                accessibilityRole="button"
                accessibilityLabel="Create checklist">
                <Icon3D name="plus" size="xs" tone="espresso" />
                <Text style={[styles.createButtonText, { color: theme.primaryText }]}>
                  Create Checklist & Add Items
                </Text>
              </BlueGradientButton>
            </Animated.View>
          )
        ) : (
          <View
            style={[
              styles.permissionNoticeCard,
              { backgroundColor: theme.card, borderColor: theme.border, padding: cardPadding },
            ]}>
            <Text style={[styles.permissionNoticeTitle, { color: theme.text }]}>
              Connected Collaborator Access
            </Text>
            <Text style={[styles.permissionNoticeSub, { color: theme.textSecondary }]}>
              {activePermissions.canAddItems
                ? 'Tap any shared checklist below to add, edit, or purchase items.'
                : 'Tap any shared checklist below to record purchase prices. Creating lists or adding items is disabled by the owner.'}
            </Text>
          </View>
        )}

        <View style={styles.listSectionHeader}>
          <View style={styles.sectionTitleWithDot}>
            <View style={[styles.sectionAccentBar, { backgroundColor: theme.secondary }]} />
            <Text style={[styles.sectionTitle, { color: theme.text }]}>Active Checklists</Text>
          </View>
          <View
            style={[
              styles.sectionCountBadge,
              { backgroundColor: theme.secondaryBg, borderColor: theme.secondaryBorder },
            ]}>
            <Text style={[styles.sectionCount, { color: theme.secondary }]}>
              {activeLists.length} {activeLists.length === 1 ? 'list' : 'lists'}
            </Text>
          </View>
        </View>
      </View>
    </View>
  );

  const emptyComponent = !isLoaded ? (
    <View style={[styles.contentWidthWrap, { paddingHorizontal: horizontalPadding }]}>
      <View style={styles.emptyCard}>
        <ActivityIndicator size="small" color={theme.primary} />
        <Text style={[styles.emptySubtitle, { color: theme.textSecondary }]}>
          Loading your store checklists...
        </Text>
      </View>
    </View>
  ) : (
    <View style={[styles.contentWidthWrap, { paddingHorizontal: horizontalPadding }]}>
      <View
        style={[
          styles.emptyCard,
          {
            backgroundColor: theme.card,
            borderColor: theme.border,
          },
        ]}>
        <Icon3D name="basket" size="xl" tone="amber" />
        <Text style={[styles.emptyTitle, { color: theme.text }]}>No active checklists yet</Text>
        <Text style={[styles.emptySubtitle, { color: theme.textSecondary }]}>
          {canManageChecklists
            ? 'Tap "Create Checklist" above to start a new shopping trip.'
            : 'No checklists are currently shared with you in this workspace.'}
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
        data={isLoaded ? activeLists : []}
        keyExtractor={keyExtractor}
        ListHeaderComponent={listHeader}
        ListEmptyComponent={emptyComponent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator
        nestedScrollEnabled
        initialNumToRender={8}
        maxToRenderPerBatch={8}
        windowSize={7}
        updateCellsBatchingPeriod={50}
        contentContainerStyle={[
          styles.listContent,
          {
            paddingBottom: bottomPadding,
          },
        ]}
        ItemSeparatorComponent={ListSeparator}
        renderItem={renderChecklistItem}
      />

      <ChecklistActionMenuModal
        checklist={menuChecklist}
        onClose={() => setMenuChecklist(null)}
        onEditDetails={setEditingChecklist}
        onAddPayment={setAddingPaymentChecklist}
        onDelete={setDeletingChecklist}
      />

      <EditChecklistModal
        checklist={editingChecklist}
        onClose={() => setEditingChecklist(null)}
        onSave={updateChecklistDetails}
      />

      <AddPaymentModal
        checklist={addingPaymentChecklist}
        onClose={() => setAddingPaymentChecklist(null)}
        onAddPayment={addPaymentToChecklist}
      />

      <ConfirmDeleteModal
        visible={Boolean(deletingChecklist)}
        title="Delete Checklist"
        message={
          deletingChecklist
            ? `Delete "${deletingChecklist.title}" and all ${deletingChecklist.items.length} item(s) inside it?`
            : ''
        }
        onClose={() => setDeletingChecklist(null)}
        onConfirm={() => {
          if (deletingChecklist) {
            deleteChecklist(deletingChecklist.id);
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
  listContent: {
    width: '100%',
  },
  contentWidthWrap: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: Spacing.three,
  },
  headerContent: {
    gap: Spacing.three + 2,
    marginBottom: Spacing.three,
  },
  belowHeroSection: {
    gap: Spacing.three + 2,
  },
  heroBanner: {
    width: '100%',
    borderBottomLeftRadius: 22,
    borderBottomRightRadius: 22,
    overflow: 'hidden',
    position: 'relative',
  },
  heroBannerImage: {
    borderBottomLeftRadius: 22,
    borderBottomRightRadius: 22,
  },
  heroScrim: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  heroInner: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.four,
    gap: 14,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  logoFrame: {
    width: 48,
    height: 48,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.45)',
    backgroundColor: '#FFFFFF',
    padding: 4,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  logoImage: {
    width: '100%',
    height: '100%',
  },
  heroTextCol: {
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
    backgroundColor: 'rgba(8, 145, 178, 0.36)',
    borderWidth: 1,
    borderColor: 'rgba(103, 232, 249, 0.45)',
  },
  heroEyebrowDot: {
    width: 5.5,
    height: 5.5,
    borderRadius: 3,
    backgroundColor: '#67E8F9',
  },
  heroEyebrow: {
    fontFamily: FontFamily.bold,
    fontSize: 10,
    letterSpacing: 0.7,
    color: '#ECFEFF',
  },
  heroTitle: {
    fontFamily: FontFamily.extrabold,
    fontSize: 22,
    letterSpacing: -0.5,
    color: '#FFFFFF',
  },
  heroTitleCompact: {
    fontSize: 19,
  },
  heroDescBox: {
    borderRadius: Radii.inner,
    backgroundColor: 'rgba(8, 22, 54, 0.34)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    borderLeftWidth: 3,
    borderLeftColor: '#67E8F9',
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  heroSubtitle: {
    fontFamily: FontFamily.medium,
    fontSize: 12.5,
    lineHeight: 19,
    color: 'rgba(255, 255, 255, 0.94)',
  },
  heroStatsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  heroStatsRowCompact: {
    flexWrap: 'wrap',
  },
  heroStatPill: {
    flex: 1,
    borderRadius: Radii.inner,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.22)',
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    paddingVertical: 11,
    paddingHorizontal: 10,
    alignItems: 'center',
    gap: 3,
  },
  heroStatPillCompact: {
    minWidth: '46%',
  },
  heroStatPillFullCompact: {
    minWidth: '100%',
  },
  heroStatPillSecondary: {
    backgroundColor: 'rgba(8, 145, 178, 0.28)',
    borderColor: 'rgba(103, 232, 249, 0.42)',
  },
  heroStatValue: {
    fontFamily: FontFamily.extrabold,
    fontSize: 16,
    color: '#FFFFFF',
  },
  heroStatLabel: {
    fontFamily: FontFamily.semibold,
    fontSize: 11,
    color: 'rgba(226, 232, 240, 0.92)',
  },
  createCollapsedButton: {
    height: 54,
    borderRadius: Radii.card,
    borderWidth: 1,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  createCollapsedText: {
    flex: 1,
    fontFamily: FontFamily.extrabold,
    fontSize: 16,
    letterSpacing: -0.2,
  },
  createCard: {
    borderRadius: Radii.card,
    borderWidth: 1,
    padding: Spacing.three + 4,
    gap: 16,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  permissionNoticeCard: {
    borderRadius: Radii.card,
    borderWidth: 1,
    padding: Spacing.three + 2,
    gap: 6,
  },
  permissionNoticeTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 15,
  },
  permissionNoticeSub: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    lineHeight: 20,
  },
  cardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sectionTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 18,
    letterSpacing: -0.3,
  },
  fieldGroup: {
    gap: 7,
  },
  label: {
    fontFamily: FontFamily.semibold,
    fontSize: 11,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  input: {
    height: 48,
    borderRadius: Radii.input,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontFamily: FontFamily.medium,
    fontSize: 15,
  },
  paymentSplitRow: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'flex-end',
  },
  paymentSplitRowCompact: {
    flexDirection: 'column',
    alignItems: 'stretch',
  },
  initialPaymentCol: {
    flex: 1.05,
    gap: 7,
  },
  paymentModeCol: {
    flex: 1,
    gap: 7,
  },
  fullWidthCol: {
    flex: 0,
    width: '100%',
  },
  errorText: {
    fontFamily: FontFamily.semibold,
    fontSize: 13,
  },
  createButtonText: {
    fontFamily: FontFamily.bold,
    fontSize: 15,
  },
  listSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  sectionTitleWithDot: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sectionAccentBar: {
    width: 4,
    height: 18,
    borderRadius: 2,
  },
  sectionCountBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radii.badge,
    borderWidth: 1,
  },
  sectionCount: {
    fontFamily: FontFamily.bold,
    fontSize: 12,
  },
  separator: {
    height: 14,
  },
  checklistCard: {
    borderRadius: Radii.card,
    borderWidth: 1,
    padding: Spacing.three + 4,
    gap: 14,
  },
  checklistTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
  },
  checklistTitleCol: {
    flex: 1,
    gap: 6,
  },
  checklistBadgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  tagPill: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: Radii.badge,
  },
  tagText: {
    fontFamily: FontFamily.bold,
    fontSize: 11,
  },
  checklistTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 18,
    lineHeight: 24,
  },
  creatorMetaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    marginTop: 2,
  },
  checklistDate: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
  },
  moreMenuBtn: {
    width: 38,
    height: 38,
    borderRadius: Radii.button,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  budgetSummaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: Radii.inner,
    borderWidth: 1,
    paddingVertical: 12,
    paddingHorizontal: 10,
  },
  budgetSummaryRowCompact: {
    flexWrap: 'wrap',
    gap: 10,
    paddingHorizontal: 12,
  },
  budgetStatCell: {
    flex: 1,
    alignItems: 'center',
    gap: 3,
  },
  budgetStatCellCompact: {
    minWidth: '30%',
  },
  budgetStatLabel: {
    fontFamily: FontFamily.semibold,
    fontSize: 10.5,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  budgetStatValue: {
    fontFamily: FontFamily.extrabold,
    fontSize: 14.5,
  },
  budgetDivider: {
    width: 1,
    height: 26,
  },
  progressBlock: {
    gap: 8,
  },
  progressTrack: {
    height: 7,
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
  },
  progressMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  progressRightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  progressText: {
    fontFamily: FontFamily.medium,
    fontSize: 12.5,
  },
  tapHintText: {
    fontFamily: FontFamily.bold,
    fontSize: 12.5,
  },
  emptyCard: {
    borderRadius: Radii.card,
    borderWidth: 1,
    paddingVertical: 38,
    paddingHorizontal: Spacing.four,
    alignItems: 'center',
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
  pressed: {
    opacity: 0.78,
  },
});
