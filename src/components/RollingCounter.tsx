import React, { useEffect, useRef } from 'react';
import { View, StyleSheet, type StyleProp, type TextStyle } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { formatCompactCount } from '@/lib/postUtils';
import { tabularNums } from '@/constants/theme';

type Props = {
  value: number;
  style?: StyleProp<TextStyle>;
};

/**
 * Minimalist odometer-style counter: rolls smoothly upward on increment
 * and downward on decrement instead of snapping abruptly.
 */
export default function RollingCounter({ value, style }: Props) {
  const prevRef = useRef(value);
  const translateY = useSharedValue(0);
  const opacity = useSharedValue(1);

  useEffect(() => {
    if (value === prevRef.current) return;
    const goingUp = value > prevRef.current;
    prevRef.current = value;

    translateY.value = goingUp ? 9 : -9;
    opacity.value = 0.25;
    translateY.value = withSpring(0, { damping: 16, stiffness: 280, mass: 0.7 });
    opacity.value = withTiming(1, { duration: 160 });
  }, [value, translateY, opacity]);

  const animStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }],
  }));

  return (
    <View style={styles.clip}>
      <Animated.Text style={[tabularNums, style, animStyle]}>
        {formatCompactCount(value)}
      </Animated.Text>
    </View>
  );
}

const styles = StyleSheet.create({
  clip: {
    overflow: 'hidden',
  },
});
