import React, { useState, useCallback, useRef } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { GestureDetector } from 'react-native-gesture-handler';
import Animated from 'react-native-reanimated';
import { colors, radius, spacing, tabularNums, typography } from '@/constants/theme';
import { haptics } from '@/lib/haptics';
import { useProfile } from '@/context/AuthContext';
import { useUserChats, type ChatListItem } from '@/hooks/useUserChats';
import { relativeTime } from '@/lib/postUtils';
import SkeletonChatList from '@/components/SkeletonChatList';
import ShufflingCardsPTR from '@/components/ShufflingCardsPTR';
import SoftVeilHeader, {
  HEADER_ROW_HEIGHT,
  SMOKED_PILL_BG,
  SMOKED_PILL_BORDER,
} from '@/components/SoftVeilHeader';

type Tab = 'all' | 'favorites' | 'blocked';

export default function ChatsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const profile = useProfile();
  const [tab, setTab] = useState<Tab>('all');

  const { chats, favorites, blocked, loading, refreshing, error, refresh, silentRefresh } = useUserChats(
    profile?.id ?? null,
  );
  const hasMountedRef = useRef(false);

  const topPadding = insets.top + HEADER_ROW_HEIGHT + 8;
  const ptrTopOffset = insets.top + HEADER_ROW_HEIGHT - 2;

  useFocusEffect(
    useCallback(() => {
      if (!hasMountedRef.current) {
        hasMountedRef.current = true;
        return;
      }
      silentRefresh();
    }, [silentRefresh]),
  );

  const displayed = tab === 'all' ? chats : tab === 'favorites' ? favorites : blocked;

  const selectTab = (next: Tab) => {
    if (next === tab) return;
    haptics.tick();
    setTab(next);
  };

  const renderRow = ({ item }: { item: ChatListItem }) => (
    <Pressable
      style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
      onPress={() => router.push(`/chat/${item.id}`)}
      accessibilityRole="button"
      accessibilityLabel={`Chat with ${item.other_user_name}`}
    >
      {/* Post color swatch */}
      <View style={[styles.swatch, { backgroundColor: item.swatch_color }]}>
        {item.has_unread && <View style={styles.unreadDot} />}
      </View>

      <View style={styles.rowBody}>
        <View style={styles.rowTop}>
          <Text style={[styles.name, item.has_unread && styles.nameUnread]} numberOfLines={1}>
            {item.other_user_name}
          </Text>
          {item.is_favorited && (
            <Ionicons name="star" size={13} color={colors.accent} style={{ marginLeft: 5 }} />
          )}
          {item.status === 'ended' && (
            <View style={styles.endedChip}>
              <Text style={styles.endedChipText}>Ended</Text>
            </View>
          )}
          <Text style={styles.time}>{relativeTime(item.last_message_at)}</Text>
        </View>

        <Text
          style={[styles.preview, item.has_unread && styles.previewUnread]}
          numberOfLines={1}
        >
          {item.last_message_preview}
        </Text>
      </View>
    </Pressable>
  );

  return (
    <View style={styles.container}>
      {loading && displayed.length === 0 ? (
        <SkeletonChatList topPadding={topPadding} />
      ) : error ? (
        <View style={[styles.center, { paddingTop: topPadding }]}>
          <Text style={styles.emptySub}>{error}</Text>
        </View>
      ) : (
        <ShufflingCardsPTR
          refreshing={refreshing}
          onRefresh={refresh}
          topOffset={ptrTopOffset}
          refreshingLabel="Refreshing chats..."
        >
          {({ nativeGesture, onScroll }) => (
            <GestureDetector gesture={nativeGesture}>
              <Animated.FlatList
                data={displayed}
                keyExtractor={(item) => item.id}
                renderItem={renderRow}
                scrollEventThrottle={16}
                onScroll={onScroll}
                showsVerticalScrollIndicator={false}
                contentContainerStyle={[
                  { paddingTop: topPadding, paddingBottom: 112 },
                  displayed.length === 0 && { flex: 1 },
                ]}
                ListEmptyComponent={
                  <View style={styles.center}>
                    <Ionicons name="chatbubbles-outline" size={36} color={colors.textTertiary} />
                    <Text style={styles.emptyTitle}>
                      {tab === 'favorites' ? 'No starred chats yet' : 'No private chats yet'}
                    </Text>
                    <Text style={styles.emptySub}>
                      {tab === 'favorites'
                        ? 'Star a conversation to pin it here.'
                        : 'Open any confession or reply and tap Message to start a 1:1 chat.'}
                    </Text>
                  </View>
                }
              />
            </GestureDetector>
          )}
        </ShufflingCardsPTR>
      )}

      {/* Editorial Soft Veil Header with Smoked73 Filter Pill */}
      <SoftVeilHeader
        left={<Text style={styles.title}>Chats</Text>}
        right={
          <View style={styles.filterPill}>
            <Pressable
              style={[styles.filterBtn, tab === 'all' && styles.filterBtnActive]}
              onPress={() => selectTab('all')}
              accessibilityRole="tab"
              accessibilityState={{ selected: tab === 'all' }}
            >
              <Text style={[styles.filterText, tab === 'all' && styles.filterTextActive]}>
                All{chats.length > 0 ? ` (${chats.length})` : ''}
              </Text>
            </Pressable>

            <Pressable
              style={[styles.filterBtn, tab === 'favorites' && styles.filterBtnActive]}
              onPress={() => selectTab('favorites')}
              accessibilityRole="tab"
              accessibilityState={{ selected: tab === 'favorites' }}
            >
              <Text style={[styles.filterText, tab === 'favorites' && styles.filterTextActive]}>
                Starred{favorites.length > 0 ? ` (${favorites.length})` : ''}
              </Text>
            </Pressable>

            {blocked.length > 0 && (
              <Pressable
                style={[styles.filterBtn, tab === 'blocked' && styles.filterBtnActive]}
                onPress={() => selectTab('blocked')}
                accessibilityRole="tab"
                accessibilityState={{ selected: tab === 'blocked' }}
              >
                <Text style={[styles.filterText, tab === 'blocked' && styles.filterTextActive]}>
                  Blocked ({blocked.length})
                </Text>
              </Pressable>
            )}
          </View>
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
  title: {
    fontFamily: typography.headline.fontFamily,
    fontSize: 22,
    color: colors.textPrimary,
    textShadowColor: 'rgba(0, 0, 0, 0.72)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 10,
  },
  filterPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: SMOKED_PILL_BG,
    borderWidth: 1,
    borderColor: SMOKED_PILL_BORDER,
    borderRadius: radius.pill,
    padding: 3,
    gap: 2,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 5,
  },
  filterBtn: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: radius.pill,
  },
  filterBtnActive: {
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  filterText: {
    fontFamily: typography.bodyMed.fontFamily,
    fontSize: 12,
    color: colors.textTertiary,
    ...tabularNums,
  },
  filterTextActive: {
    color: colors.textPrimary,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    gap: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.borderSubtle,
  },
  rowPressed: {
    backgroundColor: colors.surfaceAlt,
  },
  swatch: {
    width: 42,
    height: 42,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.16)',
  },
  unreadDot: {
    position: 'absolute',
    top: -3,
    right: -3,
    width: 11,
    height: 11,
    borderRadius: 6,
    backgroundColor: colors.accent,
    borderWidth: 2,
    borderColor: colors.background,
  },
  rowBody: {
    flex: 1,
    gap: 3,
  },
  rowTop: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  name: {
    fontFamily: typography.bodyMed.fontFamily,
    fontSize: 15,
    color: colors.textPrimary,
    flexShrink: 1,
  },
  nameUnread: {
    fontFamily: typography.headline.fontFamily,
  },
  endedChip: {
    marginLeft: spacing.sm,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceElevated,
  },
  endedChipText: {
    fontFamily: typography.captionMed.fontFamily,
    fontSize: 11,
    color: colors.textSecondary,
  },
  time: {
    marginLeft: 'auto',
    fontFamily: typography.caption.fontFamily,
    fontSize: 11,
    color: colors.textSecondary,
    ...tabularNums,
  },
  preview: {
    fontFamily: typography.body.fontFamily,
    fontSize: 13,
    color: colors.textSecondary,
  },
  previewUnread: {
    color: colors.textPrimary,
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
  },
  emptySub: {
    fontFamily: typography.body.fontFamily,
    fontSize: 13,
    color: colors.textSecondary,
    textAlign: 'center',
  },
});
