import React, { useCallback, useRef } from 'react';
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
import { colors, radius, spacing, typography } from '@/constants/theme';
import { useProfile } from '@/context/AuthContext';
import { useNotifications, type NotificationItem } from '@/hooks/useNotifications';
import { relativeTime } from '@/lib/postUtils';

export default function NotificationsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const profile = useProfile();

  const { items, unreadCount, loading, refreshing, refresh, silentRefresh, markAllRead, markOneRead } =
    useNotifications(profile?.id ?? null);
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

  const handlePress = (item: NotificationItem) => {
    if (!item.is_read) markOneRead(item.id);
    if (item.chat_id) {
      router.push(`/chat/${item.chat_id}`);
    } else if (item.post_id) {
      router.push(`/post/${item.post_id}`);
    }
  };

  const iconFor = (type: NotificationItem['type']) => {
    if (type === 'like') return { name: 'heart' as const, color: colors.accent };
    if (type === 'reply') return { name: 'arrow-undo' as const, color: colors.secondary };
    return { name: 'chatbubble-ellipses' as const, color: '#AF52DE' };
  };

  const labelFor = (item: NotificationItem) => {
    const actor = item.actor_display_name ?? 'Someone';
    if (item.type === 'like') return `${actor} liked your confession`;
    if (item.type === 'reply') return `${actor} replied`;
    return `${actor} started a private chat`;
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Text style={styles.title}>Activity</Text>
        {unreadCount > 0 && (
          <Pressable onPress={markAllRead} hitSlop={8}>
            <Text style={styles.markAll}>Mark all read</Text>
          </Pressable>
        )}
      </View>

      {loading && items.length === 0 ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.accent} />
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => item.id}
          contentContainerStyle={items.length === 0 ? { flex: 1, paddingBottom: 112 } : { paddingBottom: 112 }}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.accent} />
          }
          renderItem={({ item }) => {
            const icon = iconFor(item.type);
            return (
              <Pressable
                style={[styles.row, !item.is_read && styles.rowUnread]}
                onPress={() => handlePress(item)}
              >
                <View style={styles.iconBadge}>
                  <Ionicons name={icon.name} size={18} color={icon.color} />
                </View>
                <View style={styles.body}>
                  <View style={styles.topLine}>
                    <Text style={styles.label} numberOfLines={1}>
                      {labelFor(item)}
                    </Text>
                    <Text style={styles.time}>{relativeTime(item.created_at)}</Text>
                  </View>
                  {item.preview_text ? (
                    <Text style={styles.preview} numberOfLines={2}>
                      {item.preview_text}
                    </Text>
                  ) : null}
                </View>
                {!item.is_read && <View style={styles.unreadDot} />}
              </Pressable>
            );
          }}
          ListEmptyComponent={
            <View style={styles.center}>
              <Ionicons name="notifications-off-outline" size={36} color={colors.textTertiary} />
              <Text style={styles.emptyTitle}>No activity yet</Text>
              <Text style={styles.emptySub}>
                Likes, replies, and new private chats will show up here automatically.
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
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  title: {
    fontFamily: typography.headline.fontFamily,
    fontSize: 22,
    color: colors.textPrimary,
  },
  markAll: {
    fontFamily: typography.bodyMed.fontFamily,
    fontSize: 13,
    color: colors.accent,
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
  rowUnread: {
    backgroundColor: 'rgba(255, 56, 92, 0.06)',
  },
  iconBadge: {
    width: 38,
    height: 38,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    flex: 1,
    gap: 2,
  },
  topLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  label: {
    flex: 1,
    fontFamily: typography.bodyMed.fontFamily,
    fontSize: 14,
    color: colors.textPrimary,
  },
  time: {
    fontFamily: typography.caption.fontFamily,
    fontSize: 11,
    color: colors.textSecondary,
  },
  preview: {
    fontFamily: typography.body.fontFamily,
    fontSize: 13,
    color: colors.textSecondary,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.accent,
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
