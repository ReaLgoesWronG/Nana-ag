import { useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '@/lib/supabase';
import { getSwatchColor } from '@/constants/backgrounds';
import type { Tables } from '@/types/database';

let chatSubSeq = 0;

type ChatRow = Tables<'chats'>;

export type ChatListItem = {
  id: string;
  post_id: string;
  other_user_id: string;
  other_user_name: string;
  status: ChatRow['status'];
  last_message_preview: string;
  last_message_at: string;
  has_unread: boolean;
  is_favorited: boolean;
  is_blocked: boolean;
  swatch_color: string;
};

export function useUserChats(currentUserId: string | null) {
  const [allChats, setAllChats] = useState<ChatListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const subIdRef = useRef(++chatSubSeq);

  const load = useCallback(
    async (isRefresh = false) => {
      if (!currentUserId) {
        setAllChats([]);
        setLoading(false);
        return;
      }

      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);

      try {
        const [chatsRes, favsRes, blocksRes] = await Promise.all([
          supabase
            .from('chats')
            .select('*, posts(background_type, background_value)')
            .or(`initiator_id.eq.${currentUserId},recipient_id.eq.${currentUserId}`)
            .order('last_message_at', { ascending: false }),
          supabase.from('chat_favorites').select('chat_id').eq('user_id', currentUserId),
          supabase.from('blocks').select('blocked_id').eq('blocker_id', currentUserId),
        ]);

        if (chatsRes.error) throw chatsRes.error;
        if (favsRes.error) throw favsRes.error;
        if (blocksRes.error) throw blocksRes.error;

        const favSet = new Set((favsRes.data ?? []).map((f) => f.chat_id));
        const blockedSet = new Set((blocksRes.data ?? []).map((b) => b.blocked_id));

        const items: ChatListItem[] = [];

        for (const row of chatsRes.data ?? []) {
          const isInitiator = row.initiator_id === currentUserId;
          const hiddenAt = isInitiator ? row.initiator_hidden_at : row.recipient_hidden_at;
          if (hiddenAt) continue;

          const otherUserId = isInitiator ? row.recipient_id : row.initiator_id;
          const otherUserName = isInitiator ? row.recipient_display_name : row.initiator_display_name;
          const myLastRead = isInitiator ? row.initiator_last_read_at : row.recipient_last_read_at;
          const hasUnread =
            row.status === 'active' &&
            new Date(row.last_message_at).getTime() > new Date(myLastRead).getTime() + 1000;

          const postMeta = row.posts as unknown as {
            background_type: 'solid' | 'gradient';
            background_value: string;
          } | null;

          items.push({
            id: row.id,
            post_id: row.post_id,
            other_user_id: otherUserId,
            other_user_name: otherUserName,
            status: row.status,
            last_message_preview: row.last_message_preview ?? 'Started a chat',
            last_message_at: row.last_message_at,
            has_unread: hasUnread,
            is_favorited: favSet.has(row.id),
            is_blocked: blockedSet.has(otherUserId),
            swatch_color: postMeta
              ? getSwatchColor(postMeta.background_type, postMeta.background_value)
              : '#FF385C',
          });
        }

        setAllChats(items);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Could not load chats.');
      } finally {
        if (isRefresh) setRefreshing(false);
        else setLoading(false);
      }
    },
    [currentUserId],
  );

  useEffect(() => {
    load(false);
  }, [load]);

  useEffect(() => {
    if (!currentUserId) return;

    const channel = supabase
      .channel(`user-chats:${currentUserId}:${subIdRef.current}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'chats' },
        () => {
          load(false);
        },
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'chat_favorites', filter: `user_id=eq.${currentUserId}` },
        () => {
          load(false);
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [currentUserId, load]);

  const refresh = useCallback(() => load(true), [load]);
  const silentRefresh = useCallback(() => load(false), [load]);

  const activeChats = allChats.filter((c) => !c.is_blocked);
  const favoriteChats = activeChats.filter((c) => c.is_favorited);
  const blockedChats = allChats.filter((c) => c.is_blocked);
  const unreadCount = activeChats.filter((c) => c.has_unread).length;

  return {
    chats: activeChats,
    favorites: favoriteChats,
    blocked: blockedChats,
    unreadCount,
    loading,
    refreshing,
    error,
    refresh,
    silentRefresh,
  };
}
