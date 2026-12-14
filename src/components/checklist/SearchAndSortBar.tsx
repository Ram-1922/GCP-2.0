import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { Icon3D } from '@/components/ui/Icon3D';
import { FontFamily, IosShadow, Radii, Spacing } from '@/constants/theme';
import { useResponsive } from '@/hooks/use-responsive';
import { useTheme } from '@/hooks/use-theme';
import {
  CategoryFilter,
  PRODUCT_CATEGORIES,
  SORT_OPTIONS,
  SortOption,
  StatusFilter,
} from '@/types/checklist';

interface SearchAndSortBarProps {
  searchQuery: string;
  onSearchChange: (query: string) => void;
  sortOption: SortOption;
  onSortChange: (sort: SortOption) => void;
  statusFilter: StatusFilter;
  onStatusFilterChange: (filter: StatusFilter) => void;
  categoryFilter: CategoryFilter;
  onCategoryFilterChange: (category: CategoryFilter) => void;
  counts: {
    all: number;
    pending: number;
    purchased: number;
  };
}

export function SearchAndSortBar({
  searchQuery,
  onSearchChange,
  sortOption,
  onSortChange,
  statusFilter,
  onStatusFilterChange,
  categoryFilter,
  onCategoryFilterChange,
  counts,
}: SearchAndSortBarProps) {
  const theme = useTheme();
  const { isNarrow, isTablet, horizontalPadding } = useResponsive();
  const [sortModalVisible, setSortModalVisible] = useState(false);
  const [filterModalVisible, setFilterModalVisible] = useState(false);

  const activeSortLabel =
    SORT_OPTIONS.find((opt) => opt.value === sortOption)?.label ?? 'Newest First';

  const filterChips: { key: StatusFilter; label: string }[] = [
    { key: 'all', label: `All (${counts.all})` },
    { key: 'pending', label: `Pending (${counts.pending})` },
    { key: 'purchased', label: `Purchased (${counts.purchased})` },
  ];

  const categoryChoices: { key: CategoryFilter; label: string }[] = [
    { key: 'all', label: 'All Categories' },
    ...PRODUCT_CATEGORIES.map((c) => ({ key: c as CategoryFilter, label: c })),
  ];

  return (
    <View style={styles.wrapper}>
      <View style={styles.searchSortRow}>
        <View
          style={[
            styles.searchBox,
            {
              backgroundColor: theme.inputBg,
              borderColor: theme.inputBorder,
            },
          ]}>
          <Icon3D name="search" size="xs" tone="stone" />
          <TextInput
            value={searchQuery}
            onChangeText={onSearchChange}
            placeholder="Search products..."
            placeholderTextColor={theme.placeholder}
            returnKeyType="search"
            style={[styles.searchInput, { color: theme.text }]}
            accessibilityLabel="Search products"
          />
          {searchQuery.length > 0 ? (
            <Pressable
              onPress={() => onSearchChange('')}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Clear search">
              <Icon3D name="close" size="xs" tone="stone" />
            </Pressable>
          ) : null}
        </View>

        <Pressable
          onPress={() => setFilterModalVisible(true)}
          style={({ pressed }) => [
            styles.controlButton,
            {
              backgroundColor: categoryFilter !== 'all' ? theme.primary : theme.cardSolid,
              borderColor: categoryFilter !== 'all' ? theme.deepSlate : theme.border,
            },
            pressed && styles.pressed,
          ]}
          accessibilityRole="button"
          accessibilityLabel={`Filter by category, currently ${categoryFilter === 'all' ? 'All' : categoryFilter}`}>
          <Icon3D
            name="filter"
            size="xs"
            tone={categoryFilter !== 'all' ? 'espresso' : 'slate'}
          />
          {!isNarrow ? (
            <Text
              style={[
                styles.controlButtonText,
                { color: categoryFilter !== 'all' ? theme.primaryText : theme.text },
              ]}
              numberOfLines={1}>
              Filter
            </Text>
          ) : null}
        </Pressable>

        <Pressable
          onPress={() => setSortModalVisible(true)}
          style={({ pressed }) => [
            styles.controlButton,
            {
              backgroundColor: theme.cardSolid,
              borderColor: theme.border,
            },
            pressed && styles.pressed,
          ]}
          accessibilityRole="button"
          accessibilityLabel={`Sort options, currently ${activeSortLabel}`}>
          <Icon3D name="sort" size="xs" tone="terracotta" />
          {!isNarrow ? (
            <Text style={[styles.controlButtonText, { color: theme.text }]} numberOfLines={1}>
              Sort
            </Text>
          ) : null}
        </Pressable>
      </View>

      <View style={styles.filterRow}>
        <View style={styles.chipsRow}>
          {filterChips.map((chip) => {
            const isActive = statusFilter === chip.key;
            return (
              <Pressable
                key={chip.key}
                onPress={() => onStatusFilterChange(chip.key)}
                style={({ pressed }) => [
                  styles.filterChip,
                  {
                    backgroundColor: isActive ? theme.primary : theme.pendingBg,
                    borderColor: isActive ? theme.deepSlate : theme.border,
                  },
                  pressed && styles.pressed,
                ]}
                accessibilityRole="button"
                accessibilityState={{ selected: isActive }}>
                <Text
                  style={[
                    styles.filterChipText,
                    { color: isActive ? theme.primaryText : theme.textSecondary },
                  ]}>
                  {chip.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.activeHintsRow}>
          {categoryFilter !== 'all' ? (
            <Pressable
              onPress={() => onCategoryFilterChange('all')}
              style={[styles.activeCatPill, { backgroundColor: theme.accentBg }]}>
              <Text style={[styles.activeCatText, { color: theme.accent }]}>
                {categoryFilter} ✕
              </Text>
            </Pressable>
          ) : null}
          <Text style={[styles.activeSortHint, { color: theme.textSecondary }]} numberOfLines={1}>
            {activeSortLabel}
          </Text>
        </View>
      </View>

      {/* Category Filter Modal */}
      <Modal
        visible={filterModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setFilterModalVisible(false)}>
        <View style={[styles.modalBackdrop, { backgroundColor: theme.modalBackdrop }]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setFilterModalVisible(false)} />
          <View
            style={[
              styles.modalCard,
              IosShadow,
              {
                backgroundColor: theme.cardSolid,
                borderColor: theme.border,
              },
            ]}>
            <View style={styles.modalHeader}>
              <View style={styles.modalTitleRow}>
                <Icon3D name="filter" size="sm" tone="plum" />
                <Text style={[styles.modalTitle, { color: theme.text }]}>Filter by Category</Text>
              </View>
              <Pressable
                onPress={() => setFilterModalVisible(false)}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Close category filter">
                <Icon3D name="close" size="sm" tone="stone" />
              </Pressable>
            </View>

            <ScrollView
              style={styles.sortScroll}
              contentContainerStyle={styles.sortList}
              nestedScrollEnabled
              showsVerticalScrollIndicator>
              {categoryChoices.map((choice) => {
                const isSelected = choice.key === categoryFilter;
                return (
                  <Pressable
                    key={choice.key}
                    onPress={() => {
                      onCategoryFilterChange(choice.key);
                      setFilterModalVisible(false);
                    }}
                    style={({ pressed }) => [
                      styles.sortRow,
                      {
                        backgroundColor: isSelected ? theme.accentBg : 'transparent',
                      },
                      pressed && styles.pressed,
                    ]}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: isSelected }}>
                    <Text
                      style={[
                        styles.sortRowLabel,
                        {
                          color: isSelected ? theme.accent : theme.text,
                          fontFamily: isSelected ? FontFamily.bold : FontFamily.medium,
                        },
                      ]}>
                      {choice.label}
                    </Text>
                    {isSelected ? <Icon3D name="check" size="xs" tone="plum" /> : null}
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Sort Options Modal */}
      <Modal
        visible={sortModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setSortModalVisible(false)}>
        <View style={[styles.modalBackdrop, { backgroundColor: theme.modalBackdrop }]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setSortModalVisible(false)} />
          <View
            style={[
              styles.modalCard,
              IosShadow,
              {
                backgroundColor: theme.cardSolid,
                borderColor: theme.border,
              },
            ]}>
            <View style={styles.modalHeader}>
              <View style={styles.modalTitleRow}>
                <Icon3D name="sort" size="sm" tone="terracotta" />
                <Text style={[styles.modalTitle, { color: theme.text }]}>Sort Checklist By</Text>
              </View>
              <Pressable
                onPress={() => setSortModalVisible(false)}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Close sort options">
                <Icon3D name="close" size="sm" tone="stone" />
              </Pressable>
            </View>

            <ScrollView
              style={styles.sortScroll}
              contentContainerStyle={styles.sortList}
              nestedScrollEnabled
              showsVerticalScrollIndicator>
              {SORT_OPTIONS.map((option) => {
                const isSelected = option.value === sortOption;
                return (
                  <Pressable
                    key={option.value}
                    onPress={() => {
                      onSortChange(option.value);
                      setSortModalVisible(false);
                    }}
                    style={({ pressed }) => [
                      styles.sortRow,
                      {
                        backgroundColor: isSelected ? theme.primaryBg : 'transparent',
                      },
                      pressed && styles.pressed,
                    ]}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: isSelected }}>
                    <Text
                      style={[
                        styles.sortRowLabel,
                        {
                          color: isSelected ? theme.primary : theme.text,
                          fontFamily: isSelected ? FontFamily.bold : FontFamily.medium,
                        },
                      ]}>
                      {option.label}
                    </Text>
                    {isSelected ? <Icon3D name="check" size="xs" tone="terracotta" /> : null}
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: 10,
  },
  searchSortRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  searchBox: {
    flex: 1,
    height: 44,
    borderRadius: Radii.input,
    borderWidth: 1,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontFamily: FontFamily.medium,
    fontSize: 14,
    height: '100%',
  },
  controlButton: {
    height: 44,
    paddingHorizontal: 10,
    borderRadius: Radii.button,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  controlButtonText: {
    fontFamily: FontFamily.semibold,
    fontSize: 13,
  },
  filterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  chipsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  filterChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radii.chip,
    borderWidth: 1,
  },
  filterChipText: {
    fontFamily: FontFamily.semibold,
    fontSize: 12,
  },
  activeHintsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  activeCatPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radii.badge,
  },
  activeCatText: {
    fontFamily: FontFamily.bold,
    fontSize: 11,
  },
  activeSortHint: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
  },
  pressed: {
    opacity: 0.75,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(23, 43, 58, 0.36)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.four,
  },
  modalCard: {
    width: '100%',
    maxWidth: 380,
    maxHeight: '78%',
    borderRadius: Radii.modal,
    borderWidth: 1,
    padding: Spacing.three + 2,
    gap: Spacing.two,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: Spacing.one,
  },
  modalTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  modalTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 17,
  },
  sortScroll: {
    flexGrow: 0,
    flexShrink: 1,
  },
  sortList: {
    gap: 4,
  },
  sortRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: Radii.inner,
  },
  sortRowLabel: {
    fontSize: 15,
  },
});
