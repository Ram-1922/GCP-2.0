import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon3D } from '@/components/ui/Icon3D';
import { FontFamily, IosShadow, Radii, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { type ThemePreference, useThemeMode } from '@/context/ThemeContext';
import { useTheme } from '@/hooks/use-theme';

const THEME_OPTIONS: readonly {
  value: ThemePreference;
  label: string;
  description: string;
}[] = [
  {
    value: 'system',
    label: 'System Default',
    description: 'Matches your device light or dark mode automatically',
  },
  {
    value: 'light',
    label: 'Light (Sky Blue × Mist × Sage)',
    description: 'Cloud mist surfaces with white cards, soft sky blue & sage accents',
  },
  {
    value: 'dark',
    label: 'Dark (Deep Slate)',
    description: 'Deep slate night surfaces with soft sky blue & sage accents',
  },
];

export function SettingsModal() {
  const theme = useTheme();
  const { preference, resolvedTheme, setPreference } = useThemeMode();
  const { user, activeMenuModal, closeMenuModal } = useAuth();

  const visible = activeMenuModal === 'settings' && Boolean(user);

  if (!user) return null;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={closeMenuModal}>
      <View style={[styles.backdrop, { backgroundColor: theme.modalBackdrop }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={closeMenuModal} />
        <View
          style={[
            styles.card,
            IosShadow,
            { backgroundColor: theme.cardSolid, borderColor: theme.border },
          ]}>
          <View style={styles.header}>
            <View style={styles.titleRow}>
              <Icon3D name="settings" size="sm" tone="stone" />
              <Text style={[styles.title, { color: theme.text }]}>Settings</Text>
            </View>
            <Pressable
              onPress={closeMenuModal}
              style={({ pressed }) => [pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel="Close settings">
              <Icon3D name="close" size="sm" tone="stone" />
            </Pressable>
          </View>

          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionTitle, { color: theme.text }]}>Appearance</Text>
              <View style={[styles.modePill, { backgroundColor: theme.lightBlue }]}>
                <Text style={[styles.modePillText, { color: theme.deepSlate }]}>
                  Active: {resolvedTheme === 'dark' ? 'Dark' : 'Light'}
                </Text>
              </View>
            </View>

            <View style={styles.optionsList}>
              {THEME_OPTIONS.map((option) => {
                const selected = preference === option.value;
                return (
                  <Pressable
                    key={option.value}
                    onPress={() => setPreference(option.value)}
                    style={({ pressed }) => [
                      styles.optionRow,
                      {
                        backgroundColor: selected ? theme.backgroundSelected : theme.modalInputBg,
                        borderColor: selected ? theme.primary : theme.border,
                      },
                      pressed && styles.pressed,
                    ]}
                    accessibilityRole="radio"
                    accessibilityState={{ selected }}>
                    <View style={styles.optionTextCol}>
                      <Text style={[styles.optionLabel, { color: theme.text }]}>
                        {option.label}
                      </Text>
                      <Text style={[styles.optionDesc, { color: theme.textSecondary }]}>
                        {option.description}
                      </Text>
                    </View>

                    <View
                      style={[
                        styles.radioOuter,
                        {
                          borderColor: selected ? theme.primary : theme.border,
                        },
                      ]}>
                      {selected ? (
                        <View
                          style={[
                            styles.radioInner,
                            { backgroundColor: theme.primary },
                          ]}
                        />
                      ) : null}
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.three,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    borderRadius: Radii.modal,
    borderWidth: 1,
    padding: Spacing.three,
    gap: 16,
  },
  header: {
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
    fontFamily: FontFamily.extrabold,
    fontSize: 19,
  },
  section: {
    gap: 10,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 14,
  },
  modePill: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
  },
  modePillText: {
    fontFamily: FontFamily.bold,
    fontSize: 11,
  },
  optionsList: {
    gap: 8,
  },
  optionRow: {
    borderRadius: Radii.inner,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  optionTextCol: {
    flex: 1,
    gap: 2,
  },
  optionLabel: {
    fontFamily: FontFamily.bold,
    fontSize: 13.5,
  },
  optionDesc: {
    fontFamily: FontFamily.regular,
    fontSize: 11.5,
  },
  radioOuter: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  pressed: {
    opacity: 0.82,
  },
});
