import React, { useState, useCallback, useRef } from 'react';
import {
  View,
  Text,
  FlatList,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
  Platform,
  useWindowDimensions,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Animated, {
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { colors, radius, spacing, typography } from '@/constants/theme';
import { haptics } from '@/lib/haptics';
import { useAuth, useProfile } from '@/context/AuthContext';
import { useFeed, type FeedMode } from '@/hooks/useFeed';
import PostCard from '@/components/PostCard';
import SkeletonFeed from '@/components/SkeletonFeed';

const FEED_TABS: FeedMode[] = ['latest', 'hot'];
const SEG_BTN_WIDTH = 86;

function FeedPage({
  mode,
  pageWidth,
  refreshSignal,
  onPressPost,
  onScrollDirection,
}: {
  mode: FeedMode;
  pageWidth: number;
  refreshSignal: number;
  onPressPost: (id: string) => void;
  onScrollDirection: (scrollingDown: boolean) => void;
}) {
  const { posts, loading, refreshing, loadingMore, error, refresh, silentRefresh, loadMore } =
    useFeed(mode);
  const lastSignalRef = useRef(refreshSignal);
  const lastYRef = useRef(0);

  React.useEffect(() => {
    if (refreshSignal !== lastSignalRef.current) {
      lastSignalRef.current = refreshSignal;
      silentRefresh();
    }
  }, [refreshSignal, silentRefresh]);

  if (loading && posts.length === 0) {
    return (
      <View style={{ width: pageWidth, flex: 1 }}>
        <SkeletonFeed />
      </View>
    );
  }

  if (error && posts.length === 0) {
    return (
      <View style={[styles.center, { width: pageWidth }]}>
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
      <FlatList
        data={posts}
        keyExtractor={(item) => item.id}
        numColumns={2}
        nestedScrollEnabled
        columnWrapperStyle={styles.columnWrap}
        contentContainerStyle={[styles.listContent, posts.length === 0 && { flex: 1 }]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={refresh}
            tintColor={colors.accent}
          />
        }
        onEndReached={loadMore}
        onEndReachedThreshold={0.4}
        scrollEventThrottle={16}
        onScroll={(e) => {
          const y = e.nativeEvent.contentOffset.y;
          const dy = y - lastYRef.current;
          if (y < 24) {
            onScrollDirection(false);
          } else if (dy > 10) {
            onScrollDirection(true);
          } else if (dy < -10) {
            onScrollDirection(false);
          }
          lastYRef.current = y;
        }}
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
              size={38}
              color={colors.textTertiary}
            />
            <Text style={styles.emptyTitle}>
              {mode === 'hot' ? 'Nothing trending yet' : 'Quiet right now'}
            </Text>
            <Text style={styles.emptySub}>
              Be the first to drop a confession — tap the + button below.
            </Text>
          </View>
        }
        ListFooterComponent={
          loadingMore ? (
            <ActivityIndicator color={colors.accent} style={{ paddingVertical: spacing.lg }} />
          ) : undefined
        }
      />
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
  const hasMountedRef = useRef(false);
  const scrollX = useSharedValue(0);
  const fabHidden = useSharedValue(0);

  const handleScrollDirection = useCallback(
    (scrollingDown: boolean) => {
      fabHidden.value = scrollingDown
        ? withTiming(1, { duration: 200 })
        : withSpring(0, { damping: 16, stiffness: 260 });
    },
    [fabHidden],
  );

  const fabAnimStyle = useAnimatedStyle(() => ({
    opacity: 1 - fabHidden.value * 0.9,
    transform: [
      { translateY: fabHidden.value * 76 },
      { scale: 1 - fabHidden.value * 0.28 },
    ],
  }));

  // Quietly refresh feeds when returning from Composer / PostDetail
  useFocusEffect(
    useCallback(() => {
      if (!hasMountedRef.current) {
        hasMountedRef.current = true;
        return;
      }
      setRefreshSignal((s) => s + 1);
    }, []),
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
        handleScrollDirection(false);
        haptics.settle();
      }
    },
    [screenWidth, activeIndex],
  );

  const handleSelectTab = useCallback(
    (idx: number) => {
      if (idx === activeIndex) return;
      setActiveIndex(idx);
      handleScrollDirection(false);
      pagerRef.current?.scrollTo({ x: idx * screenWidth, animated: true });
      haptics.tick();
    },
    [activeIndex, screenWidth],
  );

  // Live sliding active pill tracks finger drag 1:1
  const sliderStyle = useAnimatedStyle(() => {
    const progress = screenWidth > 0 ? scrollX.value / screenWidth : 0;
    const clamped = Math.max(0, Math.min(1, progress));
    return {
      transform: [{ translateX: clamped * (SEG_BTN_WIDTH + 2) }],
    };
  }, [screenWidth]);

  const handlePressPost = useCallback(
    (id: string) => {
      router.push(`/post/${id}`);
    },
    [router],
  );

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Top bar: Nana mark + live-sliding Latest/Hot pill switch */}
      <View style={styles.header}>
        <Text style={styles.brand}>nana</Text>

        <View style={styles.segment}>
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
              color={activeIndex === 0 ? colors.textPrimary : colors.textSecondary}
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
              color={activeIndex === 1 ? colors.accent : colors.textSecondary}
            />
            <Text style={[styles.segText, activeIndex === 1 && styles.segTextActive]}>Hot</Text>
          </Pressable>
        </View>
      </View>

      {/* First-launch generated display name notice (dismissible) */}
      {showNameNotice && profile && (
        <View style={styles.welcomeBanner}>
          <View style={styles.welcomeCopy}>
            <Text style={styles.welcomeTitle}>
              You&apos;re <Text style={styles.welcomeName}>{profile.display_name}</Text>
            </Text>
            <Text style={styles.welcomeSub}>
              Anonymous by default — change your name anytime in Profile.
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
      )}

      {/* Horizontal Swipeable Feed Pager (Latest <-> Hot) */}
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
          refreshSignal={refreshSignal}
          onPressPost={handlePressPost}
          onScrollDirection={handleScrollDirection}
        />
        <FeedPage
          mode="hot"
          pageWidth={screenWidth}
          refreshSignal={refreshSignal}
          onPressPost={handlePressPost}
          onScrollDirection={handleScrollDirection}
        />
      </Animated.ScrollView>

      {/* Auto-tucking Compose FAB — Home tab only */}
      <Animated.View style={[styles.fabWrap, fabAnimStyle]}>
        <Pressable
          style={styles.fab}
          onPress={() => {
            haptics.pop();
            router.push('/compose');
          }}
          accessibilityRole="button"
          accessibilityLabel="Create a new confession"
        >
          <Ionicons name="add" size={28} color="#FFFFFF" />
        </Pressable>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm + 2,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.borderSubtle,
  },
  brand: {
    fontFamily: typography.display.fontFamily,
    fontSize: 24,
    color: colors.accent,
    letterSpacing: -1,
  },
  segment: {
    position: 'relative',
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: radius.pill,
    padding: 3,
    gap: 2,
  },
  segSlider: {
    position: 'absolute',
    top: 3,
    bottom: 3,
    left: 3,
    width: SEG_BTN_WIDTH,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceElevated,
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
    color: colors.textSecondary,
  },
  segTextActive: {
    color: colors.textPrimary,
  },
  welcomeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginHorizontal: spacing.md,
    marginTop: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  welcomeCopy: {
    flex: 1,
  },
  welcomeTitle: {
    fontFamily: typography.bodyMed.fontFamily,
    fontSize: 13,
    color: colors.textPrimary,
  },
  welcomeName: {
    fontFamily: typography.subhead.fontFamily,
    color: colors.accent,
  },
  welcomeSub: {
    fontFamily: typography.caption.fontFamily,
    fontSize: 11,
    color: colors.textSecondary,
    marginTop: 2,
  },
  welcomeEditBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceElevated,
  },
  welcomeEditText: {
    fontFamily: typography.captionMed.fontFamily,
    fontSize: 11,
    color: colors.textPrimary,
  },
  listContent: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    paddingBottom: 96,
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
    fontSize: 13,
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
    fontSize: 13,
    color: colors.textPrimary,
  },
  fabWrap: {
    position: 'absolute',
    right: spacing.lg,
    bottom: spacing.lg,
  },
  fab: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.accent,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 8,
  },
});
