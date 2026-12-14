import { type ComponentRef, useRef, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  TextInput,
  type TextInputKeyPressEvent,
  View,
} from 'react-native';

import { FontFamily, Radii } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

interface OtpCodeInputProps {
  value: string;
  onChangeText: (code: string) => void;
  length?: number;
  editable?: boolean;
  hasError?: boolean;
}

export function OtpCodeInput({
  value,
  onChangeText,
  length = 6,
  editable = true,
  hasError = false,
}: OtpCodeInputProps) {
  const theme = useTheme();
  const inputRefs = useRef<(ComponentRef<typeof TextInput> | null)[]>([]);
  const [focusedIndex, setFocusedIndex] = useState<number | null>(null);

  const normalizedDigits = value.replace(/\D/g, '').slice(0, length);

  const getBoxes = (): string[] => {
    const boxes: string[] = [];
    for (let i = 0; i < length; i++) {
      boxes.push(normalizedDigits[i] ?? '');
    }
    return boxes;
  };

  const boxes = getBoxes();

  const focusBox = (index: number) => {
    const bounded = Math.max(0, Math.min(length - 1, index));
    inputRefs.current[bounded]?.focus();
  };

  const handleBoxChange = (index: number, raw: string) => {
    const cleaned = raw.replace(/\D/g, '');
    const current = getBoxes();

    if (cleaned.length > 1) {
      // Handle paste / SMS autofill / fast typing across boxes
      if (cleaned.length >= length) {
        const nextCode = cleaned.slice(0, length);
        onChangeText(nextCode);
        focusBox(length - 1);
        return;
      }

      const prevDigit = current[index];
      if (cleaned.length === 2 && prevDigit && cleaned.startsWith(prevDigit)) {
        // User typed a new digit after the existing digit in the same box
        current[index] = cleaned[1];
        onChangeText(current.join('').slice(0, length));
        if (index < length - 1) {
          focusBox(index + 1);
        }
        return;
      }

      // Spread pasted chunk starting from this box
      for (let offset = 0; offset < cleaned.length && index + offset < length; offset++) {
        current[index + offset] = cleaned[offset];
      }
      onChangeText(current.join('').slice(0, length));
      focusBox(Math.min(length - 1, index + cleaned.length));
      return;
    }

    if (cleaned.length === 1) {
      current[index] = cleaned;
      onChangeText(current.join('').slice(0, length));
      if (index < length - 1) {
        focusBox(index + 1);
      }
      return;
    }

    // Cleared current box
    current[index] = '';
    onChangeText(current.join('').slice(0, length));
  };

  const handleKeyPress = (index: number, e: TextInputKeyPressEvent) => {
    if (e.nativeEvent.key === 'Backspace') {
      const current = getBoxes();
      if (!current[index] && index > 0) {
        current[index - 1] = '';
        onChangeText(current.join('').slice(0, length));
        focusBox(index - 1);
      }
    }
  };

  const handleContainerPress = (index: number) => {
    if (!editable) return;
    // If tapping ahead of the first empty slot, focus the first empty slot for smooth entry
    const firstEmpty = boxes.findIndex((d) => !d);
    if (firstEmpty !== -1 && index > firstEmpty) {
      focusBox(firstEmpty);
    } else {
      focusBox(index);
    }
  };

  return (
    <View style={styles.row} accessibilityLabel={`${length}-digit OTP input`}>
      {boxes.map((digit, index) => {
        const isFocused = focusedIndex === index;
        const isFilled = digit.length === 1;

        const borderColor = hasError
          ? theme.danger
          : isFocused
            ? theme.primary
            : isFilled
              ? theme.primary
              : theme.inputBorder;

        const backgroundColor = isFocused
          ? theme.cardSolid
          : isFilled
            ? theme.cardSolid
            : theme.inputBg;

        return (
          <Pressable
            key={index}
            onPress={() => handleContainerPress(index)}
            style={[
              styles.box,
              {
                backgroundColor,
                borderColor,
                borderWidth: isFocused ? 2 : 1.2,
              },
            ]}>
            <TextInput
              ref={(ref) => {
                inputRefs.current[index] = ref;
              }}
              value={digit}
              editable={editable}
              onChangeText={(text) => handleBoxChange(index, text)}
              onKeyPress={(e) => handleKeyPress(index, e)}
              onFocus={() => setFocusedIndex(index)}
              onBlur={() => setFocusedIndex((prev) => (prev === index ? null : prev))}
              keyboardType="number-pad"
              textContentType="oneTimeCode"
              autoComplete={index === 0 ? 'one-time-code' : 'off'}
              maxLength={length}
              selectTextOnFocus
              caretHidden={false}
              style={[styles.boxInput, { color: theme.text }]}
              accessibilityLabel={`OTP digit ${index + 1} of ${length}`}
            />
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  box: {
    flex: 1,
    maxWidth: 52,
    height: 54,
    borderRadius: Radii.input,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxInput: {
    width: '100%',
    height: '100%',
    textAlign: 'center',
    fontFamily: FontFamily.extrabold,
    fontSize: 20,
    paddingHorizontal: 0,
    paddingVertical: 0,
    includeFontPadding: false,
  },
});
