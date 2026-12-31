import React, { useState, useCallback, useEffect, useRef } from 'react';
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  useWindowDimensions,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  useAnimatedReaction,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { colors, radius, spacing, typography } from '@/constants/theme';
import { haptics } from '@/lib/haptics';
import { subscribeTabReselect } from '@/lib/tabEvents';
import { useAuth, useProfile } from '@/context/AuthContext';
import { useFeed, type FeedMode } from '@/hooks/useFeed';
import type { Post } from '@/lib/postUtils';
import PostCard from '@/components/PostCard';
import SkeletonFeed from '@/components/SkeletonFeed';
import ShufflingCardsPTR from '@/components/ShufflingCardsPTR';
import SoftVeilHeader, {
  HEADER_ROW_HEIGHT,
  SMOKED_PILL_BG,
  SMOKED_PILL_BORDER,
} from '@/components/SoftVeilHeader';

const FEED_TABS: FeedMode[] = ['latest', 'hot'];
const SEG_BTN_WIDTH = 86;
// 2 buttons + 2px gap + 6px horizontal padding + 2px hairline border
const PILL_TOTAL_WIDTH = SEG_BTN_WIDTH * 2 + 2 + 6 + 2;

const COMPACT_EASING = Easing.out(Easing.cubic);

type FeedPageProps = {
  mode: FeedMode;
  pageWidth: number;
  topPadding: number;
  ptrTopOffset: number;
  refreshSignal: number;
  scrollY: SharedValue<number>;
  listRef: React.RefObject<React.ComponentRef<typeof Animated.FlatList<Post>> | null>;
  headerComponent?: React.ReactElement | null;
  onPressPost: (id: string) => void;
};

function FeedPage({
  mode,
  pageWidth,
  topPadding,
  ptrTopOffset,
  refreshSignal,
  scrollY,
  listRef,
  headerComponent,
  onPressPost,
}: FeedPageProps) {
  const { posts, loading, refreshing, loadingMore, error, refresh, silentRefresh, loadMore } =
    useFeed(mode);
  const lastSignalRef = useRef(refreshSignal);

  React.useEffect(() => {
    if (refreshSignal !== lastSignalRef.current) {
      lastSignalRef.current = refreshSignal;
      silentRefresh();
    }
  }, [refreshSignal, silentRefresh]);

  if (loading && posts.length === 0) {
    return (
      <View style={{ width: pageWidth, flex: 1 }}>
        <SkeletonFeed topPadding={topPadding} />
      </View>
    );
  }

  if (error && posts.length === 0) {
    return (
      <View style={[styles.center, { width: pageWidth, paddingTop: topPadding }]}>
        <Text style={styles.emptyTitle}>Couldn&apos;t load confessions</Text>
        <Text style={styles.emptySub}>{error}</Text>
        <Pressable style={styles.retryBtn} onPress={refresh}>
          <Text style={styles.retryText}>Retry</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={{ width: pageWidth, flex: 1 }}>
      <ShufflingCardsPTR
        refreshing={refreshing}
        onRefresh={refresh}
        topOffset={ptrTopOffset}
        scrollY={scrollY}
        refreshingLabel={mode === 'hot' ? 'Shuffling hot confessions...' : 'Shuffling fresh confessions...'}
      >
        {({ nativeGesture, onScroll }) => (
          <GestureDetector gesture={nativeGesture}>
            <Animated.FlatList
              ref={listRef}
              data={posts}
              keyExtractor={(item) => item.id}
              numColumns={2}
              nestedScrollEnabled
              scrollEventThrottle={16}
              onScroll={onScroll}
              columnWrapperStyle={styles.columnWrap}
              contentContainerStyle={[
                styles.listContent,
                { paddingTop: topPadding },
                posts.length === 0 && { flex: 1 },
              ]}
              showsVerticalScrollIndicator={false}
              onEndReached={loadMore}
              onEndReachedThreshold={0.4}
              ListHeaderComponent={headerComponent ?? undefined}
              renderItem={({ item, index }) => (
                <PostCard
                  post={item}
                  enteringIndex={index}
                  onPress={() => onPressPost(item.id)}
                />
              )}
              ListEmptyComponent={
                <View style={styles.center}>
                  <Ionicons
                    name={mode === 'hot' ? 'flame-outline' : 'moon-outline'}
                    size={36}
                    color={colors.textTertiary}
                  />
                  <Text style={styles.emptyTitle}>
                    {mode === 'hot' ? 'Nothing trending yet' : 'Quiet right now'}
                  </Text>
                  <Text style={styles.emptySub}>
                    Be the first to drop a confession. Tap + below to write one.
                  </Text>
                </View>
              }
              ListFooterComponent={
                loadingMore ? (
                  <ActivityIndicator color={colors.accent} style={{ paddingVertical: spacing.lg }} />
                ) : undefined
              }
            />
          </GestureDetector>
        )}
      </ShufflingCardsPTR>
    </View>
  );
}

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const { width: screenWidth } = useWindowDimensions();
  const router = useRouter();
  const profile = useProfile();
  const { showNameNotice, dismissNameNotice } = useAuth();

  const [activeIndex, setActiveIndex] = useState(0);
  const [refreshSignal, setRefreshSignal] = useState(0);

  const pagerRef = useRef<React.ComponentRef<typeof Animated.ScrollView>>(null);
  const latestListRef = useRef<React.ComponentRef<typeof Animated.FlatList<Post>> | null>(null);
  const hotListRef = useRef<React.ComponentRef<typeof Animated.FlatList<Post>> | null>(null);
  const hasMountedRef = useRef(false);

  const scrollX = useSharedValue(0);
  const activeIndexSV = useSharedValue(0);
  const latestScrollY = useSharedValue(0);
  const hotScrollY = useSharedValue(0);
  const compactProgress = useSharedValue(0);

  const topPadding = insets.top + HEADER_ROW_HEIGHT + 8;
  const ptrTopOffset = insets.top + HEADER_ROW_HEIGHT - 2;

  useFocusEffect(
    useCallback(() => {
      if (!hasMountedRef.current) {
        hasMountedRef.current = true;
        return;
      }
      setRefreshSignal((s) => s + 1);
    }, []),
  );

  // Tapping Home on the bottom nav while already on Home scrolls the active feed to top
  useEffect(() => {
    return subscribeTabReselect('index', () => {
      const targetList = activeIndex === 0 ? latestListRef.current : hotListRef.current;
      targetList?.scrollToOffset({ offset: 0, animated: true });
    });
  }, [activeIndex]);

  // Smoothly collapse `nana` mark and center the smoked switcher pill while scrolled down
  useAnimatedReaction(
    () => (activeIndexSV.value === 0 ? latestScrollY.value : hotScrollY.value),
    (y) => {
      if (y > 32 && compactProgress.value < 0.5) {
        compactProgress.value = withTiming(1, { duration: 220, easing: COMPACT_EASING });
      } else if (y <= 18 && compactProgress.value > 0.5) {
        compactProgress.value = withTiming(0, { duration: 220, easing: COMPACT_EASING });
      }
    },
  );

  const onPagerScroll = useAnimatedScrollHandler({
    onScroll: (event) => {
      scrollX.value = event.contentOffset.x;
    },
  });

  const handleMomentumEnd = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const idx = Math.round(e.nativeEvent.contentOffset.x / Math.max(screenWidth, 1));
      const clamped = Math.max(0, Math.min(FEED_TABS.length - 1, idx));
      if (clamped !== activeIndex) {
        setActiveIndex(clamped);
        activeIndexSV.value = clamped;
        haptics.settle();
      }
    },
    [screenWidth, activeIndex, activeIndexSV],
  );

  const handleSelectTab = useCallback(
    (idx: number) => {
      if (idx === activeIndex) {
        // Tapping active tab glides cleanly back to the top
        const targetList = idx === 0 ? latestListRef.current : hotListRef.current;
        targetList?.scrollToOffset({ offset: 0, animated: true });
        haptics.tick();
        return;
      }
      setActiveIndex(idx);
      activeIndexSV.value = idx;
      pagerRef.current?.scrollTo({ x: idx * screenWidth, animated: true });
      haptics.tick();
    },
    [activeIndex, activeIndexSV, screenWidth],
  );

  const sliderStyle = useAnimatedStyle(() => {
    const progress = screenWidth > 0 ? scrollX.value / screenWidth : 0;
    const clamped = Math.max(0, Math.min(1, progress));
    return {
      transform: [{ translateX: clamped * (SEG_BTN_WIDTH + 2) }],
    };
  }, [screenWidth]);

  const brandAnimStyle = useAnimatedStyle(() => ({
    opacity: 1 - compactProgress.value,
    transform: [
      { translateY: -8 * compactProgress.value },
      { scale: 1 - 0.06 * compactProgress.value },
    ],
  }));

  const centerShift = Math.max(0, (screenWidth - spacing.lg * 2 - PILL_TOTAL_WIDTH) / 2);

  const pillAnimStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: -compactProgress.value * centerShift }],
  }), [centerShift]);

  const handlePressPost = useCallback(
    (id: string) => {
      router.push(`/post/${id}`);
    },
    [router],
  );

  const welcomeBanner =
    showNameNotice && profile ? (
      <View style={styles.welcomeBanner}>
        <View style={styles.welcomeCopy}>
          <Text style={styles.welcomeTitle}>
            You&apos;re <Text style={styles.welcomeName}>{profile.display_name}</Text>
          </Text>
          <Text style={styles.welcomeSub}>
            Anonymous by default. Change your name anytime in Profile.
          </Text>
        </View>
        <Pressable
          onPress={() => {
            dismissNameNotice();
            router.push('/edit-profile');
          }}
          style={styles.welcomeEditBtn}
        >
          <Text style={styles.welcomeEditText}>Edit</Text>
        </Pressable>
        <Pressable onPress={dismissNameNotice} hitSlop={8} accessibilityLabel="Dismiss welcome notice">
          <Ionicons name="close" size={18} color={colors.textSecondary} />
        </Pressable>
      </View>
    ) : null;

  return (
    <View style={styles.container}>
      {/* Horizontal Swipeable Feed Pager (Latest <-> Hot) flowing seamlessly beneath Soft Veil */}
      <Animated.ScrollView
        ref={pagerRef}
        horizontal
        pagingEnabled
        directionalLockEnabled
        showsHorizontalScrollIndicator={false}
        bounces={false}
        scrollEventThrottle={16}
        onScroll={onPagerScroll}
        onMomentumScrollEnd={handleMomentumEnd}
        style={{ flex: 1 }}
      >
        <FeedPage
          mode="latest"
          pageWidth={screenWidth}
          topPadding={topPadding}
          ptrTopOffset={ptrTopOffset}
          refreshSignal={refreshSignal}
          scrollY={latestScrollY}
          listRef={latestListRef}
          headerComponent={welcomeBanner}
          onPressPost={handlePressPost}
        />
        <FeedPage
          mode="hot"
          pageWidth={screenWidth}
          topPadding={topPadding}
          ptrTopOffset={ptrTopOffset}
          refreshSignal={refreshSignal}
          scrollY={hotScrollY}
          listRef={hotListRef}
          onPressPost={handlePressPost}
        />
      </Animated.ScrollView>

      {/* Editorial Soft Veil Top Header + Compact-on-scroll Smoked73 Switcher */}
      <SoftVeilHeader>
        <Animated.View pointerEvents="none" style={brandAnimStyle}>
          <Text style={styles.brand}>nana</Text>
        </Animated.View>

        <Animated.View style={[styles.segment, pillAnimStyle]}>
          <Animated.View pointerEvents="none" style={[styles.segSlider, sliderStyle]} />

          <Pressable
            style={styles.segBtn}
            onPress={() => handleSelectTab(0)}
            accessibilityRole="tab"
            accessibilityState={{ selected: activeIndex === 0 }}
          >
            <Ionicons
              name="sparkles"
              size={14}
              color={activeIndex === 0 ? '#F5B731' : colors.textTertiary}
            />
            <Text style={[styles.segText, activeIndex === 0 && styles.segTextActive]}>Latest</Text>
          </Pressable>

          <Pressable
            style={styles.segBtn}
            onPress={() => handleSelectTab(1)}
            accessibilityRole="tab"
            accessibilityState={{ selected: activeIndex === 1 }}
          >
            <Ionicons
              name="flame"
              size={14}
              color={activeIndex === 1 ? colors.accent : colors.textTertiary}
            />
            <Text style={[styles.segText, activeIndex === 1 && styles.segTextActive]}>Hot</Text>
          </Pressable>
        </Animated.View>
      </SoftVeilHeader>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  brand: {
    fontFamily: 'BricolageGrotesque_700Bold',
    fontSize: 25,
    color: colors.accent,
    letterSpacing: -0.9,
    textShadowColor: 'rgba(0, 0, 0, 0.72)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 10,
  },
  segment: {
    position: 'relative',
    flexDirection: 'row',
    backgroundColor: SMOKED_PILL_BG,
    borderWidth: 1,
    borderColor: SMOKED_PILL_BORDER,
    borderRadius: radius.pill,
    padding: 3,
    gap: 2,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.42,
    shadowRadius: 14,
    elevation: 6,
  },
  segSlider: {
    position: 'absolute',
    top: 3,
    bottom: 3,
    left: 3,
    width: SEG_BTN_WIDTH,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  segBtn: {
    width: SEG_BTN_WIDTH,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 6,
    borderRadius: radius.pill,
  },
  segText: {
    fontFamily: typography.bodyMed.fontFamily,
    fontSize: 13,
    color: colors.textTertiary,
  },
  segTextActive: {
    color: colors.textPrimary,
  },
  welcomeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  welcomeCopy: {
    flex: 1,
  },
  welcomeTitle: {
    fontFamily: typography.bodyMed.fontFamily,
    fontSize: 14,
    color: colors.textPrimary,
  },
  welcomeName: {
    fontFamily: typography.subhead.fontFamily,
    color: colors.accent,
  },
  welcomeSub: {
    fontFamily: typography.caption.fontFamily,
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
  },
  welcomeEditBtn: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceElevated,
  },
  welcomeEditText: {
    fontFamily: typography.meta.fontFamily,
    fontSize: 12,
    color: colors.textPrimary,
  },
  listContent: {
    paddingHorizontal: spacing.md,
    paddingBottom: 112,
    gap: spacing.sm,
  },
  columnWrap: {
    gap: spacing.sm,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xxl,
    gap: spacing.sm,
  },
  emptyTitle: {
    fontFamily: typography.subhead.fontFamily,
    fontSize: 16,
    color: colors.textPrimary,
    marginTop: spacing.xs,
  },
  emptySub: {
    fontFamily: typography.body.fontFamily,
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  retryBtn: {
    marginTop: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
  },
  retryText: {
    fontFamily: typography.bodyMed.fontFamily,
    fontSize: 14,
    color: colors.textPrimary,
  },
});
