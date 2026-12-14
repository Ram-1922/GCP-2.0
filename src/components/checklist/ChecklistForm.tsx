import { type ComponentRef, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { BlueGradientButton } from '@/components/ui/BlueGradientButton';
import { GlassCard } from '@/components/ui/GlassCard';
import { Icon3D } from '@/components/ui/Icon3D';
import { FontFamily, Radii, Spacing, getCategoryChipColors } from '@/constants/theme';
import { useResponsive } from '@/hooks/use-responsive';
import { useTheme, useThemeMode } from '@/hooks/use-theme';
import { PRODUCT_CATEGORIES } from '@/types/checklist';

interface ChecklistFormProps {
  onAdd: (input: {
    name: string;
    quantity: number;
    weight: string | null;
    weightKg: number | null;
    category: string;
  }) => void;
}

export function ChecklistForm({ onAdd }: ChecklistFormProps) {
  const theme = useTheme();
  const { isDark } = useThemeMode();
  const { isCompact, cardPadding } = useResponsive();
  const [name, setName] = useState('');
  const [quantityText, setQuantityText] = useState('');
  const [weightText, setWeightText] = useState('');
  const [category, setCategory] = useState<string>(PRODUCT_CATEGORIES[0]);
  const [error, setError] = useState<string | null>(null);
  const quantityInputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const weightInputRef = useRef<ComponentRef<typeof TextInput>>(null);

  const handleSubmit = () => {
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('Please enter a product name.');
      return;
    }

    const rawQty = quantityText.trim();
    const parsedQty = rawQty === '' ? 1 : Number(rawQty.replace(',', '.'));
    if (!Number.isFinite(parsedQty) || parsedQty <= 0) {
      setError('Quantity must be a number greater than 0.');
      return;
    }

    const trimmedWeight = weightText.trim();

    onAdd({
      name: trimmedName,
      quantity: parsedQty,
      weight: trimmedWeight.length > 0 ? trimmedWeight : null,
      weightKg: null,
      category,
    });
    setName('');
    setQuantityText('');
    setWeightText('');
    setError(null);
  };

  return (
    <GlassCard
      style={[
        styles.container,
        {
          paddingVertical: cardPadding,
          paddingHorizontal: cardPadding,
        },
      ]}>
      <View style={styles.headerRow}>
        <Icon3D name="basket" size="sm" tone="terracotta" />
        <Text style={[styles.sectionTitle, { color: theme.text }]}>Add Product to Basket</Text>
      </View>

      <View style={styles.fieldGroup}>
        <Text style={[styles.label, { color: theme.textSecondary }]}>Product Name</Text>
        <TextInput
          value={name}
          onChangeText={(value) => {
            setName(value);
            if (error) setError(null);
          }}
          placeholder="e.g., Basmati Rice, Fresh Tomatoes, Milk"
          placeholderTextColor={theme.placeholder}
          returnKeyType="next"
          onSubmitEditing={() => quantityInputRef.current?.focus()}
          style={[
            styles.input,
            {
              backgroundColor: theme.inputBg,
              color: theme.text,
              borderColor: theme.inputBorder,
            },
          ]}
          accessibilityLabel="Product name"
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
                ]}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
                accessibilityLabel={`Category ${cat}`}>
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

      <View style={[styles.bottomRow, isCompact && styles.bottomRowCompact]}>
        <View style={[styles.qtyWeightRow, !isCompact && styles.qtyWeightRowWide]}>
          <View style={styles.qtyFieldGroup}>
            <Text style={[styles.label, { color: theme.textSecondary }]}>Quantity</Text>
            <TextInput
              ref={quantityInputRef}
              value={quantityText}
              onChangeText={(value) => {
                setQuantityText(value);
                if (error) setError(null);
              }}
              placeholder="1"
              placeholderTextColor={theme.placeholder}
              keyboardType="decimal-pad"
              returnKeyType="next"
              onSubmitEditing={() => weightInputRef.current?.focus()}
              style={[
                styles.input,
                {
                  backgroundColor: theme.inputBg,
                  color: theme.text,
                  borderColor: theme.inputBorder,
                },
              ]}
              accessibilityLabel="Quantity"
            />
          </View>

          <View style={styles.weightFieldGroup}>
            <Text style={[styles.label, { color: theme.textSecondary }]}>Weight (Optional)</Text>
            <TextInput
              ref={weightInputRef}
              value={weightText}
              onChangeText={(value) => {
                setWeightText(value);
                if (error) setError(null);
              }}
              placeholder="e.g. 500 g, 2 kg"
              placeholderTextColor={theme.placeholder}
              keyboardType="default"
              autoCapitalize="none"
              returnKeyType="done"
              onSubmitEditing={handleSubmit}
              style={[
                styles.input,
                {
                  backgroundColor: theme.inputBg,
                  color: theme.text,
                  borderColor: theme.inputBorder,
                },
              ]}
              accessibilityLabel="Weight with unit, optional"
            />
          </View>
        </View>

        <BlueGradientButton
          onPress={handleSubmit}
          height={46}
          borderRadius={Radii.button}
          style={[styles.addButton, isCompact && styles.addButtonCompact]}
          accessibilityRole="button"
          accessibilityLabel="Add product to checklist">
          <Icon3D name="plus" size="xs" tone="espresso" />
          <Text style={[styles.addButtonText, { color: theme.primaryText }]}>Add Item</Text>
        </BlueGradientButton>
      </View>

      {error ? (
        <Text style={[styles.errorText, { color: theme.dangerText }]} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: Radii.card,
    borderWidth: 1,
    padding: Spacing.three + 4,
    gap: 14,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  sectionTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 16.5,
    includeFontPadding: false,
  },
  fieldGroup: {
    gap: 7,
  },
  categoryRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  categoryChip: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: Radii.chip,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  categoryChipText: {
    fontFamily: FontFamily.semibold,
    fontSize: 13,
    includeFontPadding: false,
  },
  qtyWeightRow: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
  },
  qtyWeightRowWide: {
    flex: 1,
    width: undefined,
  },
  qtyFieldGroup: {
    flex: 0.8,
    gap: 7,
  },
  weightFieldGroup: {
    flex: 1.4,
    gap: 7,
  },
  label: {
    fontFamily: FontFamily.semibold,
    fontSize: 11,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  input: {
    height: 46,
    borderRadius: Radii.input,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontFamily: FontFamily.medium,
    fontSize: 14,
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 10,
  },
  bottomRowCompact: {
    flexDirection: 'column',
    alignItems: 'stretch',
    gap: 12,
  },
  addButton: {
    height: 46,
    paddingHorizontal: 14,
    borderRadius: Radii.button,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minWidth: 106,
  },
  addButtonCompact: {
    width: '100%',
  },
  addButtonText: {
    fontFamily: FontFamily.bold,
    fontSize: 15,
    includeFontPadding: false,
    textAlignVertical: 'center',
  },
  pressed: {
    opacity: 0.8,
  },
  errorText: {
    fontFamily: FontFamily.semibold,
    fontSize: 13,
  },
});
