import { useState, useCallback, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { useUserSettings } from '@/context/AuthContext';
import type { Post } from '@/lib/postUtils';

export type FeedMode = 'latest' | 'hot';

const PAGE_SIZE = 20;

export function useFeed(mode: FeedMode) {
  const settings = useUserSettings();
  const includeSensitive = settings?.sensitive_enabled ?? false;

  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchLatest = useCallback(
    async (cursor?: string): Promise<Post[]> => {
      let query = supabase
        .from('posts')
        .select('*')
        .is('parent_post_id', null)
        .eq('is_removed', false)
        .order('created_at', { ascending: false })
        .limit(PAGE_SIZE);

      if (!includeSensitive) {
        query = query.eq('is_sensitive', false);
      }
      if (cursor) {
        query = query.lt('created_at', cursor);
      }

      const { data, error: fetchErr } = await query;
      if (fetchErr) throw fetchErr;
      return data ?? [];
    },
    [includeSensitive],
  );

  const fetchHot = useCallback(
    async (offset = 0): Promise<Post[]> => {
      const { data, error: rpcErr } = await supabase.rpc('get_hot_posts', {
        p_limit: PAGE_SIZE,
        p_offset: offset,
        p_include_sensitive: includeSensitive,
      });
      if (rpcErr) throw rpcErr;
      return data ?? [];
    },
    [includeSensitive],
  );

  const load = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);

      try {
        const data = mode === 'latest' ? await fetchLatest() : await fetchHot(0);
        setPosts(data);
        setHasMore(data.length === PAGE_SIZE);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load feed.');
      } finally {
        if (isRefresh) setRefreshing(false);
        else setLoading(false);
      }
    },
    [mode, fetchLatest, fetchHot],
  );

  const loadMore = useCallback(async () => {
    if (loadingMore || !hasMore || posts.length === 0) return;
    setLoadingMore(true);
    try {
      const next =
        mode === 'latest'
          ? await fetchLatest(posts[posts.length - 1].created_at)
          : await fetchHot(posts.length);

      setPosts((prev) => {
        const existingIds = new Set(prev.map((p) => p.id));
        const uniqueNext = next.filter((p) => !existingIds.has(p.id));
        return [...prev, ...uniqueNext];
      });
      setHasMore(next.length === PAGE_SIZE);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load more posts.');
    } finally {
      setLoadingMore(false);
    }
  }, [loadingMore, hasMore, posts, mode, fetchLatest, fetchHot]);

  useEffect(() => {
    load(false);
  }, [load]);

  const refresh = useCallback(() => load(true), [load]);
  const silentRefresh = useCallback(async () => {
    try {
      const data = mode === 'latest' ? await fetchLatest() : await fetchHot(0);
      setPosts(data);
      setHasMore(data.length === PAGE_SIZE);
    } catch {
      // Keep current posts on background focus refresh
    }
  }, [mode, fetchLatest, fetchHot]);

  return {
    posts,
    loading,
    refreshing,
    loadingMore,
    hasMore,
    error,
    refresh,
    silentRefresh,
    loadMore,
  };
}
