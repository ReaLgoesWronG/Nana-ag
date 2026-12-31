import React, { useEffect } from 'react';
import { View, StyleSheet } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { colors, radius, spacing } from '@/constants/theme';

export default function SkeletonChatList({ topPadding = 0 }: { topPadding?: number }) {
  const pulse = useSharedValue(0.35);

  useEffect(() => {
    pulse.value = withRepeat(
      withSequence(
        withTiming(0.75, { duration: 900, easing: Easing.inOut(Easing.sin) }),
        withTiming(0.35, { duration: 900, easing: Easing.inOut(Easing.sin) }),
      ),
      -1,
      false,
    );
  }, [pulse]);

  const pulseStyle = useAnimatedStyle(() => ({
    opacity: pulse.value,
  }));

  return (
    <View style={[styles.list, { paddingTop: topPadding }]}>
      {[0, 1, 2, 3, 4].map((idx) => (
        <Animated.View key={idx} style={[styles.row, pulseStyle]}>
          <View style={styles.swatch} />
          <View style={styles.lines}>
            <View style={styles.nameLine} />
            <View style={styles.previewLine} />
          </View>
        </Animated.View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    flex: 1,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    gap: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.borderSubtle,
  },
  swatch: {
    width: 42,
    height: 42,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
  lines: {
    flex: 1,
    gap: 8,
  },
  nameLine: {
    width: '38%',
    height: 12,
    borderRadius: 6,
    backgroundColor: colors.surface,
  },
  previewLine: {
    width: '72%',
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.surfaceAlt,
  },
});
