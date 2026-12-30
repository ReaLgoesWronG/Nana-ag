import React, { useEffect, useRef } from 'react';
import { Pressable, View, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import RollingCounter from './RollingCounter';
import { colors, radius, typography } from '@/constants/theme';

type Props = {
  liked: boolean;
  count: number;
  onPress: () => void;
  size?: 'sm' | 'md';
  style?: StyleProp<ViewStyle>;
};

/**
 * Tactile heart button with spring burst + expanding rose-pink halo ring + rolling counter.
 */
export default function AnimatedHeartButton({
  liked,
  count,
  onPress,
  size = 'md',
  style,
}: Props) {
  const prevLikedRef = useRef(liked);
  const iconScale = useSharedValue(1);
  const ringScale = useSharedValue(0.6);
  const ringOpacity = useSharedValue(0);

  useEffect(() => {
    const wasLiked = prevLikedRef.current;
    prevLikedRef.current = liked;

    if (liked && !wasLiked) {
      iconScale.value = withSequence(
        withSpring(1.38, { damping: 10, stiffness: 420 }),
        withSpring(1, { damping: 14, stiffness: 260 }),
      );
      ringScale.value = 0.55;
      ringOpacity.value = 0.75;
      ringScale.value = withTiming(1.9, { duration: 360, easing: Easing.out(Easing.cubic) });
      ringOpacity.value = withTiming(0, { duration: 360, easing: Easing.out(Easing.quad) });
    } else if (!liked && wasLiked) {
      iconScale.value = withSequence(
        withTiming(0.84, { duration: 80 }),
        withSpring(1, { damping: 14, stiffness: 300 }),
      );
    }
  }, [liked, iconScale, ringScale, ringOpacity]);

  const iconAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: iconScale.value }],
  }));

  const ringAnimStyle = useAnimatedStyle(() => ({
    opacity: ringOpacity.value,
    transform: [{ scale: ringScale.value }],
  }));

  const isSmall = size === 'sm';
  const iconSize = isSmall ? 13 : 18;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={liked ? 'Unlike' : 'Like'}
      style={[
        isSmall ? styles.pillSm : styles.pillMd,
        liked && styles.pillActive,
        style,
      ]}
    >
      <View style={styles.iconWrap}>
        <Animated.View
          pointerEvents="none"
          style={[
            styles.ring,
            {
              width: iconSize + 6,
              height: iconSize + 6,
              borderRadius: (iconSize + 6) / 2,
            },
            ringAnimStyle,
          ]}
        />
        <Animated.View style={iconAnimStyle}>
          <Ionicons
            name={liked ? 'heart' : 'heart-outline'}
            size={iconSize}
            color={liked ? colors.accent : isSmall ? 'rgba(255,255,255,0.78)' : colors.textPrimary}
          />
        </Animated.View>
      </View>

      <RollingCounter
        value={count}
        style={[
          isSmall ? styles.countSm : styles.countMd,
          liked && styles.countActive,
        ]}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pillMd: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
  },
  pillSm: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 26,
    paddingHorizontal: 9,
    borderRadius: 13,
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  pillActive: {
    backgroundColor: 'rgba(255, 56, 92, 0.24)',
  },
  iconWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  ring: {
    position: 'absolute',
    borderWidth: 1.5,
    borderColor: colors.accent,
  },
  countMd: {
    fontFamily: typography.bodyMed.fontFamily,
    fontSize: 13,
    color: colors.textPrimary,
  },
  countSm: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 11,
    color: 'rgba(255,255,255,0.8)',
  },
  countActive: {
    color: colors.accent,
  },
});
