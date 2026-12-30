import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, radius, spacing, typography } from '@/constants/theme';
import { angleToGradientPoints, parseGradientColors } from '@/constants/backgrounds';
import { relativeTime, type Post } from '@/lib/postUtils';
import { useLike } from '@/hooks/useLike';
import AnimatedHeartButton from './AnimatedHeartButton';

type Props = {
  reply: Post;
  isL2?: boolean;
  isOwn?: boolean;
  onReplyTap?: (reply: Post) => void;
  onChatTap?: (reply: Post) => void;
  onMenuTap?: (reply: Post) => void;
};

const DEFAULT_REPLY_GRADIENT: [string, string] = ['#221418', '#130C0E'];

export default function ReplyCard({
  reply,
  isL2 = false,
  isOwn = false,
  onReplyTap,
  onChatTap,
  onMenuTap,
}: Props) {
  const { liked, likeCount, toggle } = useLike(reply.id, reply.like_count);

  const gradientColors =
    reply.background_type === 'gradient'
      ? parseGradientColors(reply.background_value, DEFAULT_REPLY_GRADIENT)
      : DEFAULT_REPLY_GRADIENT;
  const pts = angleToGradientPoints(0);

  const canDmL1 = !isL2 && !isOwn && reply.allow_dms && Boolean(onChatTap);

  const likePill = (
    <AnimatedHeartButton liked={liked} count={likeCount} onPress={toggle} size="sm" />
  );

  // L2: compact solid box, no L3 reply, no DM button
  if (isL2) {
    return (
      <View style={styles.l2Card}>
        <View style={styles.row}>
          <Text style={styles.l2Username}>{reply.display_name}</Text>
          <View style={styles.headerRight}>
            <Text style={styles.l2Timestamp}>{relativeTime(reply.created_at)}</Text>
            {onMenuTap && (
              <Pressable
                onPress={() => onMenuTap(reply)}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel="Reply options"
              >
                <Ionicons name="ellipsis-vertical" size={13} color={colors.textSecondary} />
              </Pressable>
            )}
          </View>
        </View>
        <Text style={styles.l2Content}>{reply.content}</Text>
        <View style={styles.l2Footer}>{likePill}</View>
      </View>
    );
  }

  // L1: header on black + muted gradient frame + Chat (if allowed) / Reply / Like
  return (
    <View style={styles.l1Card}>
      <View style={styles.l1Header}>
        <Text style={styles.l1Username} numberOfLines={1}>
          {reply.display_name}
        </Text>
        <View style={styles.headerRight}>
          <Text style={styles.l1Timestamp}>{relativeTime(reply.created_at)}</Text>
          {onMenuTap && (
            <Pressable
              onPress={() => onMenuTap(reply)}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="Reply options"
            >
              <Ionicons name="ellipsis-vertical" size={14} color={colors.textSecondary} />
            </Pressable>
          )}
        </View>
      </View>

      <LinearGradient
        colors={gradientColors}
        start={pts.start}
        end={pts.end}
        style={styles.l1Frame}
      >
        <View style={styles.l1ContentRow}>
          <Text style={styles.l1Content}>{reply.content}</Text>
        </View>

        <View style={styles.l1Footer}>
          <View style={styles.leftPills}>
            {canDmL1 ? (
              <Pressable
                style={styles.pill}
                onPress={() => onChatTap?.(reply)}
                accessibilityRole="button"
                accessibilityLabel={`Start private chat with ${reply.display_name}`}
              >
                <Ionicons name="chatbubble-outline" size={12} color="rgba(255,255,255,0.8)" />
                <Text style={styles.pillCount}>DM</Text>
              </Pressable>
            ) : !reply.allow_dms && !isOwn ? (
              <View style={[styles.pill, styles.pillMuted]}>
                <Ionicons name="lock-closed-outline" size={11} color="rgba(255,255,255,0.4)" />
                <Text style={styles.pillMutedText}>No DMs</Text>
              </View>
            ) : null}

            {onReplyTap && (
              <Pressable
                style={styles.pill}
                onPress={() => onReplyTap(reply)}
                accessibilityRole="button"
                accessibilityLabel="Reply to this comment"
              >
                <Ionicons name="arrow-undo-outline" size={12} color="rgba(255,255,255,0.8)" />
                <Text style={styles.pillCount}>{reply.reply_count}</Text>
              </Pressable>
            )}
          </View>

          {likePill}
        </View>
      </LinearGradient>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  leftPills: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 26,
    paddingHorizontal: 9,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 13,
  },
  pillActive: {
    backgroundColor: 'rgba(255, 56, 92, 0.28)',
  },
  pillMuted: {
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  pillCount: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 11,
    color: 'rgba(255,255,255,0.8)',
  },
  pillMutedText: {
    fontFamily: 'DMSans_500Medium',
    fontSize: 10,
    color: 'rgba(255,255,255,0.4)',
  },
  pillCountActive: {
    color: colors.accent,
  },
  l1Card: {
    width: '100%',
    gap: 5,
  },
  l1Header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
  },
  l1Username: {
    flex: 1,
    fontFamily: typography.captionMed.fontFamily,
    fontSize: 11,
    color: 'rgba(255,255,255,0.72)',
  },
  l1Timestamp: {
    fontFamily: typography.caption.fontFamily,
    fontSize: 11,
    color: 'rgba(255,255,255,0.55)',
  },
  l1Frame: {
    width: '100%',
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.08)',
    overflow: 'hidden',
  },
  l1ContentRow: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
  },
  l1Content: {
    fontFamily: typography.bodyMed.fontFamily,
    fontSize: 14,
    lineHeight: 20,
    color: colors.textPrimary,
  },
  l1Footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.sm + 2,
    paddingTop: 4,
  },
  l2Card: {
    width: '100%',
    backgroundColor: colors.surface,
    borderRadius: radius.sm + 2,
    padding: spacing.sm + 2,
    gap: 6,
  },
  l2Username: {
    fontFamily: typography.captionMed.fontFamily,
    fontSize: 11,
    color: 'rgba(255,255,255,0.65)',
  },
  l2Timestamp: {
    fontFamily: typography.caption.fontFamily,
    fontSize: 11,
    color: 'rgba(255,255,255,0.45)',
  },
  l2Content: {
    fontFamily: typography.body.fontFamily,
    fontSize: 13,
    lineHeight: 19,
    color: 'rgba(255,255,255,0.9)',
  },
  l2Footer: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
});
