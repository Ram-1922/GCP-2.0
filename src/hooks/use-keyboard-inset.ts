import { useCallback, useEffect, useRef, useState } from 'react';
import { Keyboard, LayoutChangeEvent, Platform, useWindowDimensions } from 'react-native';

/**
 * Tracks the active software keyboard height in dp.
 */
export function useKeyboardInset(): number {
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const showSub = Keyboard.addListener(showEvent, (event) => {
      const nextHeight = event?.endCoordinates?.height ?? 0;
      setKeyboardHeight(nextHeight > 0 ? nextHeight : 0);
    });

    const hideSub = Keyboard.addListener(hideEvent, () => {
      setKeyboardHeight(0);
    });

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  return keyboardHeight;
}

/**
 * Measures the container's actual layout height alongside keyboard events so Android
 * never double-subtracts keyboard height when the OS already resizes the window or Dialog.
 */
export function useMeasuredKeyboardAvoidance() {
  const keyboardHeight = useKeyboardInset();
  const { height: windowHeight } = useWindowDimensions();
  const [containerHeight, setContainerHeight] = useState(0);
  const baselineHeightRef = useRef(0);

  useEffect(() => {
    if (keyboardHeight === 0 && windowHeight > 0 && baselineHeightRef.current === 0) {
      baselineHeightRef.current = windowHeight;
    }
  }, [keyboardHeight, windowHeight]);

  const onContainerLayout = useCallback(
    (event: LayoutChangeEvent) => {
      const nextHeight = event.nativeEvent.layout.height;
      if (nextHeight <= 0) return;

      setContainerHeight(nextHeight);

      if (keyboardHeight === 0 || nextHeight > baselineHeightRef.current) {
        baselineHeightRef.current = nextHeight;
      }
    },
    [keyboardHeight]
  );

  const baseline =
    baselineHeightRef.current > 0
      ? baselineHeightRef.current
      : containerHeight > 0
        ? containerHeight
        : windowHeight;

  const measuredHeight = containerHeight > 0 ? containerHeight : windowHeight;
  const windowShrinkage =
    keyboardHeight > 0 ? Math.max(0, baseline - measuredHeight) : 0;

  const androidBottomInset =
    Platform.OS === 'android' && keyboardHeight > 0
      ? Math.max(0, keyboardHeight - windowShrinkage)
      : 0;

  const availableHeight =
    Platform.OS === 'ios'
      ? Math.max(0, measuredHeight - keyboardHeight)
      : Math.max(0, measuredHeight - androidBottomInset);

  return {
    keyboardHeight,
    containerHeight: measuredHeight,
    androidBottomInset,
    availableHeight,
    onContainerLayout,
  };
}
