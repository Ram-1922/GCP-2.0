import { useEffect, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { BlueGradientButton } from '@/components/ui/BlueGradientButton';
import { Icon3D } from '@/components/ui/Icon3D';
import { KeyboardModalShell } from '@/components/ui/KeyboardModalShell';
import { FontFamily, Radii, Spacing, getCategoryChipColors } from '@/constants/theme';
import { useTheme, useThemeMode } from '@/hooks/use-theme';
import { ChecklistItem, PRODUCT_CATEGORIES } from '@/types/checklist';
import { formatItemWeight } from '@/utils/checklist-helpers';

interface EditItemModalProps {
  item: ChecklistItem | null;
  onClose: () => void;
  onSave: (
    id: string,
    updates: {
      name: string;
      category: string;
      quantity: number;
      weight: string | null;
      weightKg: number | null;
      price?: number | null;
    }
  ) => void;
}

export function EditItemModal({ item, onClose, onSave }: EditItemModalProps) {
  const theme = useTheme();
  const { isDark } = useThemeMode();
  const [name, setName] = useState('');
  const [category, setCategory] = useState<string>(PRODUCT_CATEGORIES[0]);
  const [quantityText, setQuantityText] = useState('');
  const [weightText, setWeightText] = useState('');
  const [priceText, setPriceText] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (item) {
      setName(item.name);
      setCategory(item.category?.trim() || PRODUCT_CATEGORIES[0]);
      setQuantityText(String(item.quantity));
      setWeightText(formatItemWeight(item) ?? '');
      setPriceText(item.price !== null ? String(item.price) : '');
      setError(null);
    }
  }, [item]);

  if (!item) return null;

  const handleSave = () => {
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('Product name cannot be empty.');
      return;
    }

    const parsedQty = Number(quantityText.trim().replace(',', '.'));
    if (!Number.isFinite(parsedQty) || parsedQty <= 0) {
      setError('Quantity must be greater than 0.');
      return;
    }

    const trimmedWeight = weightText.trim();

    let nextPrice: number | null = item.price;
    if (item.isPurchased) {
      const trimmedPrice = priceText.trim();
      const parsedPrice = Number(trimmedPrice.replace(',', '.'));
      if (!trimmedPrice || !Number.isFinite(parsedPrice) || parsedPrice < 0) {
        setError('Please enter a valid price (0 or greater).');
        return;
      }
      nextPrice = Math.round(parsedPrice * 100) / 100;
    }

    onSave(item.id, {
      name: trimmedName,
      category,
      quantity: parsedQty,
      weight: trimmedWeight.length > 0 ? trimmedWeight : null,
      weightKg: null,
      price: nextPrice,
    });
    onClose();
  };

  return (
    <KeyboardModalShell
      visible={Boolean(item)}
      onClose={onClose}
      maxWidth={420}
      maxHeightRatio={0.9}
      cardStyle={styles.cardOverride}>
      <View style={styles.headerRow}>
              <View style={styles.titleRow}>
                <Icon3D name="edit" size="sm" tone="slate" />
                <Text style={[styles.title, { color: theme.text }]}>Edit Product</Text>
              </View>
              <Pressable onPress={onClose} style={({ pressed }) => [pressed && styles.pressed]}>
                <Icon3D name="close" size="sm" tone="stone" />
              </Pressable>
            </View>

            <ScrollView
              style={styles.scrollArea}
              nestedScrollEnabled
              showsVerticalScrollIndicator
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.scrollBody}>

            <View style={styles.fieldGroup}>
              <Text style={[styles.label, { color: theme.textSecondary }]}>Product Name</Text>
              <TextInput
                value={name}
                onChangeText={(value) => {
                  setName(value);
                  if (error) setError(null);
                }}
                placeholder="Product name"
                placeholderTextColor={theme.placeholder}
                autoFocus
                style={[
                  styles.input,
                  {
                    backgroundColor: theme.modalInputBg,
                    color: theme.text,
                    borderColor: theme.inputBorder,
                  },
                ]}
                accessibilityLabel="Edit product name"
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={[styles.label, { color: theme.textSecondary }]}>Category</Text>
              <View style={styles.categoryRow}>
                {PRODUCT_CATEGORIES.map((cat) => {
                  const isSelected = category === cat;
                  const catColors = getCategoryChipColors(cat, isDark);
                  return (
                    <Pressable
                      key={cat}
                      onPress={() => setCategory(cat)}
                      style={({ pressed }) => [
                        styles.categoryChip,
                        {
                          backgroundColor: isSelected ? theme.primary : catColors.bg,
                          borderColor: isSelected ? theme.deepSlate : catColors.border,
                        },
                        pressed && styles.pressed,
                      ]}>
                      <Text
                        style={[
                          styles.categoryChipText,
                          { color: isSelected ? theme.primaryText : catColors.text },
                        ]}>
                        {cat}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.rowFields}>
              <View style={[styles.fieldGroup, styles.qtyField]}>
                <Text style={[styles.label, { color: theme.textSecondary }]}>Quantity</Text>
                <TextInput
                  value={quantityText}
                  onChangeText={(value) => {
                    setQuantityText(value);
                    if (error) setError(null);
                  }}
                  placeholder="1"
                  placeholderTextColor={theme.placeholder}
                  keyboardType="decimal-pad"
                  style={[
                    styles.input,
                    {
                      backgroundColor: theme.modalInputBg,
                      color: theme.text,
                      borderColor: theme.inputBorder,
                    },
                  ]}
                  accessibilityLabel="Edit quantity"
                />
              </View>

              <View style={[styles.fieldGroup, styles.weightField]}>
                <Text style={[styles.label, { color: theme.textSecondary }]}>
                  Weight (Optional)
                </Text>
                <TextInput
                  value={weightText}
                  onChangeText={(value) => {
                    setWeightText(value);
                    if (error) setError(null);
                  }}
                  placeholder="e.g. 500 g, 2 kg, 1 L"
                  placeholderTextColor={theme.placeholder}
                  keyboardType="default"
                  autoCapitalize="none"
                  style={[
                    styles.input,
                    {
                      backgroundColor: theme.modalInputBg,
                      color: theme.text,
                      borderColor: theme.inputBorder,
                    },
                  ]}
                  accessibilityLabel="Edit weight with unit"
                />
              </View>
            </View>

            {item.isPurchased ? (
              <View style={styles.fieldGroup}>
                <Text style={[styles.label, { color: theme.textSecondary }]}>Purchase Price</Text>
                <TextInput
                  value={priceText}
                  onChangeText={(value) => {
                    setPriceText(value);
                    if (error) setError(null);
                  }}
                  placeholder="0.00"
                  placeholderTextColor={theme.placeholder}
                  keyboardType="decimal-pad"
                  style={[
                    styles.input,
                    {
                      backgroundColor: theme.modalInputBg,
                      color: theme.text,
                      borderColor: theme.inputBorder,
                    },
                  ]}
                  accessibilityLabel="Edit purchase price"
                />
              </View>
            ) : null}

            {error ? <Text style={[styles.errorText, { color: theme.danger }]}>{error}</Text> : null}

            <View style={styles.actionsRow}>
              <Pressable
                onPress={onClose}
                style={({ pressed }) => [
                  styles.button,
                  { backgroundColor: theme.lightBlue },
                  pressed && styles.pressed,
                ]}>
                <Text style={[styles.buttonText, { color: theme.deepSlate }]}>Cancel</Text>
              </Pressable>

              <BlueGradientButton
                onPress={handleSave}
                height={44}
                borderRadius={Radii.button}
                style={styles.saveBtn}>
                <Text style={[styles.buttonText, { color: theme.primaryText }]}>Save Changes</Text>
              </BlueGradientButton>
            </View>
      </ScrollView>
    </KeyboardModalShell>
  );
}

const styles = StyleSheet.create({
  cardOverride: {
    padding: Spacing.four,
    gap: Spacing.three,
  },
  scrollArea: {
    flexGrow: 0,
    flexShrink: 1,
  },
  scrollBody: {
    gap: Spacing.three,
    paddingBottom: 4,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  title: {
    fontFamily: FontFamily.bold,
    fontSize: 18,
  },
  rowFields: {
    flexDirection: 'row',
    gap: 10,
  },
  qtyField: {
    flex: 0.85,
  },
  weightField: {
    flex: 1.35,
  },
  fieldGroup: {
    gap: 6,
  },
  categoryRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  categoryChip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: Radii.chip,
    borderWidth: 1,
  },
  categoryChipText: {
    fontFamily: FontFamily.semibold,
    fontSize: 12,
  },
  label: {
    fontFamily: FontFamily.semibold,
    fontSize: 11,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  input: {
    height: 46,
    borderRadius: Radii.input,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontFamily: FontFamily.medium,
    fontSize: 14,
  },
  errorText: {
    fontFamily: FontFamily.semibold,
    fontSize: 13,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  button: {
    flex: 0.85,
    height: 44,
    borderRadius: Radii.button,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtn: {
    flex: 1.15,
  },
  buttonText: {
    fontFamily: FontFamily.bold,
    fontSize: 14,
  },
  pressed: {
    opacity: 0.78,
  },
});
