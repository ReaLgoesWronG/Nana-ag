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
import { getCardFontSpec } from '@/constants/cardFonts';
import { radius, spacing, tabularNums, typography } from '@/constants/theme';
import { relativeTime, scaleFontSize, type Post } from '@/lib/postUtils';

const COLUMN_GAP = spacing.sm;
const HORIZONTAL_PADDING = spacing.md;
const FOOTER_HEIGHT = 40;

type Props = {
  post: Post;
  fullWidth?: boolean;
  hideFooter?: boolean;
  interactiveTilt?: boolean;
  enteringIndex?: number;
  onPress?: () => void;
};

export default function PostCard({
  post,
  fullWidth = false,
  hideFooter,
  interactiveTilt = false,
  enteringIndex,
  onPress,
}: Props) {
  const { width: screenWidth } = useWindowDimensions();
  const pressScale = useSharedValue(1);
  const showFooter = !(hideFooter ?? fullWidth);

  const cardWidth = fullWidth
    ? screenWidth - spacing.lg * 2
    : (screenWidth - HORIZONTAL_PADDING * 2 - COLUMN_GAP) / 2;

  // Compact hero ratio on Post Detail (no redundant footer bar) so replies peek above the fold
  const cardHeight = fullWidth ? cardWidth * 0.88 : cardWidth * 1.46;
  const variant = fullWidth ? 'hero' : 'grid';
  const fontSpec = getCardFontSpec(post.card_font);
  const fontSize = Math.round(scaleFontSize(post.content.length, variant) * fontSpec.scale * 10) / 10;
  const shade = post.card_shade ?? 'vivid';

  const isLight = useMemo(
    () => shouldUseDarkInk(post.background_type, post.background_value, shade),
    [post.background_type, post.background_value, shade],
  );

  const pressStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pressScale.value }],
  }));

  const badgeBg = isLight ? 'rgba(20, 17, 15, 0.12)' : 'rgba(0, 0, 0, 0.44)';
  const badgeFg = isLight ? '#14110F' : 'rgba(255, 255, 255, 0.94)';
  const footerBg = isLight ? 'rgba(20, 17, 15, 0.09)' : 'rgba(0, 0, 0, 0.54)';
  const footerPrimary = isLight ? '#14110F' : '#FFFFFF';
  const footerMuted = isLight ? 'rgba(20, 17, 15, 0.65)' : 'rgba(255, 255, 255, 0.72)';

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
      {/* Minimal status pill only when needed (11px floor, no sparkle clutter) */}
      {(post.is_sensitive || !post.allow_dms) && (
        <View style={styles.topRow}>
          {post.is_sensitive && (
            <View style={[styles.microBadge, { backgroundColor: badgeBg }]}>
              <Text style={[styles.microBadgeText, { color: badgeFg }]}>18+</Text>
            </View>
          )}
          {!post.allow_dms && (
            <View style={[styles.microBadge, { backgroundColor: badgeBg }]}>
              <Ionicons name="lock-closed-outline" size={11} color={badgeFg} />
            </View>
          )}
        </View>
      )}

      {/* Centered confession typography */}
      <View style={[styles.contentArea, fullWidth && styles.contentAreaHero]}>
        <ParallaxCardText
          fontSize={fontSize}
          lineHeight={fontSize * fontSpec.lineHeightMult}
          fontFamily={fontSpec.fontFamily}
          letterSpacing={fontSpec.letterSpacing}
          numberOfLines={fullWidth ? undefined : 9}
          variant={variant}
        >
          {post.content}
        </ParallaxCardText>
      </View>

      {/* Adaptive bottom stats footer on feed cards (hidden on Post Detail hero to avoid duplicating the action bar) */}
      {showFooter && (
        <View style={[styles.footer, { backgroundColor: footerBg }]}>
          <View style={styles.footerMeta}>
            <View style={styles.statGroup}>
              <Ionicons name="heart" size={12} color={footerPrimary} />
              <RollingCounter
                value={post.like_count}
                style={[styles.footerStat, { color: footerPrimary }]}
              />
            </View>
            <View style={styles.statGroup}>
              <Ionicons name="chatbubble" size={11} color={footerPrimary} />
              <RollingCounter
                value={post.reply_count}
                style={[styles.footerStat, { color: footerPrimary }]}
              />
            </View>
            <Text style={[styles.footerTime, tabularNums, { color: footerMuted }]}>
              {relativeTime(post.created_at)}
            </Text>
          </View>
        </View>
      )}
    </CardSurface>
  );

  if (!onPress) return cardBody;

  const entering =
    typeof enteringIndex === 'number'
      ? FadeInDown.delay(Math.min(enteringIndex, 8) * 38).duration(260)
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
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    zIndex: 2,
  },
  microBadge: {
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: radius.pill,
    flexDirection: 'row',
    alignItems: 'center',
  },
  microBadgeText: {
    fontFamily: typography.captionMed.fontFamily,
    fontSize: 11,
    lineHeight: 13,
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
    paddingVertical: spacing.xl,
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
    fontSize: 12,
  },
  footerTime: {
    fontFamily: typography.caption.fontFamily,
    fontSize: 11,
    marginLeft: 'auto',
  },
});
