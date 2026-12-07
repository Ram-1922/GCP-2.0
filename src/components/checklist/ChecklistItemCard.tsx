import { memo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon3D } from '@/components/ui/Icon3D';
import { FontFamily, IosShadow, Radii, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { ChecklistItem } from '@/types/checklist';
import { formatItemWeight, formatPrice, formatQuantity } from '@/utils/checklist-helpers';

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
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const weightLabel = formatItemWeight(item);

  return (
    <View
      style={[
        styles.card,
        IosShadow,
        {
          backgroundColor: theme.card,
          borderColor: item.isPurchased ? theme.success : theme.border,
        },
      ]}>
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
      </View>

      {canPurchase || canManageItems ? (
        <>
          <View style={[styles.divider, { backgroundColor: theme.border }]} />

          <View style={styles.actionsRow}>
            {canPurchase ? (
              <Pressable
                onPress={() => onPurchasePress(item)}
                style={({ pressed }) => [
                  styles.purchaseButton,
                  {
                    backgroundColor: item.isPurchased ? theme.successBg : theme.primary,
                  },
                  pressed && styles.pressed,
                ]}
                accessibilityRole="button"
                accessibilityLabel={
                  item.isPurchased
                    ? `Update purchase price for ${item.name}`
                    : `Purchase ${item.name}`
                }>
                <Icon3D
                  name={item.isPurchased ? 'check' : 'cart'}
                  size="xs"
                  tone={item.isPurchased ? 'sage' : 'espresso'}
                />
                <Text
                  style={[
                    styles.actionText,
                    { color: item.isPurchased ? theme.success : theme.primaryText },
                  ]}>
                  {item.isPurchased ? 'Purchased' : 'Purchase'}
                </Text>
              </Pressable>
            ) : null}

            {canManageItems ? (
              <Pressable
                onPress={() => setDropdownOpen((prev) => !prev)}
                style={({ pressed }) => [
                  styles.dropdownTrigger,
                  !canPurchase && { flex: 1 },
                  {
                    backgroundColor: dropdownOpen ? theme.primaryBg : theme.backgroundElement,
                    borderColor: dropdownOpen ? theme.primary : theme.border,
                  },
                  pressed && styles.pressed,
                ]}
                accessibilityRole="button"
                accessibilityState={{ expanded: dropdownOpen }}
                accessibilityLabel={`Actions dropdown for ${item.name}`}>
                <Text
                  style={[
                    styles.dropdownTriggerText,
                    { color: dropdownOpen ? theme.primary : theme.text },
                  ]}>
                  Options
                </Text>
                <Icon3D
                  name={dropdownOpen ? 'chevronUp' : 'chevronDown'}
                  size="xs"
                  tone={dropdownOpen ? 'terracotta' : 'stone'}
                />
              </Pressable>
            ) : null}
          </View>
        </>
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
            onPress={() => {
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
            onPress={() => {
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
            onPress={() => {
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
    </View>
  );
});

const styles = StyleSheet.create({
  card: {
    borderRadius: Radii.card,
    borderWidth: 1,
    padding: Spacing.three + 2,
    gap: 12,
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
    fontSize: 16,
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
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingLeft: 5,
    paddingRight: 10,
    height: 32,
    borderRadius: Radii.chip,
  },
  statusText: {
    fontFamily: FontFamily.bold,
    fontSize: 12,
    lineHeight: 16,
    includeFontPadding: false,
    textAlignVertical: 'center',
  },
  divider: {
    height: 1,
    opacity: 0.75,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  purchaseButton: {
    flex: 1,
    height: 42,
    paddingHorizontal: 14,
    borderRadius: Radii.button,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  actionText: {
    fontFamily: FontFamily.bold,
    fontSize: 13,
    lineHeight: 17,
    includeFontPadding: false,
    textAlignVertical: 'center',
  },
  dropdownTrigger: {
    height: 42,
    paddingHorizontal: 12,
    borderRadius: Radii.button,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minWidth: 112,
  },
  dropdownTriggerText: {
    fontFamily: FontFamily.bold,
    fontSize: 13,
    lineHeight: 17,
    includeFontPadding: false,
    textAlignVertical: 'center',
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
    height: 48,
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
