import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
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
import { ChecklistGroupModal } from '@/components/checklist/ChecklistGroupModal';
import { ConfirmDeleteModal } from '@/components/checklist/ConfirmDeleteModal';
import { EditChecklistModal } from '@/components/checklist/EditChecklistModal';
import { MenuButton } from '@/components/menu/MenuButton';
import { UserAvatar } from '@/components/menu/UserAvatar';
import { ActorBadge } from '@/components/ui/ActorBadge';
import { AnimatedCardPressable } from '@/components/ui/AnimatedCardPressable';
import { BlueGradientButton } from '@/components/ui/BlueGradientButton';
import { Icon3D } from '@/components/ui/Icon3D';
import { PaymentModeBadge, PaymentModeSelector } from '@/components/ui/PaymentModeBadge';
import { BottomTabInset, FontFamily, IosShadow, Radii, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useChecklistContext } from '@/context/ChecklistContext';
import { useMeasuredKeyboardAvoidance } from '@/hooks/use-keyboard-inset';
import { useResponsive } from '@/hooks/use-responsive';
import { useTheme, useThemeMode } from '@/hooks/use-theme';
import { Checklist, PaymentMethod } from '@/types/checklist';
import {
  formatPrice,
  formatShortDate,
  formatWeightKg,
  getChecklistPermissions,
  getChecklistStats,
} from '@/utils/checklist-helpers';

import { CardBackdropImage } from '@/components/ui/CardBackdropImage';

const MORE_VERT_ICON = require('@/assets/images/icons/moreVert.png');
const CHEVRON_RIGHT_ICON = require('@/assets/images/icons/chevronRight.png');
const CALENDAR_ICON = require('@/assets/images/icons/calendar.png');
const CLOCK_ICON = require('@/assets/images/icons/clock.png');
const PLUS_ICON = require('@/assets/images/icons/plus.png');

const SPARKLINE_BARS = [
  { height: 12, tone: 'sky' },
  { height: 22, tone: 'sage' },
  { height: 17, tone: 'sky' },
  { height: 28, tone: 'sky' },
  { height: 20, tone: 'sage' },
  { height: 32, tone: 'sky' },
  { height: 25, tone: 'sage' },
] as const;

const ListSeparator = () => <View style={styles.separator} />;
const keyExtractor = (item: Checklist) => item.id;

interface HomeChecklistCardProps {
  item: Checklist;
  userId?: string;
  isCurrent: boolean;
  horizontalPadding: number;
  cardPadding: number;
  isCompact: boolean;
  onOpen: (id: string) => void;
  onMenu: (checklist: Checklist) => void;
  onOpenGroup: (checklist: Checklist) => void;
}

const HomeChecklistCard = memo(function HomeChecklistCard({
  item,
  userId,
  isCurrent,
  horizontalPadding,
  cardPadding,
  isCompact,
  onOpen,
  onMenu,
  onOpenGroup,
}: HomeChecklistCardProps) {
  const theme = useTheme();
  const stats = getChecklistStats(item);
  const perms = getChecklistPermissions(item, userId);
  const members = Array.isArray(item.members) ? item.members : [];
  const memberCount = members.length;
  const progress = stats.totalItems > 0 ? stats.purchasedCount / stats.totalItems : 0;
  const isOverBudget = stats.remainingAmount < 0;

  const avatarPeople = [
    ...(item.createdBy ? [{ id: item.createdBy.id, name: item.createdBy.name, photo: item.createdBy.profilePhoto }] : []),
    ...members.map((m) => ({ id: m.userId, name: m.name, photo: m.profilePhoto })),
  ].slice(0, 3);

  return (
    <View style={[styles.contentWidthWrap, { paddingHorizontal: horizontalPadding }]}>
      <AnimatedCardPressable
        onPress={() => onOpen(item.id)}
        activeBorderColor={theme.primary}
        borderRadius={Radii.card}
        style={[
          styles.checklistCard,
          IosShadow,
          {
            backgroundColor: theme.card,
            borderColor: isCurrent ? theme.primary : theme.border,
            paddingVertical: cardPadding,
            paddingHorizontal: cardPadding,
          },
        ]}>
        <CardBackdropImage seed={item.id} />

        <View style={styles.checklistTopRow}>
          <Icon3D
            name={item.paymentMethod === 'gpay' ? 'cart' : 'basket'}
            size="md"
            tone={isCurrent ? 'sage' : 'terracotta'}
          />

          <View style={styles.checklistTitleCol}>
            <View style={styles.checklistBadgesRow}>
              <PaymentModeBadge method={item.paymentMethod} compact />
              {isCurrent ? (
                <View style={[styles.tagPill, { backgroundColor: theme.successBg }]}>
                  <Text style={[styles.tagText, { color: theme.success }]}>Active</Text>
                </View>
              ) : null}
              <Pressable
                onPress={(e) => {
                  e.stopPropagation();
                  onOpenGroup(item);
                }}
                hitSlop={6}
                style={({ pressed }) => [
                  styles.groupBadgePill,
                  {
                    backgroundColor:
                      memberCount > 0 || !perms.isCreator
                        ? theme.secondaryBg
                        : theme.elevatedSurface,
                    borderColor: theme.border,
                  },
                  pressed && styles.pressed,
                ]}>
                <Text
                  style={[
                    styles.groupBadgeText,
                    {
                      color:
                        memberCount > 0 || !perms.isCreator
                          ? theme.secondary
                          : theme.textSecondary,
                    },
                  ]}>
                  {memberCount > 0
                    ? `Group • ${memberCount + 1}`
                    : perms.isCreator
                      ? '+ Group'
                      : 'Shared'}
                </Text>
              </Pressable>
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

          <View style={styles.cardTopRightCol}>
            <Pressable
              onPress={(e) => {
                e.stopPropagation();
                onMenu(item);
              }}
              hitSlop={8}
              style={({ pressed }) => [
                styles.moreMenuBtn,
                { backgroundColor: theme.elevatedSurface, borderColor: theme.border },
                pressed && styles.pressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel={`More options for ${item.title}`}>
              <Image
                source={MORE_VERT_ICON}
                contentFit="contain"
                tintColor={theme.text}
                style={{ width: 16, height: 16 }}
              />
            </Pressable>

            {avatarPeople.length > 0 ? (
              <Pressable
                onPress={(e) => {
                  e.stopPropagation();
                  onOpenGroup(item);
                }}
                hitSlop={6}
                style={styles.avatarStack}>
                {avatarPeople.map((person, idx) => (
                  <View
                    key={`${person.id}-${idx}`}
                    style={[
                      styles.avatarStackItem,
                      {
                        borderColor: theme.card,
                        marginLeft: idx === 0 ? 0 : -8,
                      },
                    ]}>
                    <UserAvatar name={person.name} photo={person.photo} size={22} />
                  </View>
                ))}
              </Pressable>
            ) : null}
          </View>
        </View>

        <View
          style={[
            styles.budgetSummaryRow,
            isCompact && styles.budgetSummaryRowCompact,
            {
              backgroundColor: theme.elevatedSurface,
              borderColor: theme.border,
            },
          ]}>
          <View style={[styles.budgetStatCell, isCompact && styles.budgetStatCellCompact]}>
            <Text style={[styles.budgetStatLabel, { color: theme.textSecondary }]}>Budget</Text>
            <Text style={[styles.budgetStatValue, { color: theme.text }]} numberOfLines={1}>
              {formatPrice(stats.overallBudget)}
            </Text>
          </View>
          {!isCompact ? (
            <View style={[styles.budgetDivider, { backgroundColor: theme.border }]} />
          ) : null}
          <View style={[styles.budgetStatCell, isCompact && styles.budgetStatCellCompact]}>
            <Text style={[styles.budgetStatLabel, { color: theme.textSecondary }]}>Purchased</Text>
            <Text style={[styles.budgetStatValue, { color: theme.deepSlate }]} numberOfLines={1}>
              {formatPrice(stats.totalSpent)}
            </Text>
          </View>
          {!isCompact ? (
            <View style={[styles.budgetDivider, { backgroundColor: theme.border }]} />
          ) : null}
          <View style={[styles.budgetStatCell, isCompact && styles.budgetStatCellCompact]}>
            <Text style={[styles.budgetStatLabel, { color: theme.textSecondary }]}>Remaining</Text>
            <Text
              style={[
                styles.budgetStatValue,
                { color: isOverBudget ? theme.dangerText : theme.success },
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
                  backgroundColor:
                    stats.totalItems > 0 && progress >= 1 ? theme.successSoft : theme.primary,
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
              <Text style={[styles.tapHintText, { color: theme.deepSlate }]}>Open ›</Text>
            </View>
          </View>
        </View>
      </AnimatedCardPressable>
    </View>
  );
});

export default function HomeScreen() {
  const theme = useTheme();
  const { isDark } = useThemeMode();
  const safeAreaInsets = useSafeAreaInsets();
  const { keyboardHeight, androidBottomInset, onContainerLayout } = useMeasuredKeyboardAvoidance();
  const { isCompact, horizontalPadding, cardPadding } = useResponsive();
  const { create: createParam } = useLocalSearchParams<{ create?: string }>();
  const { user, openMenu } = useAuth();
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

  const [isCreateExpanded, setIsCreateExpanded] = useState(false);
  const [title, setTitle] = useState('');
  const [initialPaymentText, setInitialPaymentText] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [error, setError] = useState<string | null>(null);

  const [menuChecklist, setMenuChecklist] = useState<Checklist | null>(null);
  const [editingChecklist, setEditingChecklist] = useState<Checklist | null>(null);
  const [addingPaymentChecklist, setAddingPaymentChecklist] = useState<Checklist | null>(null);
  const [groupChecklist, setGroupChecklist] = useState<Checklist | null>(null);
  const [deletingChecklist, setDeletingChecklist] = useState<Checklist | null>(null);

  useEffect(() => {
    if (createParam) {
      setIsCreateExpanded(true);
    }
  }, [createParam]);

  const activeLists = useMemo(
    () => checklists.filter((list) => !list.isCompleted),
    [checklists]
  );

  const overview = useMemo(() => {
    let completedCount = 0;
    let totalSpent = 0;
    let pendingItems = 0;
    let overBudgetCount = 0;

    for (const list of checklists) {
      const stats = getChecklistStats(list);
      if (list.isCompleted) {
        completedCount += 1;
      } else {
        pendingItems += stats.pendingCount;
        if (stats.remainingAmount < 0) {
          overBudgetCount += 1;
        }
      }
      totalSpent += stats.totalSpent;
    }

    const totalLists = checklists.length;
    const completionPct =
      totalLists > 0 ? Math.round((completedCount / totalLists) * 100) : 0;

    return {
      activeCount: activeLists.length,
      completedCount,
      totalLists,
      completionPct,
      pendingItems,
      overBudgetCount,
      totalSpent: Math.round(totalSpent * 100) / 100,
    };
  }, [checklists, activeLists.length]);

  const todayDisplay = useMemo(() => {
    return new Date().toLocaleDateString(undefined, {
      day: '2-digit',
      month: 'short',
    });
  }, []);

  const handleCreateChecklist = () => {
    const trimmed = title.trim();
    if (!trimmed) {
      setError('Please enter a checklist name (e.g., Weekly Groceries).');
      return;
    }

    const rawPayment = initialPaymentText.trim();
    let parsedPayment = 0;
    if (rawPayment.length > 0) {
      const normalized = Number(rawPayment.replace(',', '.'));
      if (!Number.isFinite(normalized) || normalized < 0) {
        setError('Initial payment must be a valid non-negative amount.');
        return;
      }
      parsedPayment = normalized;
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
        userId={user?.id}
        isCurrent={item.id === activeChecklistId}
        horizontalPadding={horizontalPadding}
        cardPadding={cardPadding}
        isCompact={isCompact}
        onOpen={handleOpenChecklist}
        onMenu={setMenuChecklist}
        onOpenGroup={setGroupChecklist}
      />
    ),
    [
      user?.id,
      activeChecklistId,
      horizontalPadding,
      cardPadding,
      isCompact,
      handleOpenChecklist,
    ]
  );

  const topPadding =
    Platform.OS === 'web' ? 68 : safeAreaInsets.top + Spacing.two;
  const bottomPadding =
    Platform.OS === 'android' && keyboardHeight > 0
      ? Spacing.three
      : safeAreaInsets.bottom + BottomTabInset + Spacing.four;

  const displayShopName = user?.shopName || 'Sk Store';
  const greetingName = (user?.name || 'there').trim().split(/\s+/)[0];

  const skyBentoBg = isDark ? '#29465A' : '#8CCCEB';
  const skyBentoBorder = isDark ? '#3A5F78' : '#73BBE0';
  const skyBentoText = isDark ? '#F0F5F8' : '#202D3A';
  const skyBentoDivider = isDark ? 'rgba(240, 245, 248, 0.14)' : 'rgba(32, 45, 58, 0.12)';
  const hasOverBudget = overview.overBudgetCount > 0;
  const previewLists = activeLists.slice(0, 4);

  const rawPaymentTrimmed = initialPaymentText.trim();
  const parsedPaymentCheck = Number(rawPaymentTrimmed.replace(',', '.'));
  const hasInvalidInitialPayment =
    Boolean(error) &&
    rawPaymentTrimmed.length > 0 &&
    (!Number.isFinite(parsedPaymentCheck) || parsedPaymentCheck < 0);

  const listHeader = (
    <View style={styles.headerContent}>
      <View
        style={[
          styles.dashboardSection,
          {
            paddingTop: topPadding,
            paddingHorizontal: horizontalPadding,
          },
        ]}>
        {/* Greeting Header Row (Clickable Profile Circle -> Menu + Circular Action Buttons) */}
        <View style={styles.greetingHeaderRow}>
          <View style={styles.greetingLeft}>
            <Pressable
              onPress={openMenu}
              hitSlop={6}
              style={({ pressed }) => [
                styles.profileTriggerCircle,
                {
                  borderColor: isDark
                    ? 'rgba(140, 204, 235, 0.34)'
                    : 'rgba(65, 107, 137, 0.22)',
                },
                pressed && styles.pressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Open account menu">
              <UserAvatar
                name={user?.name}
                photo={user?.profilePhoto}
                size={isCompact ? 38 : 42}
              />
            </Pressable>
            <View style={styles.greetingTextCol}>
              <Text
                style={[
                  styles.greetingTitle,
                  isCompact && styles.greetingTitleCompact,
                  { color: theme.heroOnSurface },
                ]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.82}>
                Hello, {greetingName} 👋
              </Text>
              <Text
                style={[styles.greetingSubtitle, { color: theme.heroOnSurfaceMuted }]}
                numberOfLines={1}
                ellipsizeMode="tail">
                {user ? `${displayShopName} • ${user.userCode}` : displayShopName}
              </Text>
            </View>
          </View>
          <MenuButton variant="hero" showProfile={false} />
        </View>

        {/* Image-1 Style Today Summary Hero Card with colored icons & subtle store artwork */}
        <View
          style={[
            styles.summaryHeroCard,
            IosShadow,
            {
              backgroundColor: theme.card,
              borderColor: theme.border,
            },
          ]}>
          <CardBackdropImage scene="lake" />
          <View style={styles.summaryHeroTopRow}>
            <View style={styles.summaryDateRow}>
              <Image
                source={CALENDAR_ICON}
                contentFit="contain"
                style={styles.summaryDateIcon}
              />
              <Text style={[styles.summaryDateText, { color: theme.text }]}>
                {todayDisplay}
              </Text>
            </View>

            <Pressable
              onPress={() => router.navigate('/history')}
              style={({ pressed }) => [
                styles.summaryReportPill,
                { backgroundColor: theme.elevatedSurface, borderColor: theme.border },
                pressed && styles.pressed,
              ]}>
              <Text style={[styles.summaryReportText, { color: theme.deepSlate }]}>
                Spend: {formatPrice(overview.totalSpent)}
              </Text>
            </Pressable>
          </View>

          <View style={styles.summaryBottomContent}>
            <Icon3D name="store" size="md" tone="terracotta" />
            <View style={styles.summaryHeadlineCol}>
              <Text style={[styles.summaryEyebrow, { color: theme.textSecondary }]}>
                Today&apos;s Purchase Overview
              </Text>

              <View style={styles.summaryHeadlineRow}>
                <Text style={[styles.summaryHeadlineText, { color: theme.text }]}>
                  You Have {overview.activeCount} {overview.activeCount === 1 ? 'List' : 'Lists'}
                </Text>
                <View
                  style={[
                    styles.summaryInlinePill,
                    {
                      backgroundColor: hasOverBudget ? theme.dangerBg : theme.lightBlue,
                      borderColor: hasOverBudget ? theme.dangerSoft : theme.secondaryBorder,
                    },
                  ]}>
                  <Text
                    style={[
                      styles.summaryInlinePillText,
                      { color: hasOverBudget ? theme.dangerText : theme.deepSlate },
                    ]}>
                    {hasOverBudget
                      ? `${overview.overBudgetCount} Over Budget`
                      : `${overview.pendingItems} Pending ↗`}
                  </Text>
                </View>
              </View>
            </View>
          </View>
        </View>

        {/* Asymmetric 2-Column Bento (Tall Sky Blue Priority/Active Lists + Stacked Completed & Pending) */}
        <View style={[styles.bentoGridRow, isCompact && styles.bentoGridRowCompact]}>
          {/* Left Column: Tall Sky Blue Active Lists Card */}
          <View
            style={[
              styles.skyBentoCard,
              isCompact && styles.skyBentoCardCompact,
              IosShadow,
              {
                backgroundColor: skyBentoBg,
                borderColor: skyBentoBorder,
              },
            ]}>
            <CardBackdropImage scene="waves" variant="sky" />
            <View style={styles.skyBentoHeader}>
              <View style={styles.skyBentoTitleGroup}>
                <Icon3D name="checklist" size="xs" tone="espresso" />
                <Text
                  style={[
                    styles.skyBentoTitle,
                    isCompact && styles.bentoTitleCompact,
                    { color: skyBentoText },
                  ]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.82}>
                  Active Lists
                </Text>
              </View>
              <View
                style={[
                  styles.skyCountPill,
                  {
                    backgroundColor: isDark
                      ? 'rgba(255,255,255,0.14)'
                      : 'rgba(255,255,255,0.52)',
                  },
                ]}>
                <Text style={[styles.skyCountText, { color: skyBentoText }]}>
                  {overview.activeCount}
                </Text>
              </View>
            </View>

            {previewLists.length === 0 ? (
              <Pressable
                onPress={() => setIsCreateExpanded(true)}
                style={styles.skyEmptyWrap}>
                <Text style={[styles.skyEmptyText, { color: skyBentoText }]}>
                  No active checklists yet.
                </Text>
                <View
                  style={[
                    styles.skyEmptyAction,
                    {
                      backgroundColor: isDark
                        ? 'rgba(255,255,255,0.16)'
                        : 'rgba(255,255,255,0.60)',
                    },
                  ]}>
                  <Text style={[styles.skyEmptyActionText, { color: skyBentoText }]}>
                    + Create List
                  </Text>
                </View>
              </Pressable>
            ) : (
              <View style={styles.skyRowsList}>
                {previewLists.map((list, idx) => {
                  const listStats = getChecklistStats(list);
                  const allDone =
                    listStats.totalItems > 0 &&
                    listStats.purchasedCount >= listStats.totalItems;
                  return (
                    <Pressable
                      key={list.id}
                      onPress={() => handleOpenChecklist(list.id)}
                      style={({ pressed }) => [
                        styles.skyListRow,
                        idx < previewLists.length - 1 && {
                          borderBottomWidth: StyleSheet.hairlineWidth,
                          borderBottomColor: skyBentoDivider,
                        },
                        pressed && styles.pressed,
                      ]}>
                      <View
                        style={[
                          styles.skyCheckCircle,
                          allDone
                            ? {
                                backgroundColor: isDark ? '#8BC6A5' : '#202D3A',
                                borderColor: isDark ? '#8BC6A5' : '#202D3A',
                              }
                            : {
                                borderColor: isDark
                                  ? 'rgba(240, 245, 248, 0.45)'
                                  : 'rgba(32, 45, 58, 0.38)',
                              },
                        ]}>
                        {allDone ? (
                          <Text
                            style={[
                              styles.skyCheckMark,
                              { color: isDark ? '#101820' : '#FFFFFF' },
                            ]}>
                            ✓
                          </Text>
                        ) : null}
                      </View>
                      <Text
                        style={[styles.skyListTitle, { color: skyBentoText }]}
                        numberOfLines={1}>
                        {list.title}
                      </Text>
                      <Text style={[styles.skyListMeta, { color: skyBentoText }]}>
                        {listStats.purchasedCount}/{listStats.totalItems}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            )}
          </View>

          {/* Right Column: Stacked Completed + Pending Items */}
          <View style={[styles.rightBentoCol, isCompact && styles.rightBentoColCompact]}>
            {/* Top: Completed Card with % ring pill, sage watermark & sparkline */}
            <Pressable
              onPress={() => router.navigate('/history')}
              style={({ pressed }) => [
                styles.whiteBentoCard,
                isCompact && styles.whiteBentoCardCompact,
                IosShadow,
                {
                  backgroundColor: theme.card,
                  borderColor: theme.border,
                },
                pressed && styles.bentoPressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel={`Completed checklists: ${overview.completedCount} of ${overview.totalLists}`}>
              <CardBackdropImage scene="leaves" />
              <View style={[styles.completedTopRow, isCompact && styles.completedTopRowCompact]}>
                <View
                  style={[
                    styles.pctRingBadge,
                    isCompact && styles.pctRingBadgeCompact,
                    {
                      backgroundColor: theme.successBg,
                      borderColor: theme.cashGreenBorder,
                    },
                  ]}>
                  <Text
                    style={[
                      styles.pctRingText,
                      isCompact && styles.pctRingTextCompact,
                      { color: theme.success },
                    ]}>
                    {overview.completionPct}%
                  </Text>
                </View>
                <View style={styles.completedTitleCol}>
                  <Text
                    style={[
                      styles.whiteBentoTitle,
                      isCompact && styles.bentoTitleCompact,
                      { color: theme.text },
                    ]}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.82}>
                    Completed
                  </Text>
                  <Text
                    style={[
                      styles.whiteBentoSub,
                      isCompact && styles.bentoSubCompact,
                      { color: theme.textSecondary },
                    ]}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.85}>
                    {overview.completedCount}/{overview.totalLists} lists
                  </Text>
                </View>
              </View>

              <View style={styles.sparklineRow}>
                {SPARKLINE_BARS.map((bar, index) => (
                  <View
                    key={index}
                    style={[
                      styles.sparklineBar,
                      {
                        height: bar.height,
                        backgroundColor:
                          bar.tone === 'sage' ? theme.successSoft : theme.primary,
                        opacity: index < 3 ? 0.55 : 0.92,
                      },
                    ]}
                  />
                ))}
              </View>
            </Pressable>

            {/* Bottom: Pending / In Progress Card with full-color clock & watermark */}
            <Pressable
              onPress={() => router.navigate('/checklist')}
              style={({ pressed }) => [
                styles.whiteBentoCard,
                styles.inProgressCard,
                isCompact && styles.inProgressCardCompact,
                IosShadow,
                {
                  backgroundColor: hasOverBudget ? theme.dangerBg : theme.card,
                  borderColor: hasOverBudget ? theme.dangerSoft : theme.border,
                },
                pressed && styles.bentoPressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel={`Pending items: ${overview.pendingItems}`}>
              <CardBackdropImage
                scene="moon"
                variant={hasOverBudget ? 'danger' : 'card'}
              />
              <View
                style={[
                  styles.inProgressIconCircle,
                  isCompact && styles.inProgressIconCircleCompact,
                  {
                    backgroundColor: hasOverBudget
                      ? isDark
                        ? 'rgba(227, 154, 154, 0.22)'
                        : '#FCE4E4'
                      : theme.warningBg,
                  },
                ]}>
                <Image
                  source={CLOCK_ICON}
                  contentFit="contain"
                  style={[styles.inProgressIcon, isCompact && styles.inProgressIconCompact]}
                />
              </View>
              <View style={styles.completedTitleCol}>
                <Text
                  style={[
                    styles.whiteBentoTitle,
                    isCompact && styles.bentoTitleCompact,
                    { color: hasOverBudget ? theme.dangerText : theme.text },
                  ]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.8}>
                  In Progress
                </Text>
                <Text
                  style={[
                    styles.whiteBentoSub,
                    isCompact && styles.bentoSubCompact,
                    { color: hasOverBudget ? theme.dangerText : theme.textSecondary },
                  ]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.85}>
                  {overview.pendingItems} {overview.pendingItems === 1 ? 'item' : 'items'}
                </Text>
              </View>
              <Image
                source={CHEVRON_RIGHT_ICON}
                contentFit="contain"
                tintColor={hasOverBudget ? theme.dangerText : theme.deepSlate}
                style={[styles.bentoChevronSmall, isCompact && styles.bentoChevronCompact]}
              />
            </Pressable>
          </View>
        </View>
      </View>

      {/* Collapsible Create Checklist Form or Section Container Header */}
      <View
        style={[
          styles.contentWidthWrap,
          styles.belowHeroSection,
          { paddingHorizontal: horizontalPadding },
        ]}>
        {isCreateExpanded ? (
          <Animated.View
            entering={FadeInDown.duration(220)}
            style={[
              styles.createCard,
              IosShadow,
              {
                backgroundColor: theme.card,
                borderColor: theme.border,
                paddingVertical: cardPadding,
                paddingHorizontal: cardPadding,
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
                placeholderTextColor={theme.placeholder}
                returnKeyType="next"
                style={[
                  styles.input,
                  {
                    backgroundColor: theme.elevatedSurface,
                    color: theme.text,
                    borderColor: error && !title.trim() ? theme.danger : theme.inputBorder,
                  },
                ]}
                accessibilityLabel="Checklist name"
              />
            </View>

            <View style={[styles.paymentSplitRow, isCompact && styles.paymentSplitRowCompact]}>
              <View style={[styles.initialPaymentCol, isCompact && styles.fullWidthCol]}>
                <Text style={[styles.label, { color: theme.textSecondary }]}>
                  Initial Payment (Optional)
                </Text>
                <TextInput
                  value={initialPaymentText}
                  onChangeText={(value) => {
                    setInitialPaymentText(value);
                    if (error) setError(null);
                  }}
                  placeholder="e.g., 1000 (optional)"
                  placeholderTextColor={theme.placeholder}
                  keyboardType="decimal-pad"
                  returnKeyType="done"
                  onSubmitEditing={handleCreateChecklist}
                  style={[
                    styles.input,
                    {
                      backgroundColor: theme.elevatedSurface,
                      color: theme.text,
                      borderColor: hasInvalidInitialPayment ? theme.danger : theme.inputBorder,
                    },
                  ]}
                  accessibilityLabel="Initial payment, optional"
                />
              </View>

              <View style={[styles.paymentModeCol, isCompact && styles.fullWidthCol]}>
                <Text style={[styles.label, { color: theme.textSecondary }]}>Payment Mode</Text>
                <PaymentModeSelector value={paymentMethod} onChange={setPaymentMethod} />
              </View>
            </View>

            {error ? (
              <Text style={[styles.errorText, { color: theme.dangerText }]}>{error}</Text>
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
        ) : null}

        <View
          style={[
            styles.allListsHeaderPill,
            {
              backgroundColor: theme.sectionContainerBg,
              borderColor: theme.border,
            },
          ]}>
          <View style={styles.sectionTitleWithDot}>
            <View style={[styles.sectionAccentBar, { backgroundColor: theme.primary }]} />
            <Text style={[styles.sectionTitle, { color: theme.text }]}>All Checklists</Text>
            <View
              style={[
                styles.sectionCountBadge,
                { backgroundColor: theme.secondaryBg, borderColor: theme.secondaryBorder },
              ]}>
              <Text style={[styles.sectionCount, { color: theme.secondary }]}>
                {activeLists.length}
              </Text>
            </View>
          </View>

          {!isCreateExpanded ? (
            <BlueGradientButton
              onPress={() => setIsCreateExpanded(true)}
              height={36}
              borderRadius={18}
              style={styles.compactCreateBtn}
              contentStyle={styles.compactCreateContent}
              accessibilityRole="button"
              accessibilityLabel="Create new checklist">
              <Image
                source={PLUS_ICON}
                contentFit="contain"
                tintColor={theme.primaryText}
                style={styles.compactCreateIcon}
              />
              <Text style={[styles.compactCreateText, { color: theme.primaryText }]}>
                New List
              </Text>
            </BlueGradientButton>
          ) : null}
        </View>
      </View>
    </View>
  );

  const emptyComponent = !isLoaded ? (
    <View
      style={[
        styles.contentWidthWrap,
        styles.emptyListContainer,
        { paddingHorizontal: horizontalPadding },
      ]}>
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
        <ActivityIndicator size="small" color={theme.primary} />
        <Text style={[styles.emptySubtitle, { color: theme.textSecondary }]}>
          Loading your store checklists...
        </Text>
      </View>
    </View>
  ) : (
    <View
      style={[
        styles.contentWidthWrap,
        styles.emptyListContainer,
        { paddingHorizontal: horizontalPadding },
      ]}>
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
        <Icon3D name="checklist" size="xl" tone="terracotta" />
        <Text style={[styles.emptyTitle, { color: theme.text }]}>No active checklists yet</Text>
        <Text style={[styles.emptySubtitle, { color: theme.textSecondary }]}>
          Tap &quot;New List&quot; above to start a new shopping trip or wait for a group invite.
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
      <AmbientBackground variant="dashboard" />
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
        onManageGroup={setGroupChecklist}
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

      <ChecklistGroupModal
        checklist={groupChecklist}
        onClose={() => setGroupChecklist(null)}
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
    flexGrow: 1,
    width: '100%',
  },
  emptyListContainer: {
    flexGrow: 1,
  },
  contentWidthWrap: {
    width: '100%',
    paddingHorizontal: Spacing.three,
  },
  headerContent: {
    gap: 14,
    marginBottom: 12,
  },
  belowHeroSection: {
    gap: 14,
  },
  dashboardSection: {
    width: '100%',
    gap: 12,
  },
  greetingHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  greetingLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minWidth: 0,
  },
  profileTriggerCircle: {
    borderRadius: 999,
    borderWidth: 2,
    padding: 1,
  },
  greetingTextCol: {
    flex: 1,
    gap: 2,
    minWidth: 0,
  },
  greetingTitle: {
    fontFamily: FontFamily.extrabold,
    fontSize: 19,
    letterSpacing: -0.4,
  },
  greetingTitleCompact: {
    fontSize: 17,
  },
  greetingSubtitle: {
    fontFamily: FontFamily.semibold,
    fontSize: 12.5,
    lineHeight: 17,
  },
  summaryHeroCard: {
    borderRadius: 22,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 10,
    overflow: 'hidden',
    position: 'relative',
  },
  summaryHeroWatermark: {
    position: 'absolute',
    right: 2,
    bottom: -2,
    width: 96,
    height: 96,
    opacity: 0.34,
  },
  summaryBottomContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    zIndex: 2,
  },
  summaryHeadlineCol: {
    flex: 1,
    gap: 4,
  },
  summaryHeroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    zIndex: 2,
  },
  summaryDateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  summaryDateIcon: {
    width: 17,
    height: 17,
  },
  summaryDateText: {
    fontFamily: FontFamily.bold,
    fontSize: 13.5,
  },
  summaryReportPill: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  summaryReportText: {
    fontFamily: FontFamily.bold,
    fontSize: 11.5,
  },
  summaryEyebrow: {
    fontFamily: FontFamily.medium,
    fontSize: 11.5,
  },
  summaryHeadlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  summaryHeadlineText: {
    fontFamily: FontFamily.extrabold,
    fontSize: 17.5,
    letterSpacing: -0.3,
  },
  summaryInlinePill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  summaryInlinePillText: {
    fontFamily: FontFamily.bold,
    fontSize: 11.5,
  },
  bentoGridRow: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'stretch',
  },
  bentoGridRowCompact: {
    gap: 8,
  },
  skyBentoCard: {
    flex: 1.02,
    minHeight: 174,
    borderRadius: 22,
    borderWidth: 1,
    padding: 14,
    gap: 10,
    overflow: 'hidden',
    position: 'relative',
  },
  skyBentoCardCompact: {
    padding: 11,
    minHeight: 164,
    borderRadius: 20,
  },
  bentoCornerWatermark: {
    position: 'absolute',
    right: 2,
    bottom: -2,
    width: 92,
    height: 92,
    opacity: 0.34,
  },
  bentoSmallWatermark: {
    position: 'absolute',
    right: 2,
    top: 2,
    width: 68,
    height: 68,
    opacity: 0.34,
  },
  bentoClockWatermark: {
    position: 'absolute',
    right: 2,
    bottom: -2,
    width: 56,
    height: 56,
    opacity: 0.32,
  },
  cardCornerWatermark: {
    position: 'absolute',
    right: 2,
    bottom: -2,
    width: 94,
    height: 94,
    opacity: 0.28,
  },
  skyBentoHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
    zIndex: 2,
  },
  skyBentoTitleGroup: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minWidth: 0,
  },
  skyBentoTitle: {
    flex: 1,
    fontFamily: FontFamily.extrabold,
    fontSize: 13.5,
    letterSpacing: -0.2,
  },
  skyCountPill: {
    minWidth: 24,
    height: 22,
    paddingHorizontal: 7,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  skyCountText: {
    fontFamily: FontFamily.extrabold,
    fontSize: 11.5,
  },
  skyEmptyWrap: {
    flex: 1,
    alignItems: 'flex-start',
    justifyContent: 'center',
    gap: 8,
    zIndex: 2,
  },
  skyEmptyText: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    opacity: 0.85,
  },
  skyEmptyAction: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  skyEmptyActionText: {
    fontFamily: FontFamily.bold,
    fontSize: 11.5,
  },
  skyRowsList: {
    flex: 1,
    justifyContent: 'flex-start',
    zIndex: 2,
  },
  skyListRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingVertical: 7,
  },
  skyCheckCircle: {
    width: 17,
    height: 17,
    borderRadius: 8.5,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  skyCheckMark: {
    fontFamily: FontFamily.extrabold,
    fontSize: 9.5,
    lineHeight: 11,
  },
  skyListTitle: {
    flex: 1,
    fontFamily: FontFamily.semibold,
    fontSize: 12,
  },
  skyListMeta: {
    fontFamily: FontFamily.bold,
    fontSize: 10.5,
    opacity: 0.72,
  },
  rightBentoCol: {
    flex: 0.98,
    gap: 10,
  },
  rightBentoColCompact: {
    gap: 8,
  },
  whiteBentoCard: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 12,
    gap: 10,
    overflow: 'hidden',
    position: 'relative',
  },
  whiteBentoCardCompact: {
    borderRadius: 20,
    padding: 10,
    gap: 8,
  },
  completedTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    zIndex: 2,
  },
  completedTopRowCompact: {
    gap: 6,
  },
  pctRingBadge: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pctRingBadgeCompact: {
    width: 32,
    height: 32,
    borderRadius: 16,
  },
  pctRingText: {
    fontFamily: FontFamily.extrabold,
    fontSize: 11,
    includeFontPadding: false,
  },
  pctRingTextCompact: {
    fontSize: 9.5,
  },
  completedTitleCol: {
    flex: 1,
    gap: 1,
    minWidth: 0,
    zIndex: 2,
  },
  whiteBentoTitle: {
    fontFamily: FontFamily.extrabold,
    fontSize: 13.5,
    letterSpacing: -0.2,
  },
  bentoTitleCompact: {
    fontSize: 12.5,
  },
  whiteBentoSub: {
    fontFamily: FontFamily.medium,
    fontSize: 11.5,
  },
  bentoSubCompact: {
    fontSize: 10.5,
  },
  sparklineRow: {
    height: 36,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 5,
    paddingTop: 4,
    zIndex: 2,
  },
  sparklineBar: {
    flex: 1,
    borderRadius: 4,
  },
  inProgressCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 12,
  },
  inProgressCardCompact: {
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 10,
  },
  inProgressIconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
  inProgressIconCircleCompact: {
    width: 28,
    height: 28,
    borderRadius: 14,
  },
  inProgressIcon: {
    width: 16,
    height: 16,
  },
  inProgressIconCompact: {
    width: 14,
    height: 14,
  },
  bentoChevronSmall: {
    width: 13,
    height: 13,
    zIndex: 2,
  },
  bentoChevronCompact: {
    width: 11,
    height: 11,
  },
  bentoPressed: {
    opacity: 0.88,
    transform: [{ scale: 0.985 }],
  },
  allListsHeaderPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 20,
    borderWidth: 1,
    gap: 10,
  },
  compactCreateBtn: {
    paddingHorizontal: 12,
  },
  compactCreateContent: {
    gap: 5,
  },
  compactCreateIcon: {
    width: 13,
    height: 13,
  },
  compactCreateText: {
    fontFamily: FontFamily.bold,
    fontSize: 12.5,
    includeFontPadding: false,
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
  cardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sectionTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 16.5,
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
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1,
  },
  sectionCount: {
    fontFamily: FontFamily.bold,
    fontSize: 11.5,
  },
  separator: {
    height: 12,
  },
  checklistCard: {
    borderRadius: Radii.card,
    borderWidth: 1,
    padding: Spacing.three + 4,
    gap: 13,
    overflow: 'hidden',
    position: 'relative',
  },
  checklistTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
    zIndex: 2,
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
    borderRadius: 999,
  },
  tagText: {
    fontFamily: FontFamily.bold,
    fontSize: 11,
  },
  groupBadgePill: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1,
  },
  groupBadgeText: {
    fontFamily: FontFamily.bold,
    fontSize: 11,
  },
  checklistTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 17.5,
    lineHeight: 23,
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
  cardTopRightCol: {
    alignItems: 'flex-end',
    gap: 10,
  },
  avatarStack: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarStackItem: {
    borderRadius: 13,
    borderWidth: 1.5,
  },
  moreMenuBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  budgetSummaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: Radii.inner,
    borderWidth: 1,
    paddingVertical: 11,
    paddingHorizontal: 10,
    zIndex: 2,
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
    zIndex: 2,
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
  pressed: {
    opacity: 0.78,
  },
});
