import React, { useState, useCallback, useRef } from 'react';
import {
  View,
  Text,
  FlatList,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, spacing, tabularNums, typography } from '@/constants/theme';
import { useProfile } from '@/context/AuthContext';
import { useUserChats, type ChatListItem } from '@/hooks/useUserChats';
import { relativeTime } from '@/lib/postUtils';
import SkeletonChatList from '@/components/SkeletonChatList';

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
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Text style={styles.title}>Chats</Text>
      </View>

      <View style={styles.tabs}>
        <Pressable
          style={[styles.tabBtn, tab === 'all' && styles.tabBtnActive]}
          onPress={() => setTab('all')}
        >
          <Text style={[styles.tabText, tab === 'all' && styles.tabTextActive]}>
            All{chats.length > 0 ? ` (${chats.length})` : ''}
          </Text>
        </Pressable>

        <Pressable
          style={[styles.tabBtn, tab === 'favorites' && styles.tabBtnActive]}
          onPress={() => setTab('favorites')}
        >
          <Text style={[styles.tabText, tab === 'favorites' && styles.tabTextActive]}>
            Favorites{favorites.length > 0 ? ` (${favorites.length})` : ''}
          </Text>
        </Pressable>

        {blocked.length > 0 && (
          <Pressable
            style={[styles.tabBtn, tab === 'blocked' && styles.tabBtnActive]}
            onPress={() => setTab('blocked')}
          >
            <Text style={[styles.tabText, tab === 'blocked' && styles.tabTextActive]}>
              Blocked ({blocked.length})
            </Text>
          </Pressable>
        )}
      </View>

      {loading && displayed.length === 0 ? (
        <SkeletonChatList />
      ) : error ? (
        <View style={styles.center}>
          <Text style={styles.emptySub}>{error}</Text>
        </View>
      ) : (
        <FlatList
          data={displayed}
          keyExtractor={(item) => item.id}
          renderItem={renderRow}
          contentContainerStyle={displayed.length === 0 ? { flex: 1, paddingBottom: 112 } : { paddingBottom: 112 }}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.accent} />
          }
          ListEmptyComponent={
            <View style={styles.center}>
              <Ionicons name="chatbubbles-outline" size={36} color={colors.textTertiary} />
              <Text style={styles.emptyTitle}>
                {tab === 'favorites' ? 'No favorite chats yet' : 'No private chats yet'}
              </Text>
              <Text style={styles.emptySub}>
                {tab === 'favorites'
                  ? 'Star a conversation to pin it here.'
                  : 'Open any confession or reply and tap Message to start a 1:1 chat.'}
              </Text>
            </View>
          }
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
  header: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  title: {
    fontFamily: typography.headline.fontFamily,
    fontSize: 22,
    color: colors.textPrimary,
  },
  tabs: {
    flexDirection: 'row',
    paddingHorizontal: spacing.lg,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
    gap: spacing.lg,
  },
  tabBtn: {
    paddingBottom: spacing.sm + 2,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabBtnActive: {
    borderBottomColor: colors.accent,
  },
  tabText: {
    fontFamily: typography.bodyMed.fontFamily,
    fontSize: 14,
    color: colors.textSecondary,
  },
  tabTextActive: {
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
