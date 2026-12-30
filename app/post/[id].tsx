import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Animated, {
  FadeInDown,
  LinearTransition,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { colors, radius, spacing, tabularNums, typography } from '@/constants/theme';
import { supabase } from '@/lib/supabase';
import { relativeTime, type Post } from '@/lib/postUtils';
import { useProfile } from '@/context/AuthContext';
import { useLike } from '@/hooks/useLike';
import { useReplyThread } from '@/hooks/useReplyThread';
import { useKeyboardAvoidance } from '@/hooks/useKeyboardAvoidance';
import { openOrCreateChat } from '@/hooks/useChat';
import { blockUser } from '@/hooks/useSafety';
import { haptics } from '@/lib/haptics';
import PostCard from '@/components/PostCard';
import ReplyCard from '@/components/ReplyCard';
import ReplyComposer from '@/components/ReplyComposer';
import ReportModal from '@/components/ReportModal';
import AnimatedHeartButton from '@/components/AnimatedHeartButton';
import RollingCounter from '@/components/RollingCounter';

export default function PostDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const profile = useProfile();

  const [post, setPost] = useState<Post | null>(null);
  const [loadingPost, setLoadingPost] = useState(true);
  const [replyTarget, setReplyTarget] = useState<Post | null>(null);
  const [startingChat, setStartingChat] = useState(false);
  const [reportTarget, setReportTarget] = useState<Post | null>(null);
  const {
    containerRef,
    keyboardVisible,
    paddingBottom: keyboardPaddingBottom,
    onContainerLayout,
  } = useKeyboardAvoidance();
  const lastHeroTapRef = useRef(0);
  const heartBurstScale = useSharedValue(0);
  const heartBurstOpacity = useSharedValue(0);

  const heartBurstStyle = useAnimatedStyle(() => ({
    opacity: heartBurstOpacity.value,
    transform: [{ scale: heartBurstScale.value }],
  }));

  const loadPost = useCallback(async () => {
    if (!id) return;
    setLoadingPost(true);
    const { data } = await supabase.from('posts').select('*').eq('id', id).maybeSingle();
    setPost(data ?? null);
    setLoadingPost(false);
  }, [id]);

  useEffect(() => {
    loadPost();
  }, [loadPost]);

  const { liked, likeCount, toggle: toggleLike } = useLike(post?.id ?? '', post?.like_count ?? 0);
  const { groups, loading: loadingReplies, refresh: refreshReplies } = useReplyThread(id ?? '');

  const isOwnPost = Boolean(profile && post && profile.id === post.user_id);

  const handleHeroTap = () => {
    const now = Date.now();
    if (now - lastHeroTapRef.current < 320) {
      if (!liked) {
        toggleLike();
      } else {
        haptics.pop();
      }
      heartBurstScale.value = 0.35;
      heartBurstOpacity.value = 1;
      heartBurstScale.value = withSequence(
        withSpring(1.22, { damping: 10, stiffness: 320 }),
        withDelay(280, withTiming(1.45, { duration: 200 })),
      );
      heartBurstOpacity.value = withDelay(300, withTiming(0, { duration: 220 }));
      lastHeroTapRef.current = 0;
    } else {
      lastHeroTapRef.current = now;
    }
  };

  const handleStartChat = async (target: Post) => {
    if (!profile || startingChat) return;
    haptics.thud();
    setStartingChat(true);
    try {
      const chatId = await openOrCreateChat(target, profile.id, profile.display_name);
      router.push(`/chat/${chatId}`);
    } catch (err) {
      Alert.alert('Cannot start chat', err instanceof Error ? err.message : 'Try again.');
    } finally {
      setStartingChat(false);
    }
  };

  const handleDeletePost = (target: Post) => {
    Alert.alert(
      target.depth === 0 ? 'Delete confession?' : 'Delete reply?',
      'This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            const { error } = await supabase.from('posts').delete().eq('id', target.id);
            if (error) {
              Alert.alert('Error', error.message);
              return;
            }
            if (target.depth === 0) router.back();
            else {
              refreshReplies();
              loadPost();
            }
          },
        },
      ],
    );
  };

  const handlePostMenu = (target: Post) => {
    if (!profile) return;
    if (target.user_id === profile.id) {
      Alert.alert('Options', undefined, [
        { text: 'Delete', style: 'destructive', onPress: () => handleDeletePost(target) },
        { text: 'Cancel', style: 'cancel' },
      ]);
      return;
    }

    Alert.alert(target.display_name, undefined, [
      {
        text: 'Report',
        onPress: () => setReportTarget(target),
      },
      {
        text: 'Block user',
        style: 'destructive',
        onPress: async () => {
          try {
            await blockUser(profile.id, target.user_id);
            Alert.alert('Blocked', 'You will no longer see posts or messages from this person.');
            if (target.depth === 0) router.back();
            else refreshReplies();
          } catch (err) {
            Alert.alert('Error', err instanceof Error ? err.message : 'Could not block user.');
          }
        },
      },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  if (loadingPost) {
    return (
      <View style={[styles.container, styles.center, { paddingTop: insets.top }]}>
        <ActivityIndicator color={colors.accent} size="large" />
      </View>
    );
  }

  if (!post) {
    return (
      <View style={[styles.container, styles.center, { paddingTop: insets.top }]}>
        <Text style={styles.emptyTitle}>Confession not found</Text>
        <Pressable style={styles.backFallback} onPress={() => router.back()}>
          <Text style={styles.backFallbackText}>Go back</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View
      ref={containerRef}
      onLayout={onContainerLayout}
      style={[
        styles.container,
        {
          paddingTop: insets.top,
          paddingBottom: keyboardPaddingBottom,
        },
      ]}
    >
      {/* Header */}
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={10} accessibilityLabel="Back">
          <Ionicons name="chevron-back" size={26} color={colors.textPrimary} />
        </Pressable>

        <View style={styles.headerMeta}>
          <Text style={styles.authorName} numberOfLines={1}>
            {post.display_name}
          </Text>
          <Text style={styles.metaSub}>
            {relativeTime(post.created_at)}
            {post.location_label ? ` · ${post.location_label}` : ''}
          </Text>
        </View>

        <Pressable
          onPress={() => handlePostMenu(post)}
          hitSlop={10}
          accessibilityLabel="Post options"
        >
          <Ionicons name="ellipsis-horizontal" size={22} color={colors.textPrimary} />
        </Pressable>
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Full-width interactive confession card (double-tap to like!) */}
        <Pressable style={styles.cardWrap} onPress={handleHeroTap}>
          <PostCard post={{ ...post, like_count: likeCount }} fullWidth interactiveTilt />
          <Animated.View pointerEvents="none" style={[styles.heartBurstOverlay, heartBurstStyle]}>
            <Ionicons name="heart" size={78} color={colors.accent} />
          </Animated.View>
        </Pressable>

        {/* Action row */}
        <View style={styles.actionRow}>
          <AnimatedHeartButton liked={liked} count={likeCount} onPress={toggleLike} />

          <Pressable
            style={styles.actionPill}
            onPress={() => {
              haptics.tick();
              setReplyTarget(null);
            }}
          >
            <Ionicons name="arrow-undo-outline" size={17} color={colors.textPrimary} />
            <RollingCounter value={post.reply_count} style={styles.actionText} />
            <Text style={styles.actionText}>Replies</Text>
          </Pressable>

          {!isOwnPost && post.allow_dms ? (
            <Pressable
              style={[styles.actionPill, styles.dmBtn]}
              onPress={() => handleStartChat(post)}
              disabled={startingChat}
            >
              {startingChat ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <>
                  <Ionicons name="chatbubble-ellipses" size={16} color="#FFFFFF" />
                  <Text style={styles.dmBtnText}>Message</Text>
                </>
              )}
            </Pressable>
          ) : !isOwnPost ? (
            <View style={[styles.actionPill, styles.dmClosed]}>
              <Ionicons name="lock-closed-outline" size={14} color={colors.textSecondary} />
              <Text style={styles.dmClosedText}>Replies only</Text>
            </View>
          ) : null}
        </View>

        {/* Thread section */}
        <View style={styles.threadHeader}>
          <Text style={styles.threadTitle}>Replies</Text>
          {post.reply_count > 0 && (
            <Text style={styles.threadCount}>{post.reply_count}</Text>
          )}
        </View>

        {loadingReplies ? (
          <ActivityIndicator color={colors.accent} style={{ marginVertical: spacing.xl }} />
        ) : groups.length === 0 ? (
          <Text style={styles.noReplies}>No replies yet. Start the conversation below.</Text>
        ) : (
          <View style={styles.threadList}>
            {groups.map(({ l1, l2s }) => (
              <Animated.View
                key={l1.id}
                entering={FadeInDown.duration(240)}
                layout={LinearTransition.springify().damping(18).stiffness(220)}
                style={styles.group}
              >
                <ReplyCard
                  reply={l1}
                  isOwn={profile?.id === l1.user_id}
                  isOp={l1.user_id === post.user_id}
                  onReplyTap={(r) => {
                    haptics.tick();
                    setReplyTarget(r);
                  }}
                  onChatTap={handleStartChat}
                  onMenuTap={handlePostMenu}
                />

                {l2s.length > 0 && (
                  <View style={styles.l2Stack}>
                    {l2s.map((l2) => (
                      <Animated.View key={l2.id} entering={FadeInDown.duration(220)}>
                        <ReplyCard
                          reply={l2}
                          isL2
                          isOwn={profile?.id === l2.user_id}
                          isOp={l2.user_id === post.user_id}
                          onMenuTap={handlePostMenu}
                        />
                      </Animated.View>
                    ))}
                  </View>
                )}
              </Animated.View>
            ))}
          </View>
        )}
      </ScrollView>

      {/* Sticky retargetable composer */}
      <View style={{ paddingBottom: keyboardVisible ? 4 : Math.max(insets.bottom, 6) }}>
        <ReplyComposer
          rootPostId={post.id}
          replyTarget={replyTarget}
          onClearTarget={() => setReplyTarget(null)}
          onPosted={() => {
            setReplyTarget(null);
            refreshReplies();
            loadPost();
          }}
        />
      </View>

      {profile && reportTarget && (
        <ReportModal
          visible={Boolean(reportTarget)}
          onClose={() => setReportTarget(null)}
          reporterId={profile.id}
          targetType="post"
          targetPostId={reportTarget.id}
          targetUserId={reportTarget.user_id}
          targetName={reportTarget.display_name}
          onSubmitted={(didBlock) => {
            if (didBlock && reportTarget.depth === 0) router.back();
            else refreshReplies();
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  center: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
  },
  emptyTitle: {
    fontFamily: typography.subhead.fontFamily,
    fontSize: 16,
    color: colors.textPrimary,
  },
  backFallback: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
  },
  backFallbackText: {
    fontFamily: typography.bodyMed.fontFamily,
    color: colors.textPrimary,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.borderSubtle,
    gap: spacing.sm,
  },
  headerMeta: {
    flex: 1,
    alignItems: 'center',
  },
  authorName: {
    fontFamily: typography.subhead.fontFamily,
    fontSize: 15,
    color: colors.textPrimary,
  },
  metaSub: {
    fontFamily: typography.caption.fontFamily,
    fontSize: 11,
    color: colors.textSecondary,
    ...tabularNums,
  },
  scrollContent: {
    paddingBottom: spacing.xxl,
  },
  cardWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: spacing.md,
  },
  heartBurstOverlay: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.accent,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.5,
    shadowRadius: 14,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
    gap: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.borderSubtle,
  },
  actionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
  },
  actionPillActive: {
    backgroundColor: colors.accentSoft,
  },
  actionText: {
    fontFamily: typography.bodyMed.fontFamily,
    fontSize: 13,
    color: colors.textPrimary,
    ...tabularNums,
  },
  dmBtn: {
    marginLeft: 'auto',
    backgroundColor: colors.accent,
  },
  dmBtnText: {
    fontFamily: typography.subhead.fontFamily,
    fontSize: 13,
    color: '#FFFFFF',
  },
  dmClosed: {
    marginLeft: 'auto',
    backgroundColor: colors.surfaceAlt,
  },
  dmClosedText: {
    fontFamily: typography.caption.fontFamily,
    fontSize: 12,
    color: colors.textSecondary,
  },
  threadHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xs,
  },
  threadTitle: {
    fontFamily: typography.subhead.fontFamily,
    fontSize: 15,
    color: colors.textPrimary,
  },
  threadCount: {
    fontFamily: typography.captionMed.fontFamily,
    fontSize: 12,
    color: colors.textTertiary,
    ...tabularNums,
  },
  noReplies: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.lg,
    fontFamily: typography.body.fontFamily,
    fontSize: 13,
    color: colors.textSecondary,
  },
  threadList: {
    paddingHorizontal: spacing.lg,
  },
  group: {
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.borderSubtle,
  },
  l2Stack: {
    marginTop: spacing.md,
    marginLeft: 4,
    paddingLeft: spacing.md,
    borderLeftWidth: 1.5,
    borderLeftColor: colors.border,
    gap: spacing.md,
  },
});
