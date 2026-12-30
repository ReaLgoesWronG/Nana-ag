import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, spacing, tabularNums, typography } from '@/constants/theme';
import { relativeTime, type Post } from '@/lib/postUtils';
import { useLike } from '@/hooks/useLike';
import AnimatedHeartButton from './AnimatedHeartButton';

type Props = {
  reply: Post;
  isL2?: boolean;
  isOwn?: boolean;
  isOp?: boolean;
  onReplyTap?: (reply: Post) => void;
  onChatTap?: (reply: Post) => void;
  onMenuTap?: (reply: Post) => void;
};

export default function ReplyCard({
  reply,
  isL2 = false,
  isOwn = false,
  isOp = false,
  onReplyTap,
  onChatTap,
  onMenuTap,
}: Props) {
  const { liked, likeCount, toggle } = useLike(reply.id, reply.like_count);
  const canDmL1 = !isL2 && !isOwn && reply.allow_dms && Boolean(onChatTap);

  // L2: quiet nested typographic reply (no L3, no DM)
  if (isL2) {
    return (
      <View style={styles.l2Row}>
        <View style={styles.headerRow}>
          <View style={styles.authorMeta}>
            <Text style={styles.l2Username} numberOfLines={1}>
              {reply.display_name}
            </Text>
            {isOp && (
              <View style={styles.opBadge}>
                <Text style={styles.opBadgeText}>OP</Text>
              </View>
            )}
            <Text style={styles.dot}>·</Text>
            <Text style={styles.timestamp}>{relativeTime(reply.created_at)}</Text>
          </View>

          {onMenuTap && (
            <Pressable
              onPress={() => onMenuTap(reply)}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="Reply options"
            >
              <Ionicons name="ellipsis-horizontal" size={15} color={colors.textTertiary} />
            </Pressable>
          )}
        </View>

        <Text style={styles.l2Content}>{reply.content}</Text>

        <View style={styles.l2Actions}>
          <AnimatedHeartButton
            liked={liked}
            count={likeCount}
            onPress={toggle}
            size="sm"
            style={styles.quietHeart}
          />
        </View>
      </View>
    );
  }

  // L1: editorial typographic thread row on true black
  return (
    <View style={styles.l1Row}>
      <View style={styles.headerRow}>
        <View style={styles.authorMeta}>
          <Text style={styles.l1Username} numberOfLines={1}>
            {reply.display_name}
          </Text>
          {isOp && (
            <View style={styles.opBadge}>
              <Text style={styles.opBadgeText}>OP</Text>
            </View>
          )}
          <Text style={styles.dot}>·</Text>
          <Text style={styles.timestamp}>{relativeTime(reply.created_at)}</Text>
        </View>

        {onMenuTap && (
          <Pressable
            onPress={() => onMenuTap(reply)}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Reply options"
          >
            <Ionicons name="ellipsis-horizontal" size={16} color={colors.textTertiary} />
          </Pressable>
        )}
      </View>

      <Text style={styles.l1Content}>{reply.content}</Text>

      <View style={styles.l1Actions}>
        <AnimatedHeartButton
          liked={liked}
          count={likeCount}
          onPress={toggle}
          size="sm"
          style={styles.quietHeart}
        />

        {onReplyTap && (
          <Pressable
            style={styles.inlineAction}
            onPress={() => onReplyTap(reply)}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel="Reply to this comment"
          >
            <Ionicons name="arrow-undo-outline" size={13} color={colors.textSecondary} />
            <Text style={styles.inlineActionText}>
              {reply.reply_count > 0 ? reply.reply_count : 'Reply'}
            </Text>
          </Pressable>
        )}

        <View style={styles.actionRight}>
          {canDmL1 ? (
            <Pressable
              style={styles.dmPill}
              onPress={() => onChatTap?.(reply)}
              hitSlop={4}
              accessibilityRole="button"
              accessibilityLabel={`Start private chat with ${reply.display_name}`}
            >
              <Ionicons name="chatbubble-outline" size={12} color={colors.textPrimary} />
              <Text style={styles.dmPillText}>DM</Text>
            </Pressable>
          ) : !reply.allow_dms && !isOwn ? (
            <View style={styles.dmMuted}>
              <Ionicons name="lock-closed-outline" size={11} color={colors.textTertiary} />
              <Text style={styles.dmMutedText}>DMs off</Text>
            </View>
          ) : null}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  l1Row: {
    width: '100%',
  },
  l2Row: {
    width: '100%',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  authorMeta: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  l1Username: {
    fontFamily: typography.subhead.fontFamily,
    fontSize: 13,
    color: colors.textPrimary,
    flexShrink: 1,
  },
  l2Username: {
    fontFamily: typography.subhead.fontFamily,
    fontSize: 12,
    color: '#E5E5EA',
    flexShrink: 1,
  },
  opBadge: {
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: radius.pill,
    backgroundColor: colors.accentSoft,
  },
  opBadgeText: {
    fontFamily: typography.headline.fontFamily,
    fontSize: 11,
    lineHeight: 13,
    color: colors.accent,
  },
  dot: {
    fontFamily: typography.caption.fontFamily,
    fontSize: 12,
    color: colors.textTertiary,
  },
  timestamp: {
    fontFamily: typography.caption.fontFamily,
    fontSize: 12,
    color: colors.textTertiary,
    ...tabularNums,
  },
  l1Content: {
    marginTop: 5,
    fontFamily: typography.body.fontFamily,
    fontSize: 15,
    lineHeight: 22,
    color: '#F2F2F5',
  },
  l2Content: {
    marginTop: 4,
    fontFamily: typography.body.fontFamily,
    fontSize: 14,
    lineHeight: 20,
    color: '#E4E4E9',
  },
  l1Actions: {
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  l2Actions: {
    marginTop: 6,
    flexDirection: 'row',
    alignItems: 'center',
  },
  quietHeart: {
    backgroundColor: 'transparent',
    paddingHorizontal: 4,
    height: 26,
  },
  inlineAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 4,
    paddingHorizontal: 4,
  },
  inlineActionText: {
    fontFamily: typography.captionMed.fontFamily,
    fontSize: 12,
    color: colors.textSecondary,
    ...tabularNums,
  },
  actionRight: {
    marginLeft: 'auto',
    flexDirection: 'row',
    alignItems: 'center',
  },
  dmPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderStrong,
  },
  dmPillText: {
    fontFamily: typography.captionMed.fontFamily,
    fontSize: 12,
    color: colors.textPrimary,
  },
  dmMuted: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  dmMutedText: {
    fontFamily: typography.caption.fontFamily,
    fontSize: 11,
    color: colors.textTertiary,
  },
});
