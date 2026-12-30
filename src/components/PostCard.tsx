import React, { useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  useWindowDimensions,
  Pressable,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Animated, {
  FadeInDown,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import CardSurface from './CardSurface';
import ParallaxCardText from './ParallaxCardText';
import RollingCounter from './RollingCounter';
import { shouldUseDarkInk } from '@/constants/backgrounds';
import { radius, spacing, typography } from '@/constants/theme';
import { relativeTime, scaleFontSize, type Post } from '@/lib/postUtils';

const COLUMN_GAP = spacing.sm;
const HORIZONTAL_PADDING = spacing.md;
const FOOTER_HEIGHT = 42;

type Props = {
  post: Post;
  fullWidth?: boolean;
  interactiveTilt?: boolean;
  /** Optional grid index for subtle staggered fade-in entrance */
  enteringIndex?: number;
  onPress?: () => void;
};

export default function PostCard({
  post,
  fullWidth = false,
  interactiveTilt = false,
  enteringIndex,
  onPress,
}: Props) {
  const { width: screenWidth } = useWindowDimensions();
  const pressScale = useSharedValue(1);

  const cardWidth = fullWidth
    ? screenWidth - spacing.lg * 2
    : (screenWidth - HORIZONTAL_PADDING * 2 - COLUMN_GAP) / 2;

  const cardHeight = fullWidth ? cardWidth * 1.18 : cardWidth * 1.48;
  const variant = fullWidth ? 'hero' : 'grid';
  const fontSize = scaleFontSize(post.content.length, variant);
  const shade = post.card_shade ?? 'vivid';

  const isLight = useMemo(
    () => shouldUseDarkInk(post.background_type, post.background_value, shade),
    [post.background_type, post.background_value, shade],
  );

  const pressStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pressScale.value }],
  }));

  const badgeBg = isLight ? 'rgba(20, 17, 15, 0.12)' : 'rgba(0, 0, 0, 0.45)';
  const badgeFg = isLight ? '#14110F' : 'rgba(255, 255, 255, 0.92)';
  const footerBg = isLight ? 'rgba(20, 17, 15, 0.1)' : 'rgba(0, 0, 0, 0.56)';
  const footerPrimary = isLight ? '#14110F' : '#FFFFFF';
  const footerMuted = isLight ? 'rgba(20, 17, 15, 0.6)' : 'rgba(255, 255, 255, 0.65)';

  const cardBody = (
    <CardSurface
      backgroundType={post.background_type}
      backgroundValue={post.background_value}
      finish={post.card_finish}
      shade={shade}
      animationSeed={post.id}
      interactiveTilt={interactiveTilt}
      borderRadius={radius.card}
      style={{ width: cardWidth, height: cardHeight }}
    >
      {/* Top micro-badges */}
      <View style={styles.topRow}>
        {post.is_sensitive && (
          <View style={[styles.microBadge, { backgroundColor: badgeBg }]}>
            <Text style={[styles.microBadgeText, { color: badgeFg }]}>18+</Text>
          </View>
        )}
        {!post.allow_dms && (
          <View style={[styles.microBadge, { backgroundColor: badgeBg }]}>
            <Ionicons name="lock-closed-outline" size={10} color={badgeFg} />
          </View>
        )}
        {post.card_finish !== 'matte' && (
          <View style={[styles.microBadge, styles.finishBadge, { backgroundColor: badgeBg }]}>
            <Ionicons name="sparkles" size={10} color={badgeFg} />
          </View>
        )}
      </View>

      {/* 3D Floating Typography */}
      <View style={[styles.contentArea, fullWidth && styles.contentAreaHero]}>
        <ParallaxCardText
          fontSize={fontSize}
          lineHeight={fontSize * (fullWidth ? 1.3 : 1.36)}
          numberOfLines={fullWidth ? undefined : 9}
          variant={variant}
        >
          {post.content}
        </ParallaxCardText>
      </View>

      {/* Adaptive Bottom Stats Footer */}
      <View style={[styles.footer, { backgroundColor: footerBg }]}>
        <View style={styles.footerMeta}>
          <View style={styles.statGroup}>
            <Ionicons name="heart" size={11} color={footerPrimary} />
            <RollingCounter
              value={post.like_count}
              style={[styles.footerStat, { color: footerPrimary }]}
            />
          </View>
          <View style={styles.statGroup}>
            <Ionicons name="chatbubble" size={10} color={footerPrimary} />
            <RollingCounter
              value={post.reply_count}
              style={[styles.footerStat, { color: footerPrimary }]}
            />
          </View>
          <Text style={[styles.footerTime, { color: footerMuted }]}>
            {relativeTime(post.created_at)}
          </Text>
        </View>
      </View>
    </CardSurface>
  );

  if (!onPress) return cardBody;

  const entering =
    typeof enteringIndex === 'number'
      ? FadeInDown.delay(Math.min(enteringIndex, 8) * 38).duration(280)
      : undefined;

  return (
    <Animated.View entering={entering}>
      <Animated.View style={pressStyle}>
        <Pressable
          onPress={onPress}
          onPressIn={() => {
            pressScale.value = withSpring(0.962, { damping: 16, stiffness: 360 });
          }}
          onPressOut={() => {
            pressScale.value = withSpring(1, { damping: 14, stiffness: 280 });
          }}
          accessibilityRole="button"
          accessibilityLabel={`Confession: ${post.content.slice(0, 60)}`}
        >
          {cardBody}
        </Pressable>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  topRow: {
    position: 'absolute',
    top: spacing.sm + 2,
    left: spacing.sm + 2,
    right: spacing.sm + 2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    zIndex: 2,
  },
  microBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
    flexDirection: 'row',
    alignItems: 'center',
  },
  finishBadge: {
    marginLeft: 'auto',
  },
  microBadgeText: {
    fontFamily: typography.captionMed.fontFamily,
    fontSize: 9,
    letterSpacing: 0.4,
  },
  contentArea: {
    flex: 1,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xl,
    paddingBottom: spacing.sm,
    justifyContent: 'center',
  },
  contentAreaHero: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xxl,
    paddingBottom: spacing.lg,
  },
  footer: {
    height: FOOTER_HEIGHT,
    paddingHorizontal: spacing.md,
    justifyContent: 'center',
  },
  footerMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm + 2,
  },
  statGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  footerStat: {
    fontFamily: typography.captionMed.fontFamily,
    fontSize: typography.caption.size,
  },
  footerTime: {
    fontFamily: typography.caption.fontFamily,
    fontSize: typography.caption.size,
    marginLeft: 'auto',
  },
});
