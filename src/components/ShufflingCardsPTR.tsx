import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import {
  Gesture,
  GestureDetector,
} from 'react-native-gesture-handler';
import Animated, {
  Easing,
  Extrapolation,
  cancelAnimation,
  interpolate,
  runOnJS,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { colors, typography } from '@/constants/theme';
import { haptics } from '@/lib/haptics';

const PULL_THRESHOLD = 66;
const MAX_PULL_PX = 90;
const HOLD_HEIGHT = 64;
const MIN_SHUFFLE_MS = 680;

type RenderScrollProps = {
  nativeGesture: ReturnType<typeof Gesture.Native>;
  onScroll: ReturnType<typeof useAnimatedScrollHandler>;
};

type Props = {
  refreshing: boolean;
  onRefresh: () => void;
  /** Distance from top of screen where the mini cards emerge beneath the header */
  topOffset: number;
  /** Optional external scrollY shared value kept in sync on the UI thread */
  scrollY?: SharedValue<number>;
  /** Custom whisper caption shown while shuffling */
  refreshingLabel?: string;
  children: (props: RenderScrollProps) => React.ReactNode;
};

/**
 * Nana's signature Shuffling Mini Cards Pull-to-Refresh (PTR2-Cards):
 * - Pulling down from the top of a scrollable view fans out 3 mini gradient cards
 *   (Nana Yellow, Rose, Cobalt) with rubber-band resistance and creamy haptics.
 * - Crossing the threshold pops a crisp haptic cue; releasing holds the deck open
 *   and shuffles the 3 cards front-to-back smoothly until refresh finishes.
 * - Yields immediately to horizontal swipes (Latest <-> Hot) and normal scrolling.
 */
export default function ShufflingCardsPTR({
  refreshing,
  onRefresh,
  topOffset,
  scrollY: externalScrollY,
  refreshingLabel = 'Shuffling fresh confessions...',
  children,
}: Props) {
  const internalScrollY = useSharedValue(0);
  const pullY = useSharedValue(0);
  const isRefreshingSV = useSharedValue(0);
  const shufflePhase = useSharedValue(0);
  const pullStartTranslationY = useSharedValue<number>(-1);
  const crossedHalf = useSharedValue(0);
  const crossedFull = useSharedValue(0);

  const [phaseLabel, setPhaseLabel] = useState<'idle' | 'pull' | 'ready' | 'refreshing'>('idle');
  const [localRefreshing, setLocalRefreshing] = useState(false);
  const refreshingRef = useRef(refreshing);
  refreshingRef.current = refreshing;
  const refreshStartTimeRef = useRef<number>(0);
  const settleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const finishRefreshAnimation = useCallback(() => {
    setLocalRefreshing(false);
    setPhaseLabel('idle');
    isRefreshingSV.value = 0;
    cancelAnimation(shufflePhase);
    shufflePhase.value = 0;
    haptics.settle();
    pullY.value = withTiming(0, {
      duration: 260,
      easing: Easing.out(Easing.cubic),
    });
  }, [isRefreshingSV, pullY, shufflePhase]);

  useEffect(() => {
    return () => {
      if (settleTimerRef.current) clearTimeout(settleTimerRef.current);
    };
  }, []);

  // Sync external `refreshing` prop with a minimum smooth display floor so fast queries don't flicker
  useEffect(() => {
    if (refreshing) {
      if (settleTimerRef.current) {
        clearTimeout(settleTimerRef.current);
        settleTimerRef.current = null;
      }
      if (!localRefreshing) {
        refreshStartTimeRef.current = Date.now();
        setLocalRefreshing(true);
        setPhaseLabel('refreshing');
        isRefreshingSV.value = 1;
        pullY.value = withTiming(HOLD_HEIGHT, {
          duration: 200,
          easing: Easing.out(Easing.cubic),
        });
        shufflePhase.value = 0;
        shufflePhase.value = withRepeat(
          withTiming(1, { duration: 1050, easing: Easing.linear }),
          -1,
          false,
        );
      }
    } else if (localRefreshing) {
      const elapsed = Date.now() - refreshStartTimeRef.current;
      const remaining = Math.max(0, MIN_SHUFFLE_MS - elapsed);
      settleTimerRef.current = setTimeout(() => {
        finishRefreshAnimation();
      }, remaining);
    }
  }, [refreshing, localRefreshing, finishRefreshAnimation, isRefreshingSV, pullY, shufflePhase]);

  const fireTick = useCallback(() => haptics.tick(), []);
  const firePop = useCallback(() => haptics.pop(), []);

  const triggerRefreshFromGesture = useCallback(() => {
    refreshStartTimeRef.current = Date.now();
    setLocalRefreshing(true);
    setPhaseLabel('refreshing');
    isRefreshingSV.value = 1;
    haptics.pop();
    shufflePhase.value = 0;
    shufflePhase.value = withRepeat(
      withTiming(1, { duration: 1050, easing: Easing.linear }),
      -1,
      false,
    );
    onRefresh();

    // Fallback safety in case onRefresh resolves synchronously without toggling `refreshing`
    if (settleTimerRef.current) clearTimeout(settleTimerRef.current);
    settleTimerRef.current = setTimeout(() => {
      if (!refreshingRef.current) {
        finishRefreshAnimation();
      }
    }, MIN_SHUFFLE_MS + 120);
  }, [finishRefreshAnimation, isRefreshingSV, onRefresh, shufflePhase]);

  const onScroll = useAnimatedScrollHandler({
    onScroll: (event) => {
      const y = event.contentOffset.y;
      internalScrollY.value = y;
      if (externalScrollY) {
        externalScrollY.value = y;
      }
    },
  });

  const nativeGesture = useMemo(() => Gesture.Native(), []);

  const panGesture = useMemo(
    () =>
      Gesture.Pan()
        .simultaneousWithExternalGesture(nativeGesture)
        .activeOffsetY(10)
        .failOffsetX([-14, 14])
        .onBegin(() => {
          pullStartTranslationY.value = -1;
          crossedHalf.value = 0;
          crossedFull.value = 0;
        })
        .onUpdate((e) => {
          if (isRefreshingSV.value === 1) return;

          // Only start pulling when the list is truly at the top
          if (internalScrollY.value > 2) {
            if (pullY.value > 0) {
              pullY.value = 0;
            }
            pullStartTranslationY.value = -1;
            return;
          }

          if (e.translationY <= 0) {
            if (pullY.value > 0) pullY.value = 0;
            return;
          }

          if (pullStartTranslationY.value < 0) {
            pullStartTranslationY.value = e.translationY;
            runOnJS(setPhaseLabel)('pull');
          }

          const rawPull = Math.max(0, e.translationY - pullStartTranslationY.value);
          // Smooth rubber-band damping
          const damped = Math.min(MAX_PULL_PX, Math.pow(rawPull, 0.84) * 1.12);
          pullY.value = damped;

          const progress = damped / PULL_THRESHOLD;
          if (progress >= 0.5 && crossedHalf.value === 0) {
            crossedHalf.value = 1;
            runOnJS(fireTick)();
          }
          if (progress >= 1 && crossedFull.value === 0) {
            crossedFull.value = 1;
            runOnJS(firePop)();
            runOnJS(setPhaseLabel)('ready');
          } else if (progress < 0.92 && crossedFull.value === 1) {
            crossedFull.value = 0;
            runOnJS(setPhaseLabel)('pull');
          }
        })
        .onEnd(() => {
          if (isRefreshingSV.value === 1) return;

          if (pullY.value >= PULL_THRESHOLD * 0.94) {
            pullY.value = withTiming(HOLD_HEIGHT, {
              duration: 180,
              easing: Easing.out(Easing.cubic),
            });
            runOnJS(triggerRefreshFromGesture)();
          } else {
            pullY.value = withTiming(0, {
              duration: 240,
              easing: Easing.out(Easing.cubic),
            });
            runOnJS(setPhaseLabel)('idle');
          }
        })
        .onFinalize(() => {
          if (isRefreshingSV.value === 0 && pullY.value > 0 && pullY.value < PULL_THRESHOLD * 0.94) {
            pullY.value = withTiming(0, {
              duration: 220,
              easing: Easing.out(Easing.cubic),
            });
            runOnJS(setPhaseLabel)('idle');
          }
        }),
    [
      crossedFull,
      crossedHalf,
      firePop,
      fireTick,
      internalScrollY,
      isRefreshingSV,
      nativeGesture,
      pullStartTranslationY,
      pullY,
      triggerRefreshFromGesture,
    ],
  );

  // Content translates downward cleanly as you pull
  const contentStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: pullY.value }],
  }));

  // Whole deck fade + gentle drop-in right beneath the Soft Veil header
  const indicatorWrapStyle = useAnimatedStyle(() => {
    const progress = Math.min(1, pullY.value / PULL_THRESHOLD);
    const opacity = interpolate(progress, [0.06, 0.35], [0, 1], Extrapolation.CLAMP);
    const ty = interpolate(progress, [0, 1], [-10, 4], Extrapolation.CLAMP);
    return {
      opacity,
      transform: [{ translateY: ty }],
    };
  });

  // Card 1: Nana Rose (Front)
  const roseCardStyle = useAnimatedStyle(() => {
    const p = Math.min(1, pullY.value / PULL_THRESHOLD);
    if (isRefreshingSV.value === 1) {
      const t = shufflePhase.value;
      const tx = interpolate(t, [0, 0.34, 0.52, 0.84, 1], [0, 17, 9, -8, 0]);
      const ty = interpolate(t, [0, 0.34, 0.52, 0.84, 1], [0, -4, 3, 2, 0]);
      const rot = interpolate(t, [0, 0.34, 0.52, 0.84, 1], [0, 14, 7, -8, 0]);
      const sc = interpolate(t, [0, 0.34, 0.52, 0.84, 1], [1.04, 0.96, 0.88, 0.94, 1.04]);
      const z = t < 0.44 || t > 0.9 ? 3 : t < 0.72 ? 1 : 2;
      return {
        zIndex: z,
        elevation: z * 2,
        transform: [{ translateX: tx }, { translateY: ty }, { rotate: `${rot}deg` }, { scale: sc }],
      };
    }
    const sc = interpolate(p, [0, 0.95, 1], [0.68, 1, 1.08], Extrapolation.CLAMP);
    const ty = interpolate(p, [0, 1], [4, -3], Extrapolation.CLAMP);
    return {
      zIndex: 3,
      elevation: 6,
      transform: [{ translateY: ty }, { scale: sc }],
    };
  });

  // Card 2: Nana Yellow (Left)
  const yellowCardStyle = useAnimatedStyle(() => {
    const p = Math.min(1, pullY.value / PULL_THRESHOLD);
    if (isRefreshingSV.value === 1) {
      const t = shufflePhase.value;
      const tx = interpolate(t, [0, 0.42, 0.78, 1], [-9, 0, 14, -9]);
      const ty = interpolate(t, [0, 0.42, 0.78, 1], [2, 0, -3, 2]);
      const rot = interpolate(t, [0, 0.42, 0.78, 1], [-9, 0, 12, -9]);
      const sc = interpolate(t, [0, 0.42, 0.78, 1], [0.92, 1.04, 0.92, 0.92]);
      const z = t >= 0.25 && t < 0.68 ? 3 : t >= 0.68 ? 1 : 2;
      return {
        zIndex: z,
        elevation: z * 2,
        transform: [{ translateX: tx }, { translateY: ty }, { rotate: `${rot}deg` }, { scale: sc }],
      };
    }
    const tx = interpolate(p, [0, 1], [0, -13], Extrapolation.CLAMP);
    const rot = interpolate(p, [0, 1], [0, -14], Extrapolation.CLAMP);
    const sc = interpolate(p, [0, 1], [0.66, 0.95], Extrapolation.CLAMP);
    return {
      zIndex: 2,
      elevation: 4,
      transform: [{ translateX: tx }, { translateY: 2 }, { rotate: `${rot}deg` }, { scale: sc }],
    };
  });

  // Card 3: Nana Cobalt Blue (Right)
  const blueCardStyle = useAnimatedStyle(() => {
    const p = Math.min(1, pullY.value / PULL_THRESHOLD);
    if (isRefreshingSV.value === 1) {
      const t = shufflePhase.value;
      const tx = interpolate(t, [0, 0.42, 0.78, 1], [9, -9, 0, 9]);
      const ty = interpolate(t, [0, 0.42, 0.78, 1], [3, 2, 0, 3]);
      const rot = interpolate(t, [0, 0.42, 0.78, 1], [9, -9, 0, 9]);
      const sc = interpolate(t, [0, 0.42, 0.78, 1], [0.88, 0.93, 1.04, 0.88]);
      const z = t >= 0.62 ? 3 : t >= 0.3 ? 2 : 1;
      return {
        zIndex: z,
        elevation: z * 2,
        transform: [{ translateX: tx }, { translateY: ty }, { rotate: `${rot}deg` }, { scale: sc }],
      };
    }
    const tx = interpolate(p, [0, 1], [0, 13], Extrapolation.CLAMP);
    const rot = interpolate(p, [0, 1], [0, 14], Extrapolation.CLAMP);
    const sc = interpolate(p, [0, 1], [0.64, 0.92], Extrapolation.CLAMP);
    return {
      zIndex: 1,
      elevation: 2,
      transform: [{ translateX: tx }, { translateY: 3 }, { rotate: `${rot}deg` }, { scale: sc }],
    };
  });

  const captionText =
    phaseLabel === 'refreshing'
      ? refreshingLabel
      : phaseLabel === 'ready'
        ? 'Release to shuffle'
        : 'Pull to refresh';

  const isCaptionBright = phaseLabel === 'ready' || phaseLabel === 'refreshing';

  return (
    <GestureDetector gesture={panGesture}>
      <View style={styles.root}>
        {/* Emerging 3-Card Mini Deck positioned directly below the Soft Veil header */}
        <Animated.View
          pointerEvents="none"
          style={[styles.indicatorWrap, { top: topOffset }, indicatorWrapStyle]}
        >
          <View style={styles.deckStage}>
            <Animated.View style={[styles.miniCard, blueCardStyle]}>
              <LinearGradient
                colors={['#0E72E8', '#072A66']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.miniCardFill}
              />
            </Animated.View>

            <Animated.View style={[styles.miniCard, yellowCardStyle]}>
              <LinearGradient
                colors={['#FFE14D', '#F5B700']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.miniCardFill}
              />
            </Animated.View>

            <Animated.View style={[styles.miniCard, styles.roseCardGlow, roseCardStyle]}>
              <LinearGradient
                colors={['#FF385C', '#7C153B']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.miniCardFill}
              />
            </Animated.View>
          </View>

          <Text style={[styles.caption, isCaptionBright && styles.captionBright]}>
            {captionText}
          </Text>
        </Animated.View>

        {/* Scrollable Content translating down smoothly with the gesture */}
        <Animated.View style={[styles.contentWrap, contentStyle]}>
          {children({ nativeGesture, onScroll })}
        </Animated.View>
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    overflow: 'hidden',
  },
  indicatorWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    zIndex: 5,
  },
  deckStage: {
    width: 64,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniCard: {
    position: 'absolute',
    width: 22,
    height: 29,
    borderRadius: 6,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.26)',
  },
  roseCardGlow: {
    shadowColor: '#FF385C',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.45,
    shadowRadius: 8,
  },
  miniCardFill: {
    flex: 1,
  },
  caption: {
    fontFamily: typography.captionMed.fontFamily,
    fontSize: 11,
    color: colors.textTertiary,
    letterSpacing: -0.1,
  },
  captionBright: {
    color: colors.textPrimary,
  },
  contentWrap: {
    flex: 1,
  },
});
