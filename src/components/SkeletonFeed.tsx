import React, { useEffect } from 'react';
import { View, StyleSheet, useWindowDimensions } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { colors, radius, spacing } from '@/constants/theme';

const COLUMN_GAP = spacing.sm;
const HORIZONTAL_PADDING = spacing.md;

export default function SkeletonFeed({ topPadding = spacing.md }: { topPadding?: number }) {
  const { width } = useWindowDimensions();
  const cardWidth = (width - HORIZONTAL_PADDING * 2 - COLUMN_GAP) / 2;
  const cardHeight = cardWidth * 1.48;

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
    <View style={[styles.grid, { paddingTop: topPadding }]}>
      {[0, 1, 2, 3, 4, 5].map((idx) => (
        <Animated.View
          key={idx}
          style={[
            styles.card,
            { width: cardWidth, height: cardHeight },
            pulseStyle,
          ]}
        >
          <View style={styles.lineCenter} />
          <View style={[styles.lineCenter, { width: '58%' }]} />
          <View style={styles.footerBar} />
        </Animated.View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: HORIZONTAL_PADDING,
    paddingTop: spacing.md,
    gap: COLUMN_GAP,
  },
  card: {
    borderRadius: radius.card,
    backgroundColor: colors.surface,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10,
    overflow: 'hidden',
  },
  lineCenter: {
    width: '72%',
    height: 12,
    borderRadius: 6,
    backgroundColor: colors.surfaceElevated,
  },
  footerBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 42,
    backgroundColor: 'rgba(0,0,0,0.28)',
  },
});
