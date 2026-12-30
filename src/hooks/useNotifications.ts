import { useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '@/lib/supabase';
import type { Tables } from '@/types/database';

let notifSubSeq = 0;

export type NotificationItem = Tables<'notifications'>;

export function useNotifications(userId: string | null) {
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const subIdRef = useRef(++notifSubSeq);

  const load = useCallback(
    async (isRefresh = false) => {
      if (!userId) {
        setItems([]);
        setLoading(false);
        return;
      }

      if (isRefresh) setRefreshing(true);
      else setLoading(true);

      const { data } = await supabase
        .from('notifications')
        .select('*')
        .eq('recipient_id', userId)
        .order('created_at', { ascending: false })
        .limit(50);

      setItems(data ?? []);
      if (isRefresh) setRefreshing(false);
      else setLoading(false);
    },
    [userId],
  );

  useEffect(() => {
    load(false);
  }, [load]);

  useEffect(() => {
    if (!userId) return;

    const channel = supabase
      .channel(`notifs:${userId}:${subIdRef.current}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: `recipient_id=eq.${userId}`,
        },
        (payload) => {
          setItems((prev) => [payload.new as NotificationItem, ...prev]);
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId]);

  const markAllRead = useCallback(async () => {
    if (!userId) return;
    setItems((prev) => prev.map((n) => ({ ...n, is_read: true })));
    await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('recipient_id', userId)
      .eq('is_read', false);
  }, [userId]);

  const markOneRead = useCallback(async (id: string) => {
    setItems((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
    await supabase.from('notifications').update({ is_read: true }).eq('id', id);
  }, []);

  const unreadCount = items.filter((n) => !n.is_read).length;
  const refresh = useCallback(() => load(true), [load]);
  const silentRefresh = useCallback(() => load(false), [load]);

  return {
    items,
    unreadCount,
    loading,
    refreshing,
    refresh,
    silentRefresh,
    markAllRead,
    markOneRead,
  };
}
