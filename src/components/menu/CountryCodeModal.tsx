import { Image } from 'expo-image';
import { useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { FontFamily, Radii, Spacing } from '@/constants/theme';
import { useKeyboardInset } from '@/hooks/use-keyboard-inset';
import { useTheme } from '@/hooks/use-theme';

const CLOSE_ICON = require('@/assets/images/icons/close.png');

export interface CountryOption {
  code: string;
  name: string;
  flag: string;
}

export const COUNTRY_CODES: readonly CountryOption[] = [
  { code: '+91', name: 'India', flag: '🇮🇳' },
  { code: '+1', name: 'United States / Canada', flag: '🇺🇸' },
  { code: '+44', name: 'United Kingdom', flag: '🇬🇧' },
  { code: '+971', name: 'United Arab Emirates', flag: '🇦🇪' },
  { code: '+65', name: 'Singapore', flag: '🇸🇬' },
  { code: '+60', name: 'Malaysia', flag: '🇲🇾' },
  { code: '+966', name: 'Saudi Arabia', flag: '🇸🇦' },
  { code: '+61', name: 'Australia', flag: '🇦🇺' },
  { code: '+94', name: 'Sri Lanka', flag: '🇱🇰' },
  { code: '+880', name: 'Bangladesh', flag: '🇧🇩' },
  { code: '+977', name: 'Nepal', flag: '🇳🇵' },
  { code: '+49', name: 'Germany', flag: '🇩🇪' },
  { code: '+33', name: 'France', flag: '🇫🇷' },
  { code: '+81', name: 'Japan', flag: '🇯🇵' },
] as const;

export function getCountryFlag(code: string): string {
  const normalized = code.trim();
  const match = COUNTRY_CODES.find((item) => item.code === normalized);
  return match ? match.flag : '🌐';
}

interface CountryCodeModalProps {
  visible: boolean;
  selectedCode: string;
  onSelect: (code: string) => void;
  onClose: () => void;
}

export function CountryCodeModal({
  visible,
  selectedCode,
  onSelect,
  onClose,
}: CountryCodeModalProps) {
  const theme = useTheme();
  const keyboardHeight = useKeyboardInset();
  const [customCode, setCustomCode] = useState('');

  const handleApplyCustom = () => {
    const digits = customCode.replace(/\D/g, '');
    if (!digits) return;
    onSelect(`+${digits}`);
    setCustomCode('');
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={[
          styles.backdrop,
          Platform.OS === 'android' && keyboardHeight > 0
            ? { paddingBottom: keyboardHeight + Spacing.two }
            : null,
        ]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={[styles.card, { backgroundColor: theme.cardSolid, borderColor: theme.border }]}>
          <View style={styles.header}>
            <Text style={[styles.title, { color: theme.text }]}>Select Country Code</Text>
            <Pressable
              onPress={onClose}
              style={[styles.closeBtn, { backgroundColor: theme.backgroundElement }]}
              accessibilityRole="button"
              accessibilityLabel="Close country code picker">
              <Image
                source={CLOSE_ICON}
                contentFit="contain"
                tintColor={theme.text}
                style={{ width: 15, height: 15 }}
              />
            </Pressable>
          </View>

          <View style={styles.customRow}>
            <TextInput
              value={customCode}
              onChangeText={setCustomCode}
              placeholder="Custom code (e.g. +49)"
              placeholderTextColor={theme.textSecondary}
              keyboardType="phone-pad"
              style={[
                styles.customInput,
                {
                  backgroundColor: theme.inputBg,
                  color: theme.text,
                  borderColor: theme.border,
                },
              ]}
            />
            <Pressable
              onPress={handleApplyCustom}
              style={({ pressed }) => [
                styles.customBtn,
                { backgroundColor: theme.primary },
                pressed && styles.pressed,
              ]}>
              <Text style={[styles.customBtnText, { color: theme.primaryText }]}>Use</Text>
            </Pressable>
          </View>

          <FlatList
            data={COUNTRY_CODES}
            keyboardShouldPersistTaps="handled"
            keyExtractor={(item) => item.code}
            style={styles.list}
            ItemSeparatorComponent={() => (
              <View style={[styles.sep, { backgroundColor: theme.border }]} />
            )}
            renderItem={({ item }) => {
              const isSelected = item.code === selectedCode;
              return (
                <Pressable
                  onPress={() => {
                    onSelect(item.code);
                    onClose();
                  }}
                  style={({ pressed }) => [
                    styles.row,
                    isSelected && { backgroundColor: theme.primaryBg },
                    pressed && styles.pressed,
                  ]}>
                  <Text style={styles.flag}>{item.flag}</Text>
                  <Text style={[styles.countryName, { color: theme.text }]} numberOfLines={1}>
                    {item.name}
                  </Text>
                  <Text
                    style={[
                      styles.codeText,
                      { color: isSelected ? theme.primary : theme.textSecondary },
                    ]}>
                    {item.code}
                  </Text>
                </Pressable>
              );
            }}
          />
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.three,
  },
  card: {
    width: '100%',
    maxWidth: 400,
    maxHeight: '78%',
    borderRadius: Radii.modal,
    borderWidth: 1,
    padding: Spacing.three,
    gap: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    fontFamily: FontFamily.extrabold,
    fontSize: 17,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: Radii.chip,
    alignItems: 'center',
    justifyContent: 'center',
  },
  customRow: {
    flexDirection: 'row',
    gap: 8,
  },
  customInput: {
    flex: 1,
    height: 42,
    borderRadius: Radii.input,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontFamily: FontFamily.medium,
    fontSize: 14,
  },
  customBtn: {
    height: 42,
    paddingHorizontal: 16,
    borderRadius: Radii.button,
    alignItems: 'center',
    justifyContent: 'center',
  },
  customBtnText: {
    fontFamily: FontFamily.bold,
    fontSize: 13,
  },
  list: {
    maxHeight: 340,
  },
  sep: {
    height: StyleSheet.hairlineWidth,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 11,
    paddingHorizontal: 10,
    borderRadius: Radii.inner,
  },
  flag: {
    fontSize: 18,
  },
  countryName: {
    flex: 1,
    fontFamily: FontFamily.semibold,
    fontSize: 14,
  },
  codeText: {
    fontFamily: FontFamily.bold,
    fontSize: 14,
  },
  pressed: {
    opacity: 0.78,
  },
});
