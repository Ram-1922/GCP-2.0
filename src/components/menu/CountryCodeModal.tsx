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
  minDigits: number;
  maxDigits: number;
  sample: string;
}

export const COUNTRY_CODES: readonly CountryOption[] = [
  { code: '+91', name: 'India', flag: '🇮🇳', minDigits: 10, maxDigits: 10, sample: '9876543210' },
  { code: '+1', name: 'United States / Canada', flag: '🇺🇸', minDigits: 10, maxDigits: 10, sample: '2025550143' },
  { code: '+44', name: 'United Kingdom', flag: '🇬🇧', minDigits: 10, maxDigits: 10, sample: '7911123456' },
  { code: '+971', name: 'United Arab Emirates', flag: '🇦🇪', minDigits: 9, maxDigits: 9, sample: '501234567' },
  { code: '+65', name: 'Singapore', flag: '🇸🇬', minDigits: 8, maxDigits: 8, sample: '81234567' },
  { code: '+60', name: 'Malaysia', flag: '🇲🇾', minDigits: 9, maxDigits: 10, sample: '123456789' },
  { code: '+966', name: 'Saudi Arabia', flag: '🇸🇦', minDigits: 9, maxDigits: 9, sample: '501234567' },
  { code: '+61', name: 'Australia', flag: '🇦🇺', minDigits: 9, maxDigits: 9, sample: '412345678' },
  { code: '+94', name: 'Sri Lanka', flag: '🇱🇰', minDigits: 9, maxDigits: 9, sample: '712345678' },
  { code: '+880', name: 'Bangladesh', flag: '🇧🇩', minDigits: 10, maxDigits: 10, sample: '1712345678' },
  { code: '+977', name: 'Nepal', flag: '🇳🇵', minDigits: 10, maxDigits: 10, sample: '9841234567' },
  { code: '+49', name: 'Germany', flag: '🇩🇪', minDigits: 10, maxDigits: 11, sample: '15123456789' },
  { code: '+33', name: 'France', flag: '🇫🇷', minDigits: 9, maxDigits: 9, sample: '612345678' },
  { code: '+81', name: 'Japan', flag: '🇯🇵', minDigits: 10, maxDigits: 10, sample: '9012345678' },
] as const;

export interface PhoneDigitRule {
  code: string;
  countryName: string;
  minDigits: number;
  maxDigits: number;
  placeholder: string;
  label: string;
}

export function normalizeCountryCodeValue(code: string): string {
  const digits = code.replace(/\D/g, '');
  return digits ? `+${digits}` : '+91';
}

export function getPhoneDigitRule(code: string): PhoneDigitRule {
  const normalized = normalizeCountryCodeValue(code);
  const match = COUNTRY_CODES.find((item) => item.code === normalized);
  if (match) {
    const label =
      match.minDigits === match.maxDigits
        ? `${match.minDigits} digits`
        : `${match.minDigits}–${match.maxDigits} digits`;
    return {
      code: match.code,
      countryName: match.name,
      minDigits: match.minDigits,
      maxDigits: match.maxDigits,
      placeholder: match.sample,
      label,
    };
  }
  return {
    code: normalized,
    countryName: normalized,
    minDigits: 7,
    maxDigits: 15,
    placeholder: 'Phone digits only',
    label: '7–15 digits',
  };
}

export function sanitizePhoneDigits(raw: string, countryCode: string): string {
  const rule = getPhoneDigitRule(countryCode);
  return raw.replace(/\D/g, '').slice(0, rule.maxDigits);
}

export function validatePhoneDigits(
  raw: string,
  countryCode: string
): { valid: boolean; digits: string; error?: string } {
  const rule = getPhoneDigitRule(countryCode);
  const digits = raw.replace(/\D/g, '');

  if (!digits) {
    return {
      valid: false,
      digits,
      error: `Please enter a ${rule.label} phone number for ${rule.countryName} (${rule.code}).`,
    };
  }

  if (digits.length < rule.minDigits || digits.length > rule.maxDigits) {
    const requirement =
      rule.minDigits === rule.maxDigits
        ? `exactly ${rule.minDigits} digits`
        : `${rule.minDigits} to ${rule.maxDigits} digits`;
    return {
      valid: false,
      digits,
      error: `Phone number for ${rule.countryName} (${rule.code}) must be ${requirement}.`,
    };
  }

  return { valid: true, digits };
}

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
    const digits = customCode.replace(/\D/g, '').slice(0, 4);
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
              onChangeText={(v) => setCustomCode(v.replace(/[^\d+]/g, ''))}
              placeholder="Custom code (e.g. +49)"
              placeholderTextColor={theme.textSecondary}
              keyboardType="phone-pad"
              maxLength={5}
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
              const digitsLabel =
                item.minDigits === item.maxDigits
                  ? `${item.minDigits} digits`
                  : `${item.minDigits}–${item.maxDigits} digits`;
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
                  <View style={styles.countryInfo}>
                    <Text style={[styles.countryName, { color: theme.text }]} numberOfLines={1}>
                      {item.name}
                    </Text>
                    <Text style={[styles.digitHint, { color: theme.textSecondary }]}>
                      {digitsLabel}
                    </Text>
                  </View>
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
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: Radii.inner,
  },
  flag: {
    fontSize: 18,
  },
  countryInfo: {
    flex: 1,
    gap: 1,
  },
  countryName: {
    fontFamily: FontFamily.semibold,
    fontSize: 14,
  },
  digitHint: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
  },
  codeText: {
    fontFamily: FontFamily.bold,
    fontSize: 14,
  },
  pressed: {
    opacity: 0.78,
  },
});
