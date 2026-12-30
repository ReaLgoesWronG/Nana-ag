import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import { haptics } from '@/lib/haptics';
import { useProfile } from '@/context/AuthContext';

export function useLike(postId: string, initialCount: number) {
  const profile = useProfile();
  const [liked, setLiked] = useState(false);
  const [likeCount, setLikeCount] = useState(initialCount);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setLikeCount(initialCount);
  }, [initialCount]);

  useEffect(() => {
    if (!profile || !postId) return;
    let active = true;

    supabase
      .from('post_likes')
      .select('post_id')
      .eq('post_id', postId)
      .eq('user_id', profile.id)
      .maybeSingle()
      .then(({ data }) => {
        if (active) setLiked(Boolean(data));
      });

    return () => {
      active = false;
    };
  }, [postId, profile]);

  const toggle = useCallback(async () => {
    if (!profile || busy) return;
    setBusy(true);

    const wasLiked = liked;
    const prevCount = likeCount;

    if (wasLiked) haptics.tick();
    else haptics.pop();

    setLiked(!wasLiked);
    setLikeCount(Math.max(0, prevCount + (wasLiked ? -1 : 1)));

    try {
      if (wasLiked) {
        const { error } = await supabase
          .from('post_likes')
          .delete()
          .eq('post_id', postId)
          .eq('user_id', profile.id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('post_likes')
          .insert({ post_id: postId, user_id: profile.id });
        if (error) throw error;
      }
    } catch {
      setLiked(wasLiked);
      setLikeCount(prevCount);
    } finally {
      setBusy(false);
    }
  }, [profile, busy, liked, likeCount, postId]);

  return { liked, likeCount, toggle, busy };
}
