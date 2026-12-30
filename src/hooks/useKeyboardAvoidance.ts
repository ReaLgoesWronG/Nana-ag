import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { Keyboard, Platform, View, type LayoutChangeEvent } from 'react-native';

/**
 * Self-measuring keyboard avoidance using `endCoordinates.screenY` (exact top edge of the
 * keyboard) vs. the container's live window bottom (`y + height` via `measureInWindow`).
 *
 * Unlike `endCoordinates.height` on Android edge-to-edge (which can exclude the system nav bar)
 * or `KeyboardAvoidingView behavior="height"` (which double-counts on Android), measuring the
 * true overlap `max(0, containerBottom - keyboardTopY)` always lands flush above the keyboard.
 */
export function useKeyboardAvoidance() {
  const containerRef = useRef<ComponentRef<typeof View>>(null);
  const [keyboardTopY, setKeyboardTopY] = useState(0);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const [containerBottom, setContainerBottom] = useState(0);

  const measureContainer = useCallback(() => {
    containerRef.current?.measureInWindow((_x, y, _w, h) => {
      if (h > 0) {
        setContainerBottom(Math.round(y + h));
      }
    });
  }, []);

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const onShow = Keyboard.addListener(showEvent, (e) => {
      const topY = Math.round(e.endCoordinates?.screenY ?? 0);
      const height = Math.round(e.endCoordinates?.height ?? 0);
      setKeyboardTopY(topY);
      setKeyboardHeight(height);
      // Re-measure right after the keyboard appears so we detect whether the OS resized the window
      requestAnimationFrame(measureContainer);
    });

    const onHide = Keyboard.addListener(hideEvent, () => {
      setKeyboardTopY(0);
      setKeyboardHeight(0);
      requestAnimationFrame(measureContainer);
    });

    return () => {
      onShow.remove();
      onHide.remove();
    };
  }, [measureContainer]);

  const onContainerLayout = useCallback(
    (e: LayoutChangeEvent) => {
      const h = Math.round(e.nativeEvent.layout.height);
      const y = Math.round(e.nativeEvent.layout.y);
      if (h > 0 && containerBottom === 0) {
        setContainerBottom(y + h);
      }
      measureContainer();
    },
    [containerBottom, measureContainer],
  );

  const keyboardVisible = keyboardHeight > 0 || keyboardTopY > 0;

  let paddingBottom = 0;
  if (keyboardVisible) {
    if (keyboardTopY > 0 && containerBottom > 0) {
      paddingBottom = Math.max(0, containerBottom - keyboardTopY);
    } else {
      paddingBottom = keyboardHeight;
    }
  }

  return {
    containerRef,
    keyboardVisible,
    keyboardHeight,
    paddingBottom,
    onContainerLayout,
  };
}
