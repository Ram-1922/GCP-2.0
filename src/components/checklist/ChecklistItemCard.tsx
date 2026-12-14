import { Image } from 'expo-image';
import { memo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ActorBadge } from '@/components/ui/ActorBadge';
import { AnimatedCardPressable } from '@/components/ui/AnimatedCardPressable';
import { Icon3D, type Icon3DName, type Icon3DTone } from '@/components/ui/Icon3D';
import { FontFamily, IosShadow, Radii, Spacing, getCategoryChipColors } from '@/constants/theme';
import { useResponsive } from '@/hooks/use-responsive';
import { useTheme, useThemeMode } from '@/hooks/use-theme';
import { ChecklistItem } from '@/types/checklist';
import { formatItemWeight, formatPrice, formatQuantity } from '@/utils/checklist-helpers';

import { CardBackdropImage } from '@/components/ui/CardBackdropImage';

const MORE_VERT_ICON = require('@/assets/images/icons/moreVert.png');
const CHECK_ICON = require('@/assets/images/icons/check.png');

function resolveItemIcon(item: ChecklistItem): { name: Icon3DName; tone: Icon3DTone } {
  if (item.isPurchased) {
    return { name: 'check', tone: 'sage' };
  }
  const cat = (item.category ?? '').trim().toLowerCase();
  if (cat === 'veggies' || cat === 'vegetables') return { name: 'basket', tone: 'sage' };
  if (cat === 'fruits') return { name: 'basket', tone: 'crimson' };
  if (cat === 'big market' || cat === 'bakery') return { name: 'store', tone: 'amber' };
  if (cat === 'shopping' || cat === 'household') return { name: 'cart', tone: 'plum' };
  return { name: 'basket', tone: 'terracotta' };
}

interface ChecklistItemCardProps {
  item: ChecklistItem;
  canPurchase?: boolean;
  canManageItems?: boolean;
  selectionMode?: boolean;
  isSelected?: boolean;
  onLongPressItem?: (item: ChecklistItem) => void;
  onToggleSelect?: (item: ChecklistItem) => void;
  onEdit: (item: ChecklistItem) => void;
  onAddQuantity: (id: string) => void;
  onDelete: (item: ChecklistItem) => void;
  onPurchasePress: (item: ChecklistItem) => void;
}

export const ChecklistItemCard = memo(function ChecklistItemCard({
  item,
  canPurchase = true,
  canManageItems = true,
  selectionMode = false,
  isSelected = false,
  onLongPressItem,
  onToggleSelect,
  onEdit,
  onAddQuantity,
  onDelete,
  onPurchasePress,
}: ChecklistItemCardProps) {
  const theme = useTheme();
  const { isDark } = useThemeMode();
  const { cardPadding } = useResponsive();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const weightLabel = formatItemWeight(item);
  const categoryColors = item.category ? getCategoryChipColors(item.category, isDark) : null;

  const isTappable = canPurchase || canManageItems || selectionMode;

  const handleCardPress = () => {
    if (selectionMode) {
      setDropdownOpen(false);
      onToggleSelect?.(item);
      return;
    }
    if (canPurchase) {
      onPurchasePress(item);
    } else if (canManageItems) {
      onEdit(item);
    }
  };

  const handleCardLongPress = () => {
    setDropdownOpen(false);
    onLongPressItem?.(item);
  };

  const itemIcon = resolveItemIcon(item);

  return (
    <AnimatedCardPressable
      disabled={!isTappable}
      onPress={handleCardPress}
      onLongPress={onLongPressItem ? handleCardLongPress : undefined}
      delayLongPress={260}
      activeBorderColor={item.isPurchased ? theme.success : theme.primary}
      borderRadius={Radii.card}
      style={[
        styles.card,
        IosShadow,
        {
          backgroundColor: isSelected
            ? theme.primaryBg
            : item.isPurchased
              ? theme.successBg
              : theme.cardSolid,
          borderColor: isSelected
            ? isDark
              ? theme.primary
              : theme.deepSlate
            : item.isPurchased
              ? theme.cashGreenBorder
              : theme.border,
          borderWidth: isSelected ? 2 : 1,
          paddingVertical: cardPadding,
          paddingHorizontal: cardPadding,
        },
      ]}
      accessibilityRole={isTappable ? 'button' : undefined}
      accessibilityState={selectionMode ? { selected: isSelected } : undefined}
      accessibilityLabel={
        selectionMode
          ? `${isSelected ? 'Deselect' : 'Select'} ${item.name}`
          : canPurchase
            ? item.isPurchased
              ? `Update purchase price for ${item.name}`
              : `Tap to purchase ${item.name}`
            : item.name
      }>
      <CardBackdropImage
        scene={item.isPurchased ? 'leaves' : undefined}
        seed={item.isPurchased ? undefined : item.id}
        variant={item.isPurchased ? 'sage' : 'card'}
      />
      <View style={styles.headerRow}>
        {selectionMode ? (
          <View
            style={[
              styles.selectionBox,
              {
                backgroundColor: isSelected
                  ? isDark
                    ? theme.primary
                    : theme.deepSlate
                  : theme.cardSolid,
                borderColor: isSelected
                  ? isDark
                    ? theme.primary
                    : theme.deepSlate
                  : theme.inputBorder,
              },
            ]}>
            {isSelected ? (
              <Image
                source={CHECK_ICON}
                contentFit="contain"
                tintColor={isDark ? '#101820' : '#FFFFFF'}
                style={styles.selectionCheckIcon}
              />
            ) : null}
          </View>
        ) : (
          <Icon3D name={itemIcon.name} size="md" tone={itemIcon.tone} />
        )}
        <View style={styles.titleBlock}>
          <Text
            style={[
              styles.nameText,
              { color: theme.text },
              item.isPurchased && styles.purchasedNameText,
            ]}
            numberOfLines={2}>
            {item.name}
          </Text>

          <View style={styles.metaRow}>
            {item.category && categoryColors ? (
              <View
                style={[
                  styles.badge,
                  {
                    backgroundColor: categoryColors.bg,
                    borderColor: categoryColors.border,
                    borderWidth: 1,
                  },
                ]}>
                <Text style={[styles.badgeText, { color: categoryColors.text }]}>
                  {item.category}
                </Text>
              </View>
            ) : null}

            <View
              style={[
                styles.badge,
                {
                  backgroundColor: item.isPurchased
                    ? isDark
                      ? 'rgba(255,255,255,0.08)'
                      : 'rgba(255,255,255,0.75)'
                    : theme.pendingBg,
                },
              ]}>
              <Text style={[styles.badgeText, { color: theme.text }]}>
                Qty: {formatQuantity(item.quantity)}
              </Text>
            </View>

            {weightLabel ? (
              <View style={[styles.badge, { backgroundColor: theme.weightBg }]}>
                <Text style={[styles.badgeText, { color: theme.weight }]}>{weightLabel}</Text>
              </View>
            ) : null}

            {item.isPurchased && item.inBill ? (
              <View
                style={[
                  styles.badge,
                  {
                    backgroundColor: theme.primaryBg,
                    borderColor: theme.secondaryBorder,
                    borderWidth: 1,
                  },
                ]}>
                <Text style={[styles.badgeText, { color: theme.deepSlate }]}>In Bill</Text>
              </View>
            ) : item.isPurchased && item.price !== null ? (
              <View
                style={[
                  styles.badge,
                  {
                    backgroundColor: theme.primaryBg,
                    borderColor: theme.secondaryBorder,
                    borderWidth: 1,
                  },
                ]}>
                <Text style={[styles.badgeText, { color: theme.deepSlate }]}>
                  Price: {formatPrice(item.price)}
                </Text>
              </View>
            ) : null}
          </View>
        </View>

        <View style={styles.rightControlsCol}>
          <View
            style={[
              styles.statusPill,
              {
                backgroundColor: item.isPurchased
                  ? isDark
                    ? 'rgba(139, 198, 165, 0.24)'
                    : '#D4ECDD'
                  : theme.pendingBg,
              },
            ]}>
            <Icon3D
              name={item.isPurchased ? 'check' : 'clock'}
              size="xs"
              tone={item.isPurchased ? 'sage' : 'stone'}
            />
            <Text
              style={[
                styles.statusText,
                { color: item.isPurchased ? theme.success : theme.pending },
              ]}>
              {item.isPurchased ? 'Purchased' : 'Pending'}
            </Text>
          </View>

          {canManageItems && !selectionMode ? (
            <Pressable
              onPress={(e) => {
                e.stopPropagation();
                setDropdownOpen((prev) => !prev);
              }}
              hitSlop={8}
              style={({ pressed }) => [
                styles.moreBtn,
                {
                  backgroundColor: dropdownOpen
                    ? theme.primaryBg
                    : item.isPurchased
                      ? isDark
                        ? 'rgba(255,255,255,0.08)'
                        : 'rgba(255,255,255,0.72)'
                      : theme.pendingBg,
                  borderColor: dropdownOpen ? theme.primary : theme.border,
                },
                pressed && styles.pressed,
              ]}
              accessibilityRole="button"
              accessibilityState={{ expanded: dropdownOpen }}
              accessibilityLabel={`More options for ${item.name}`}>
              <Image
                source={MORE_VERT_ICON}
                contentFit="contain"
                tintColor={dropdownOpen ? theme.deepSlate : theme.bodyText}
                style={{ width: 16, height: 16 }}
              />
            </Pressable>
          ) : null}
        </View>
      </View>

      {(item.addedBy || canPurchase || selectionMode) ? (
        <View style={styles.footerRow}>
          <View style={styles.actorWrap}>
            <ActorBadge actor={item.addedBy} prefix="Added by" />
          </View>
          {selectionMode ? (
            <Text
              style={[
                styles.tapPrompt,
                { color: isSelected ? theme.deepSlate : theme.textSecondary },
              ]}>
              {isSelected ? 'Selected ✓' : 'Tap to select'}
            </Text>
          ) : canPurchase ? (
            <Text
              style={[
                styles.tapPrompt,
                { color: item.isPurchased ? theme.success : theme.deepSlate },
              ]}>
              {item.isPurchased ? 'Tap to edit price ›' : 'Tap to purchase ›'}
            </Text>
          ) : null}
        </View>
      ) : null}

      {canManageItems && !selectionMode && dropdownOpen ? (
        <View
          style={[
            styles.dropdownMenu,
            {
              backgroundColor: theme.inputBg,
              borderColor: theme.border,
            },
          ]}>
          <Pressable
            onPress={(e) => {
              e.stopPropagation();
              setDropdownOpen(false);
              onEdit(item);
            }}
            style={({ pressed }) => [
              styles.dropdownItem,
              { borderBottomColor: theme.border, borderBottomWidth: StyleSheet.hairlineWidth },
              pressed && styles.pressed,
            ]}
            accessibilityRole="button"
            accessibilityLabel={`Edit ${item.name}`}>
            <Icon3D name="edit" size="xs" tone="slate" />
            <Text style={[styles.dropdownItemText, { color: theme.text }]}>Edit Item</Text>
          </Pressable>

          <Pressable
            onPress={(e) => {
              e.stopPropagation();
              setDropdownOpen(false);
              onAddQuantity(item.id);
            }}
            style={({ pressed }) => [
              styles.dropdownItem,
              { borderBottomColor: theme.border, borderBottomWidth: StyleSheet.hairlineWidth },
              pressed && styles.pressed,
            ]}
            accessibilityRole="button"
            accessibilityLabel={`Add quantity to ${item.name}`}>
            <Icon3D name="plus" size="xs" tone="terracotta" />
            <Text style={[styles.dropdownItemText, { color: theme.primary }]}>
              Add Quantity (+1)
            </Text>
          </Pressable>

          <Pressable
            onPress={(e) => {
              e.stopPropagation();
              setDropdownOpen(false);
              onDelete(item);
            }}
            style={({ pressed }) => [styles.dropdownItem, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel={`Delete ${item.name}`}>
            <Icon3D name="trash" size="xs" tone="crimson" />
            <Text style={[styles.dropdownItemText, { color: theme.danger }]}>Delete Item</Text>
          </Pressable>
        </View>
      ) : null}
    </AnimatedCardPressable>
  );
});

const styles = StyleSheet.create({
  card: {
    borderRadius: Radii.card,
    borderWidth: 1,
    padding: Spacing.three + 2,
    gap: 12,
    overflow: 'hidden',
    position: 'relative',
  },
  cardWatermark: {
    position: 'absolute',
    right: 2,
    bottom: -2,
    width: 84,
    height: 84,
    opacity: 0.24,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
    zIndex: 2,
  },
  selectionBox: {
    width: 26,
    height: 26,
    borderRadius: 8,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  selectionCheckIcon: {
    width: 14,
    height: 14,
  },
  titleBlock: {
    flex: 1,
    gap: 8,
  },
  nameText: {
    fontFamily: FontFamily.bold,
    fontSize: 16.5,
    lineHeight: 22,
  },
  purchasedNameText: {
    textDecorationLine: 'line-through',
    opacity: 0.72,
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radii.badge,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    fontFamily: FontFamily.semibold,
    fontSize: 12,
    includeFontPadding: false,
  },
  rightControlsCol: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingLeft: 5,
    paddingRight: 9,
    height: 32,
    borderRadius: Radii.chip,
  },
  statusText: {
    fontFamily: FontFamily.bold,
    fontSize: 11.5,
    lineHeight: 16,
    includeFontPadding: false,
    textAlignVertical: 'center',
  },
  moreBtn: {
    width: 32,
    height: 32,
    borderRadius: Radii.button,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
    paddingTop: 2,
    zIndex: 2,
  },
  actorWrap: {
    flexShrink: 1,
  },
  tapPrompt: {
    fontFamily: FontFamily.bold,
    fontSize: 12,
    marginLeft: 'auto',
  },
  dropdownMenu: {
    borderRadius: Radii.inner,
    borderWidth: 1,
    overflow: 'hidden',
    zIndex: 2,
  },
  dropdownItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    height: 46,
  },
  dropdownItemText: {
    fontFamily: FontFamily.bold,
    fontSize: 14,
    lineHeight: 18,
    includeFontPadding: false,
    textAlignVertical: 'center',
  },
  pressed: {
    opacity: 0.78,
  },
});
