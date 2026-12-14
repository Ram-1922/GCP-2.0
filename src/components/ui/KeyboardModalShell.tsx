import { ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { IosShadow, Radii, Spacing } from '@/constants/theme';
import { useMeasuredKeyboardAvoidance } from '@/hooks/use-keyboard-inset';
import { useTheme } from '@/hooks/use-theme';

interface KeyboardModalShellProps {
  visible: boolean;
  onClose: () => void;
  children: ReactNode;
  maxWidth?: number;
  maxHeightRatio?: number;
  cardStyle?: StyleProp<ViewStyle>;
  animationType?: 'fade' | 'slide' | 'none';
}

/**
 * Keyboard-safe modal shell that prevents double keyboard padding on Android
 * and keeps input cards spacious and scrollable while the keyboard is open.
 */
export function KeyboardModalShell({
  visible,
  onClose,
  children,
  maxWidth = 460,
  maxHeightRatio = 0.88,
  cardStyle,
  animationType = 'fade',
}: KeyboardModalShellProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { keyboardHeight, androidBottomInset, availableHeight, onContainerLayout } =
    useMeasuredKeyboardAvoidance();

  const isKeyboardOpen = keyboardHeight > 0;
  const topPad = isKeyboardOpen
    ? Math.max(insets.top + 8, 12)
    : Math.max(insets.top + Spacing.three, Spacing.four);
  const bottomPad = isKeyboardOpen
    ? androidBottomInset + 8
    : Math.max(insets.bottom + Spacing.three, Spacing.four);

  const usableHeight = Math.max(240, availableHeight - topPad - (isKeyboardOpen ? 8 : bottomPad));
  const computedMaxHeight = isKeyboardOpen
    ? usableHeight
    : Math.max(260, Math.round(usableHeight * maxHeightRatio));

  return (
    <Modal
      visible={visible}
      transparent
      statusBarTranslucent
      animationType={animationType}
      onRequestClose={onClose}>
      <View
        onLayout={onContainerLayout}
        style={[styles.root, { backgroundColor: theme.modalBackdrop }]}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={[
            styles.avoiding,
            {
              paddingTop: topPad,
              paddingBottom: bottomPad,
              paddingHorizontal: Spacing.three,
            },
          ]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
          <View
            style={[
              styles.card,
              IosShadow,
              {
                maxWidth,
                maxHeight: computedMaxHeight,
                backgroundColor: theme.cardSolid,
                borderColor: theme.border,
              },
              cardStyle,
            ]}>
            {children}
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  avoiding: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  card: {
    width: '100%',
    flexShrink: 1,
    borderRadius: Radii.modal,
    borderWidth: 1,
    padding: Spacing.three + 2,
    gap: 12,
  },
});
