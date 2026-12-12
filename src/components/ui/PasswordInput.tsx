import { Image } from 'expo-image';
import { useState } from 'react';
import {
  Pressable,
  StyleSheet,
  TextInput,
  type TextInputProps,
  View,
} from 'react-native';

import { FontFamily, Radii } from '@/constants/theme';
import { useTheme, useThemeMode } from '@/hooks/use-theme';

const EYE_ICON = require('@/assets/images/icons/eye.png');
const EYE_OFF_ICON = require('@/assets/images/icons/eyeOff.png');

interface PasswordInputProps extends Omit<TextInputProps, 'secureTextEntry'> {
  hasError?: boolean;
}

export function PasswordInput({ hasError = false, style, ...rest }: PasswordInputProps) {
  const theme = useTheme();
  const { isDark } = useThemeMode();
  const [visible, setVisible] = useState(false);

  return (
    <View
      style={[
        styles.wrapper,
        {
          backgroundColor: theme.inputBg,
          borderColor: hasError ? theme.danger : theme.border,
        },
      ]}>
      <TextInput
        {...rest}
        secureTextEntry={!visible}
        placeholderTextColor={theme.textSecondary}
        style={[styles.input, { color: theme.text }, style]}
      />
      <Pressable
        onPress={() => setVisible((prev) => !prev)}
        hitSlop={8}
        style={({ pressed }) => [
          styles.eyeBtn,
          { backgroundColor: isDark ? theme.backgroundSelected : theme.backgroundElement },
          pressed && styles.pressed,
        ]}
        accessibilityRole="button"
        accessibilityLabel={visible ? 'Hide password' : 'Show password'}>
        <Image
          source={visible ? EYE_OFF_ICON : EYE_ICON}
          contentFit="contain"
          style={styles.eyeIcon}
        />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    height: 46,
    borderRadius: Radii.input,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 14,
    paddingRight: 8,
  },
  input: {
    flex: 1,
    height: '100%',
    fontFamily: FontFamily.medium,
    fontSize: 15,
  },
  eyeBtn: {
    width: 32,
    height: 32,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  eyeIcon: {
    width: 20,
    height: 20,
  },
  pressed: {
    opacity: 0.72,
  },
});
