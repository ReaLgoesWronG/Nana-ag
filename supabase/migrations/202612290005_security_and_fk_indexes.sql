-- ============================================================================
-- Nana AG — 0005: Move block helper to private schema + FK covering indexes
-- Resolves all Supabase Security & Performance Advisor notices.
-- ============================================================================

-- 1. Create private-only block helpers (never exposed over PostgREST /rpc)
CREATE OR REPLACE FUNCTION private.is_blocked_between(user_a uuid, user_b uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.blocks b
    WHERE (b.blocker_id = user_a AND b.blocked_id = user_b)
       OR (b.blocker_id = user_b AND b.blocked_id = user_a)
  );
$$;

-- Helper scoped strictly to the calling user (cannot probe other pairs)
CREATE OR REPLACE FUNCTION private.is_blocked_for_current_user(other_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.blocks b
    WHERE (b.blocker_id = (SELECT auth.uid()) AND b.blocked_id = other_user_id)
       OR (b.blocker_id = other_user_id AND b.blocked_id = (SELECT auth.uid()))
  );
$$;

GRANT USAGE ON SCHEMA private TO authenticated;
REVOKE ALL ON ALL TABLES IN SCHEMA private FROM anon, authenticated;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA private FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.is_blocked_for_current_user(uuid) TO authenticated;

-- 2. Re-point posts SELECT policy & trigger functions to private helpers
DROP POLICY IF EXISTS posts_select_visible ON public.posts;
CREATE POLICY posts_select_visible ON public.posts
  FOR SELECT TO authenticated
  USING (
    is_removed = false
    AND NOT private.is_blocked_for_current_user(user_id)
  );

CREATE OR REPLACE FUNCTION private.posts_before_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_parent record;
  v_display_name text;
BEGIN
  SELECT display_name INTO v_display_name
  FROM public.profiles
  WHERE id = NEW.user_id;

  IF v_display_name IS NOT NULL THEN
    NEW.display_name := v_display_name;
  END IF;

  NEW.content := trim(NEW.content);
  NEW.like_count := 0;
  NEW.reply_count := 0;
  NEW.chat_count := 0;

  IF NEW.parent_post_id IS NULL THEN
    NEW.depth := 0;
    NEW.root_post_id := NULL;
  ELSE
    SELECT id, user_id, depth, root_post_id, is_removed
    INTO v_parent
    FROM public.posts
    WHERE id = NEW.parent_post_id;

    IF NOT FOUND OR v_parent.is_removed THEN
      RAISE EXCEPTION 'Parent post not found.' USING ERRCODE = 'P0002';
    END IF;

    IF v_parent.depth >= 2 THEN
      RAISE EXCEPTION 'Replies are limited to 2 levels.' USING ERRCODE = 'P0001';
    END IF;

    IF private.is_blocked_between(NEW.user_id, v_parent.user_id) THEN
      RAISE EXCEPTION 'Cannot reply to this post.' USING ERRCODE = '42501';
    END IF;

    NEW.depth := v_parent.depth + 1;
    NEW.root_post_id := COALESCE(v_parent.root_post_id, v_parent.id);

    IF NEW.depth >= 2 THEN
      NEW.allow_dms := false;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION private.chats_before_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_post record;
  v_init_name text;
  v_rec_name text;
BEGIN
  SELECT id, user_id, depth, allow_dms, is_removed
  INTO v_post
  FROM public.posts
  WHERE id = NEW.post_id;

  IF NOT FOUND OR v_post.is_removed THEN
    RAISE EXCEPTION 'Post not found.' USING ERRCODE = 'P0002';
  END IF;

  IF v_post.depth > 1 THEN
    RAISE EXCEPTION 'Direct messages are only available on main posts and direct replies.'
      USING ERRCODE = 'P0001';
  END IF;

  IF NOT v_post.allow_dms THEN
    RAISE EXCEPTION 'The author has disabled direct messages on this post.'
      USING ERRCODE = '42501';
  END IF;

  IF v_post.user_id <> NEW.recipient_id THEN
    RAISE EXCEPTION 'Chat recipient must be the post author.'
      USING ERRCODE = '42501';
  END IF;

  IF private.is_blocked_between(NEW.initiator_id, NEW.recipient_id) THEN
    RAISE EXCEPTION 'Unable to start a chat with this user.'
      USING ERRCODE = '42501';
  END IF;

  SELECT display_name INTO v_init_name FROM public.profiles WHERE id = NEW.initiator_id;
  SELECT display_name INTO v_rec_name FROM public.profiles WHERE id = NEW.recipient_id;

  NEW.initiator_display_name := COALESCE(v_init_name, NEW.initiator_display_name);
  NEW.recipient_display_name := COALESCE(v_rec_name, NEW.recipient_display_name);
  NEW.status := 'active';
  NEW.message_count := 0;

  RETURN NEW;
END;
$$;

-- Drop the public SECURITY DEFINER function
DROP FUNCTION IF EXISTS public.is_blocked_between(uuid, uuid);

-- 3. Covering indexes for foreign keys
CREATE INDEX IF NOT EXISTS idx_chat_messages_sender_id ON public.chat_messages (sender_id);
CREATE INDEX IF NOT EXISTS idx_chats_ended_by ON public.chats (ended_by) WHERE ended_by IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_notifications_actor_id ON public.notifications (actor_id) WHERE actor_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_notifications_post_id ON public.notifications (post_id) WHERE post_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_notifications_chat_id ON public.notifications (chat_id) WHERE chat_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_reports_reporter_id ON public.reports (reporter_id);
CREATE INDEX IF NOT EXISTS idx_reports_target_post_id ON public.reports (target_post_id) WHERE target_post_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_reports_target_chat_id ON public.reports (target_chat_id) WHERE target_chat_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_reports_target_user_id ON public.reports (target_user_id) WHERE target_user_id IS NOT NULL;
