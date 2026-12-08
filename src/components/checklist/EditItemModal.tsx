import { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { BlueGradientButton } from '@/components/ui/BlueGradientButton';
import { Icon3D } from '@/components/ui/Icon3D';
import { FontFamily, IosShadow, Radii, Spacing } from '@/constants/theme';
import { useKeyboardInset } from '@/hooks/use-keyboard-inset';
import { useTheme } from '@/hooks/use-theme';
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
  const keyboardHeight = useKeyboardInset();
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
    <Modal visible={Boolean(item)} transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={[
          styles.backdrop,
          Platform.OS === 'android' && keyboardHeight > 0 ? { paddingBottom: keyboardHeight } : null,
        ]}>
        <View style={styles.backdropDismiss}>
          <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
          <View
            style={[
              styles.card,
              IosShadow,
              {
                backgroundColor: theme.cardSolid,
                borderColor: theme.border,
              },
            ]}>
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
                placeholderTextColor={theme.textSecondary}
                autoFocus
                style={[
                  styles.input,
                  {
                    backgroundColor: theme.inputBg,
                    color: theme.text,
                    borderColor: theme.border,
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
                  return (
                    <Pressable
                      key={cat}
                      onPress={() => setCategory(cat)}
                      style={({ pressed }) => [
                        styles.categoryChip,
                        {
                          backgroundColor: isSelected ? theme.secondaryBg : theme.backgroundElement,
                          borderColor: isSelected ? theme.secondaryBorder : 'transparent',
                        },
                        pressed && styles.pressed,
                      ]}>
                      <Text
                        style={[
                          styles.categoryChipText,
                          { color: isSelected ? theme.secondary : theme.textSecondary },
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
                  placeholderTextColor={theme.textSecondary}
                  keyboardType="decimal-pad"
                  style={[
                    styles.input,
                    {
                      backgroundColor: theme.inputBg,
                      color: theme.text,
                      borderColor: theme.border,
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
                  placeholderTextColor={theme.textSecondary}
                  keyboardType="default"
                  autoCapitalize="none"
                  style={[
                    styles.input,
                    {
                      backgroundColor: theme.inputBg,
                      color: theme.text,
                      borderColor: theme.border,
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
                  placeholderTextColor={theme.textSecondary}
                  keyboardType="decimal-pad"
                  style={[
                    styles.input,
                    {
                      backgroundColor: theme.inputBg,
                      color: theme.text,
                      borderColor: theme.border,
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
                  { backgroundColor: theme.backgroundElement },
                  pressed && styles.pressed,
                ]}>
                <Text style={[styles.buttonText, { color: theme.text }]}>Cancel</Text>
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
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(20, 15, 10, 0.5)',
  },
  backdropDismiss: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.three,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    maxHeight: '90%',
    borderRadius: Radii.modal,
    borderWidth: 1,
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
