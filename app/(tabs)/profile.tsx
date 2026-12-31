import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { GestureDetector } from 'react-native-gesture-handler';
import Animated from 'react-native-reanimated';
import { colors, radius, spacing, tabularNums, typography } from '@/constants/theme';
import { useProfile } from '@/context/AuthContext';
import { formatProfilePills } from '@/lib/profileFields';
import { supabase } from '@/lib/supabase';
import type { Post } from '@/lib/postUtils';
import PostCard from '@/components/PostCard';
import ShufflingCardsPTR from '@/components/ShufflingCardsPTR';
import SoftVeilHeader, {
  HEADER_ROW_HEIGHT,
  SMOKED_PILL_BG,
  SMOKED_PILL_BORDER,
} from '@/components/SoftVeilHeader';

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const profile = useProfile();

  const [myPosts, setMyPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const topPadding = insets.top + HEADER_ROW_HEIGHT + 8;
  const ptrTopOffset = insets.top + HEADER_ROW_HEIGHT - 2;

  const loadMyPosts = useCallback(
    async (isRefresh = false) => {
      if (!profile) return;
      if (isRefresh) setRefreshing(true);
      else setLoading(true);

      const { data } = await supabase
        .from('posts')
        .select('*')
        .eq('user_id', profile.id)
        .is('parent_post_id', null)
        .eq('is_removed', false)
        .order('created_at', { ascending: false })
        .limit(50);

      setMyPosts(data ?? []);
      if (isRefresh) setRefreshing(false);
      else setLoading(false);
    },
    [profile],
  );

  useFocusEffect(
    useCallback(() => {
      loadMyPosts(false);
    }, [loadMyPosts]),
  );

  if (!profile) return null;

  const vibePills = formatProfilePills(profile);

  return (
    <View style={styles.container}>
      <ShufflingCardsPTR
        refreshing={refreshing}
        onRefresh={() => loadMyPosts(true)}
        topOffset={ptrTopOffset}
        refreshingLabel="Refreshing your cards..."
      >
        {({ nativeGesture, onScroll }) => (
          <GestureDetector gesture={nativeGesture}>
            <Animated.FlatList
              data={myPosts}
              keyExtractor={(item) => item.id}
              numColumns={2}
              scrollEventThrottle={16}
              onScroll={onScroll}
              columnWrapperStyle={styles.columnWrap}
              contentContainerStyle={[styles.listContent, { paddingTop: topPadding }]}
              showsVerticalScrollIndicator={false}
              ListHeaderComponent={
                <View style={styles.profileCard}>
                  <View style={styles.nameRow}>
                    <Text style={styles.displayName} numberOfLines={1}>
                      {profile.display_name}
                    </Text>
                    {profile.is_founder && (
                      <View style={styles.founderBadge}>
                        <Ionicons name="sparkles" size={11} color="#FFD700" />
                        <Text style={styles.founderText}>Founder</Text>
                      </View>
                    )}
                    <Pressable
                      style={styles.editProfileBtn}
                      onPress={() => router.push('/edit-profile')}
                      hitSlop={8}
                    >
                      <Ionicons name="pencil" size={13} color={colors.textPrimary} />
                      <Text style={styles.editProfileBtnText}>Edit</Text>
                    </Pressable>
                  </View>

                  <Text style={styles.nameHint}>
                    Your anonymous handle. Editable anytime.
                  </Text>

                  {vibePills.length > 0 ? (
                    <View style={styles.pillsWrap}>
                      {vibePills.map((pill) => (
                        <View key={pill} style={styles.vibePill}>
                          <Text style={styles.vibePillText}>{pill}</Text>
                        </View>
                      ))}
                    </View>
                  ) : (
                    <Pressable style={styles.addVibeBtn} onPress={() => router.push('/edit-profile')}>
                      <Ionicons name="add-circle-outline" size={16} color={colors.accent} />
                      <Text style={styles.addVibeText}>Add optional vibe tags for private chats</Text>
                    </Pressable>
                  )}

                  <View style={styles.sectionHeader}>
                    <Text style={styles.sectionTitle}>My confessions</Text>
                    <Text style={styles.sectionCount}>{myPosts.length}</Text>
                  </View>
                </View>
              }
              renderItem={({ item }) => (
                <PostCard post={item} onPress={() => router.push(`/post/${item.id}`)} />
              )}
              ListEmptyComponent={
                loading ? (
                  <ActivityIndicator color={colors.accent} style={{ marginTop: spacing.xxl }} />
                ) : (
                  <View style={styles.empty}>
                    <Text style={styles.emptyText}>You haven&apos;t posted a confession yet.</Text>
                  </View>
                )
              }
            />
          </GestureDetector>
        )}
      </ShufflingCardsPTR>

      {/* Editorial Soft Veil Header with Smoked73 Settings Gear */}
      <SoftVeilHeader
        left={<Text style={styles.screenTitle}>Profile</Text>}
        right={
          <Pressable
            style={styles.gearBtn}
            onPress={() => router.push('/settings')}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Open settings"
          >
            <Ionicons name="settings-outline" size={20} color={colors.textPrimary} />
          </Pressable>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  screenTitle: {
    fontFamily: typography.headline.fontFamily,
    fontSize: 22,
    color: colors.textPrimary,
    textShadowColor: 'rgba(0, 0, 0, 0.72)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 10,
  },
  gearBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: SMOKED_PILL_BG,
    borderWidth: 1,
    borderColor: SMOKED_PILL_BORDER,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 5,
  },
  listContent: {
    paddingHorizontal: spacing.md,
    paddingBottom: 112,
    gap: spacing.sm,
  },
  columnWrap: {
    gap: spacing.sm,
  },
  profileCard: {
    paddingHorizontal: spacing.xs,
    paddingBottom: spacing.md,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
  displayName: {
    fontFamily: typography.display.fontFamily,
    fontSize: 26,
    color: colors.textPrimary,
    letterSpacing: -0.5,
  },
  founderBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255, 215, 0, 0.14)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 215, 0, 0.4)',
  },
  founderText: {
    fontFamily: typography.captionMed.fontFamily,
    fontSize: 11,
    color: '#FFD700',
  },
  editProfileBtn: {
    marginLeft: 'auto',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  editProfileBtnText: {
    fontFamily: typography.captionMed.fontFamily,
    fontSize: 12,
    color: colors.textPrimary,
  },
  nameHint: {
    marginTop: 4,
    fontFamily: typography.caption.fontFamily,
    fontSize: 12,
    color: colors.textSecondary,
  },
  pillsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  vibePill: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  vibePillText: {
    fontFamily: typography.captionMed.fontFamily,
    fontSize: 12,
    color: colors.textPrimary,
  },
  addVibeBtn: {
    marginTop: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
  },
  addVibeText: {
    fontFamily: typography.body.fontFamily,
    fontSize: 12,
    color: colors.textPrimary,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.xl,
  },
  sectionTitle: {
    fontFamily: typography.subhead.fontFamily,
    fontSize: 15,
    color: colors.textPrimary,
  },
  sectionCount: {
    fontFamily: typography.caption.fontFamily,
    fontSize: 12,
    color: colors.textSecondary,
    ...tabularNums,
  },
  empty: {
    paddingVertical: spacing.xxl,
    alignItems: 'center',
  },
  emptyText: {
    fontFamily: typography.body.fontFamily,
    fontSize: 13,
    color: colors.textSecondary,
  },
});
