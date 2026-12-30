import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import {
  Dimensions,
  Keyboard,
  Platform,
  View,
  type LayoutChangeEvent,
} from 'react-native';

/**
 * Self-measuring keyboard avoidance using `endCoordinates.screenY` (top edge of the keyboard)
 * vs. the container's live window bottom (`y + height` via `measureInWindow`).
 *
 * On Android edge-to-edge / modal routes where the OS does not resize the screen, compares
 * against `Dimensions.get('screen').height` so system bars (~48–56px) aren't lost behind the IME,
 * while still returning 0 if the OS already shrank the container via adjustResize.
 */
export function useKeyboardAvoidance() {
  const containerRef = useRef<ComponentRef<typeof View>>(null);
  const [keyboardTopY, setKeyboardTopY] = useState(0);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const [containerHeight, setContainerHeight] = useState(0);
  const [containerBottom, setContainerBottom] = useState(0);

  const measureContainer = useCallback(() => {
    containerRef.current?.measureInWindow((_x, y, _w, h) => {
      if (h > 0) {
        setContainerHeight(Math.round(h));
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
        setContainerHeight(h);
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
      if (Platform.OS === 'android') {
        const windowH = Dimensions.get('window').height;
        const screenH = Dimensions.get('screen').height;
        const osResized = containerHeight > 0 && containerHeight < windowH - 100;
        const effectiveBottom = osResized ? containerBottom : Math.max(containerBottom, screenH);
        paddingBottom = Math.max(0, effectiveBottom - keyboardTopY);
      } else {
        paddingBottom = Math.max(0, containerBottom - keyboardTopY);
      }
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
