import { Image } from 'expo-image';
import { memo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ActorBadge } from '@/components/ui/ActorBadge';
import { AnimatedCardPressable } from '@/components/ui/AnimatedCardPressable';
import { Icon3D } from '@/components/ui/Icon3D';
import { FontFamily, IosShadow, Radii, Spacing } from '@/constants/theme';
import { useResponsive } from '@/hooks/use-responsive';
import { useTheme } from '@/hooks/use-theme';
import { ChecklistItem } from '@/types/checklist';
import { formatItemWeight, formatPrice, formatQuantity } from '@/utils/checklist-helpers';

const MORE_VERT_ICON = require('@/assets/images/icons/moreVert.png');

interface ChecklistItemCardProps {
  item: ChecklistItem;
  canPurchase?: boolean;
  canManageItems?: boolean;
  onEdit: (item: ChecklistItem) => void;
  onAddQuantity: (id: string) => void;
  onDelete: (item: ChecklistItem) => void;
  onPurchasePress: (item: ChecklistItem) => void;
}

export const ChecklistItemCard = memo(function ChecklistItemCard({
  item,
  canPurchase = true,
  canManageItems = true,
  onEdit,
  onAddQuantity,
  onDelete,
  onPurchasePress,
}: ChecklistItemCardProps) {
  const theme = useTheme();
  const { isTablet, horizontalPadding, cardPadding } = useResponsive();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const weightLabel = formatItemWeight(item);

  const isTappable = canPurchase || canManageItems;

  const handleCardPress = () => {
    if (canPurchase) {
      onPurchasePress(item);
    } else if (canManageItems) {
      onEdit(item);
    }
  };

  return (
    <AnimatedCardPressable
      disabled={!isTappable}
      onPress={handleCardPress}
      activeBorderColor={item.isPurchased ? theme.success : theme.primary}
      borderRadius={isTablet ? Radii.card : 0}
      style={[
        styles.card,
        isTablet && IosShadow,
        !isTablet && styles.cardFlush,
        {
          backgroundColor: theme.card,
          borderColor: item.isPurchased ? theme.success : theme.border,
          paddingVertical: cardPadding,
          paddingHorizontal: isTablet ? cardPadding : horizontalPadding,
        },
      ]}
      accessibilityRole={isTappable ? 'button' : undefined}
      accessibilityLabel={
        canPurchase
          ? item.isPurchased
            ? `Update purchase price for ${item.name}`
            : `Tap to purchase ${item.name}`
          : item.name
      }>
      <View style={styles.headerRow}>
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
            {item.category ? (
              <View
                style={[
                  styles.badge,
                  {
                    backgroundColor: theme.secondaryBg,
                    borderColor: theme.secondaryBorder,
                    borderWidth: 1,
                  },
                ]}>
                <Text style={[styles.badgeText, { color: theme.secondary }]}>
                  {item.category}
                </Text>
              </View>
            ) : null}

            <View style={[styles.badge, { backgroundColor: theme.backgroundElement }]}>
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
              <View style={[styles.badge, { backgroundColor: theme.secondaryBg }]}>
                <Text style={[styles.badgeText, { color: theme.secondary }]}>In Bill</Text>
              </View>
            ) : item.isPurchased && item.price !== null ? (
              <View style={[styles.badge, { backgroundColor: theme.successBg }]}>
                <Text style={[styles.badgeText, { color: theme.success }]}>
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
                backgroundColor: item.isPurchased ? theme.successBg : theme.warningBg,
              },
            ]}>
            <Icon3D
              name={item.isPurchased ? 'check' : 'clock'}
              size="xs"
              tone={item.isPurchased ? 'sage' : 'amber'}
            />
            <Text
              style={[
                styles.statusText,
                { color: item.isPurchased ? theme.success : theme.warning },
              ]}>
              {item.isPurchased ? 'Purchased' : 'Pending'}
            </Text>
          </View>

          {canManageItems ? (
            <Pressable
              onPress={(e) => {
                e.stopPropagation();
                setDropdownOpen((prev) => !prev);
              }}
              hitSlop={8}
              style={({ pressed }) => [
                styles.moreBtn,
                {
                  backgroundColor: dropdownOpen ? theme.primaryBg : theme.backgroundElement,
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
                tintColor={dropdownOpen ? theme.primary : theme.text}
                style={{ width: 16, height: 16 }}
              />
            </Pressable>
          ) : null}
        </View>
      </View>

      {(item.addedBy || canPurchase) ? (
        <View style={styles.footerRow}>
          <View style={styles.actorWrap}>
            <ActorBadge actor={item.addedBy} prefix="Added by" />
          </View>
          {canPurchase ? (
            <Text
              style={[
                styles.tapPrompt,
                { color: item.isPurchased ? theme.success : theme.primary },
              ]}>
              {item.isPurchased ? 'Tap to edit price ›' : 'Tap to purchase ›'}
            </Text>
          ) : null}
        </View>
      ) : null}

      {canManageItems && dropdownOpen ? (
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
  },
  cardFlush: {
    borderRadius: 0,
    borderLeftWidth: 0,
    borderRightWidth: 0,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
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
