import React, { useEffect } from 'react';
import {
  Modal,
  View,
  Image,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { colors, spacing } from '@/constants/theme';
import { haptics } from '@/lib/haptics';

type Props = {
  uri: string | null;
  onClose: () => void;
};

/**
 * Full-screen fit-to-screen lightbox (no cropping) with smooth zoom-in reveal
 * and gesture-driven swipe up/down to toss closed.
 */
export default function ImageLightboxModal({ uri, onClose }: Props) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  const translateY = useSharedValue(0);
  const openScale = useSharedValue(0.88);
  const backdropOpacity = useSharedValue(0);

  useEffect(() => {
    if (uri) {
      translateY.value = 0;
      openScale.value = 0.88;
      backdropOpacity.value = 0;
      openScale.value = withSpring(1, { damping: 18, stiffness: 260 });
      backdropOpacity.value = withTiming(1, { duration: 200 });
    }
  }, [uri, translateY, openScale, backdropOpacity]);

  const triggerClose = () => {
    haptics.settle();
    onClose();
  };

  const panGesture = Gesture.Pan()
    .onUpdate((e) => {
      translateY.value = e.translationY;
      const progress = Math.min(1, Math.abs(e.translationY) / 260);
      backdropOpacity.value = 1 - progress * 0.72;
    })
    .onEnd((e) => {
      const shouldDismiss = Math.abs(e.translationY) > 110 || Math.abs(e.velocityY) > 900;
      if (shouldDismiss) {
        const direction = e.translationY >= 0 ? 1 : -1;
        translateY.value = withTiming(direction * height * 0.65, { duration: 190 });
        backdropOpacity.value = withTiming(0, { duration: 180 }, (finished) => {
          if (finished) runOnJS(triggerClose)();
        });
      } else {
        translateY.value = withSpring(0, { damping: 18, stiffness: 280 });
        backdropOpacity.value = withTiming(1, { duration: 160 });
      }
    });

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: backdropOpacity.value,
  }));

  const imageAnimStyle = useAnimatedStyle(() => {
    const dragScale = Math.max(0.78, 1 - Math.abs(translateY.value) / 900);
    return {
      transform: [
        { translateY: translateY.value },
        { scale: openScale.value * dragScale },
      ],
    };
  });

  return (
    <Modal visible={Boolean(uri)} transparent animationType="none" onRequestClose={onClose}>
      <GestureHandlerRootView style={styles.root}>
        <Animated.View style={[styles.backdrop, backdropStyle]} />

        <Pressable
          style={[styles.closeBtn, { top: insets.top + spacing.md }]}
          onPress={triggerClose}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="Close photo"
        >
          <Ionicons name="close" size={24} color="#FFFFFF" />
        </Pressable>

        <GestureDetector gesture={panGesture}>
          <View style={styles.imageStage}>
            {uri ? (
              <Animated.View style={imageAnimStyle}>
                <Image
                  source={{ uri }}
                  style={{ width, height: height * 0.84 }}
                  resizeMode="contain"
                />
              </Animated.View>
            ) : (
              <ActivityIndicator color={colors.accent} />
            )}
          </View>
        </GestureDetector>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(0,0,0,0.96)',
  },
  closeBtn: {
    position: 'absolute',
    right: spacing.lg,
    zIndex: 10,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  imageStage: {
    flex: 1,
    width: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
});
