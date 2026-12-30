import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import type { Post } from '@/lib/postUtils';

export type ReplyThreadGroup = {
  l1: Post;
  l2s: Post[];
};

export function useReplyThread(rootPostId: string) {
  const [groups, setGroups] = useState<ReplyThreadGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!rootPostId) return;
    setLoading(true);
    setError(null);

    try {
      const { data, error: fetchErr } = await supabase
        .from('posts')
        .select('*')
        .eq('root_post_id', rootPostId)
        .eq('is_removed', false)
        .order('created_at', { ascending: true });

      if (fetchErr) throw fetchErr;

      const rows = data ?? [];
      const l1s = rows.filter((r) => r.depth === 1);
      const l2ByParent = new Map<string, Post[]>();

      for (const row of rows) {
        if (row.depth === 2 && row.parent_post_id) {
          const list = l2ByParent.get(row.parent_post_id) ?? [];
          list.push(row);
          l2ByParent.set(row.parent_post_id, list);
        }
      }

      setGroups(
        l1s.map((l1) => ({
          l1,
          l2s: l2ByParent.get(l1.id) ?? [],
        })),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load replies.');
    } finally {
      setLoading(false);
    }
  }, [rootPostId]);

  useEffect(() => {
    load();
  }, [load]);

  return { groups, loading, error, refresh: load };
}
