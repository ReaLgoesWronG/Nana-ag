-- ============================================================================
-- Nana AG — 0002: Internal Trigger Functions & Safe Client RPCs
-- All privileged trigger functions live in `private` (unexposed via Data API).
-- ============================================================================

-- ----------------------------------------------------------------------------
-- Helper: updated_at stamp
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION private.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

-- ----------------------------------------------------------------------------
-- Helper: check if two users have blocked each other (either direction)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_blocked_between(user_a uuid, user_b uuid)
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

REVOKE ALL ON FUNCTION public.is_blocked_between(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_blocked_between(uuid, uuid) TO authenticated;

-- ----------------------------------------------------------------------------
-- Profiles: founder assignment (first 500), per-field 7-day cooldowns,
-- immutable is_founder flag, and automatic user_settings creation
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION private.profiles_before_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_count bigint;
BEGIN
  -- Serialize founder counter check briefly via advisory transaction lock
  PERFORM pg_advisory_xact_lock(7001001);
  SELECT count(*) INTO v_count FROM public.profiles;
  NEW.is_founder := (v_count < 500);
  NEW.display_name := trim(NEW.display_name);
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION private.profiles_after_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.user_settings (user_id)
  VALUES (NEW.id)
  ON CONFLICT (user_id) DO NOTHING;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION private.profiles_before_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  NEW.display_name := trim(NEW.display_name);
  NEW.updated_at := now();

  -- Prevent clients from tampering with founder status or timestamps
  IF current_user IN ('authenticated', 'anon') THEN
    NEW.is_founder := OLD.is_founder;
    NEW.gender_updated_at := OLD.gender_updated_at;
    NEW.age_range_updated_at := OLD.age_range_updated_at;
    NEW.zodiac_updated_at := OLD.zodiac_updated_at;

    -- Per-field 7-day cooldown (only after the field was previously set once)
    IF NEW.gender IS DISTINCT FROM OLD.gender THEN
      IF OLD.gender IS NOT NULL
         AND OLD.gender_updated_at IS NOT NULL
         AND OLD.gender_updated_at > now() - interval '7 days' THEN
        RAISE EXCEPTION 'Gender can only be changed once every 7 days.'
          USING ERRCODE = 'P0001';
      END IF;
      NEW.gender_updated_at := now();
    END IF;

    IF NEW.age_range IS DISTINCT FROM OLD.age_range THEN
      IF OLD.age_range IS NOT NULL
         AND OLD.age_range_updated_at IS NOT NULL
         AND OLD.age_range_updated_at > now() - interval '7 days' THEN
        RAISE EXCEPTION 'Age range can only be changed once every 7 days.'
          USING ERRCODE = 'P0001';
      END IF;
      NEW.age_range_updated_at := now();
    END IF;

    IF NEW.zodiac IS DISTINCT FROM OLD.zodiac THEN
      IF OLD.zodiac IS NOT NULL
         AND OLD.zodiac_updated_at IS NOT NULL
         AND OLD.zodiac_updated_at > now() - interval '7 days' THEN
        RAISE EXCEPTION 'Zodiac can only be changed once every 7 days.'
          USING ERRCODE = 'P0001';
      END IF;
      NEW.zodiac_updated_at := now();
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_profiles_before_insert
  BEFORE INSERT ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION private.profiles_before_insert();

CREATE TRIGGER trg_profiles_after_insert
  AFTER INSERT ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION private.profiles_after_insert();

CREATE TRIGGER trg_profiles_before_update
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION private.profiles_before_update();

-- ----------------------------------------------------------------------------
-- User settings: guard is_shadow_banned from client modification
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION private.user_settings_before_update()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at := now();
  IF current_user IN ('authenticated', 'anon') THEN
    NEW.is_shadow_banned := OLD.is_shadow_banned;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_user_settings_before_update
  BEFORE UPDATE ON public.user_settings
  FOR EACH ROW EXECUTE FUNCTION private.user_settings_before_update();

CREATE TRIGGER trg_user_recovery_updated_at
  BEFORE UPDATE ON private.user_recovery
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

-- ----------------------------------------------------------------------------
-- Posts: auto-compute depth/root_post_id, enforce L0/L1/L2 rules, guard counts
-- ----------------------------------------------------------------------------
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
  -- Always sync display_name from authoritative profile row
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

    IF public.is_blocked_between(NEW.user_id, v_parent.user_id) THEN
      RAISE EXCEPTION 'Cannot reply to this post.' USING ERRCODE = '42501';
    END IF;

    NEW.depth := v_parent.depth + 1;
    NEW.root_post_id := COALESCE(v_parent.root_post_id, v_parent.id);

    -- L2 replies cannot initiate DMs
    IF NEW.depth >= 2 THEN
      NEW.allow_dms := false;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION private.posts_after_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_parent_user_id uuid;
  v_root_id uuid;
BEGIN
  IF NEW.parent_post_id IS NOT NULL THEN
    UPDATE public.posts
    SET reply_count = reply_count + 1
    WHERE id = NEW.parent_post_id
    RETURNING user_id INTO v_parent_user_id;

    -- Also increment root post reply_count if this is an L2 reply
    IF NEW.depth = 2 AND NEW.root_post_id IS NOT NULL AND NEW.root_post_id <> NEW.parent_post_id THEN
      UPDATE public.posts
      SET reply_count = reply_count + 1
      WHERE id = NEW.root_post_id;
    END IF;

    v_root_id := COALESCE(NEW.root_post_id, NEW.parent_post_id);

    IF v_parent_user_id IS NOT NULL AND v_parent_user_id <> NEW.user_id THEN
      INSERT INTO public.notifications (
        recipient_id, actor_id, actor_display_name, type, post_id, preview_text
      ) VALUES (
        v_parent_user_id,
        NEW.user_id,
        NEW.display_name,
        'reply',
        v_root_id,
        left(NEW.content, 100)
      );
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION private.posts_after_delete()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF OLD.parent_post_id IS NOT NULL THEN
    UPDATE public.posts
    SET reply_count = GREATEST(0, reply_count - 1)
    WHERE id = OLD.parent_post_id;

    IF OLD.depth = 2 AND OLD.root_post_id IS NOT NULL AND OLD.root_post_id <> OLD.parent_post_id THEN
      UPDATE public.posts
      SET reply_count = GREATEST(0, reply_count - 1)
      WHERE id = OLD.root_post_id;
    END IF;
  END IF;
  RETURN OLD;
END;
$$;

CREATE OR REPLACE FUNCTION private.posts_before_update()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  -- Clients may only toggle allow_dms or is_sensitive on their own posts
  IF current_user IN ('authenticated', 'anon') THEN
    NEW.user_id := OLD.user_id;
    NEW.parent_post_id := OLD.parent_post_id;
    NEW.root_post_id := OLD.root_post_id;
    NEW.depth := OLD.depth;
    NEW.content := OLD.content;
    NEW.like_count := OLD.like_count;
    NEW.reply_count := OLD.reply_count;
    NEW.chat_count := OLD.chat_count;
    NEW.is_removed := OLD.is_removed;
    IF OLD.depth >= 2 THEN
      NEW.allow_dms := false;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_posts_before_insert
  BEFORE INSERT ON public.posts
  FOR EACH ROW EXECUTE FUNCTION private.posts_before_insert();

CREATE TRIGGER trg_posts_after_insert
  AFTER INSERT ON public.posts
  FOR EACH ROW EXECUTE FUNCTION private.posts_after_insert();

CREATE TRIGGER trg_posts_after_delete
  AFTER DELETE ON public.posts
  FOR EACH ROW EXECUTE FUNCTION private.posts_after_delete();

CREATE TRIGGER trg_posts_before_update
  BEFORE UPDATE ON public.posts
  FOR EACH ROW EXECUTE FUNCTION private.posts_before_update();

-- ----------------------------------------------------------------------------
-- Post Likes: atomic like_count + like notification
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION private.post_likes_after_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_post record;
  v_actor_name text;
BEGIN
  UPDATE public.posts
  SET like_count = like_count + 1
  WHERE id = NEW.post_id
  RETURNING id, user_id, root_post_id, content INTO v_post;

  IF v_post.user_id IS NOT NULL AND v_post.user_id <> NEW.user_id THEN
    SELECT display_name INTO v_actor_name
    FROM public.profiles
    WHERE id = NEW.user_id;

    INSERT INTO public.notifications (
      recipient_id, actor_id, actor_display_name, type, post_id, preview_text
    ) VALUES (
      v_post.user_id,
      NEW.user_id,
      v_actor_name,
      'like',
      COALESCE(v_post.root_post_id, v_post.id),
      left(v_post.content, 100)
    );
  END IF;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION private.post_likes_after_delete()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  UPDATE public.posts
  SET like_count = GREATEST(0, like_count - 1)
  WHERE id = OLD.post_id;
  RETURN OLD;
END;
$$;

CREATE TRIGGER trg_post_likes_after_insert
  AFTER INSERT ON public.post_likes
  FOR EACH ROW EXECUTE FUNCTION private.post_likes_after_insert();

CREATE TRIGGER trg_post_likes_after_delete
  AFTER DELETE ON public.post_likes
  FOR EACH ROW EXECUTE FUNCTION private.post_likes_after_delete();

-- ----------------------------------------------------------------------------
-- Chats: enforce allow_dms & depth <= 1, blocks, atomic chat_count, DM notif
-- ----------------------------------------------------------------------------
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

  IF public.is_blocked_between(NEW.initiator_id, NEW.recipient_id) THEN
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

CREATE OR REPLACE FUNCTION private.chats_after_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  UPDATE public.posts
  SET chat_count = chat_count + 1
  WHERE id = NEW.post_id;

  INSERT INTO public.notifications (
    recipient_id, actor_id, actor_display_name, type, post_id, chat_id, preview_text
  ) VALUES (
    NEW.recipient_id,
    NEW.initiator_id,
    NEW.initiator_display_name,
    'dm',
    NEW.post_id,
    NEW.id,
    'Started a private chat with you'
  );

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION private.chats_before_update()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  -- Prevent clients from tampering with counters, participants, or forging ended_by
  IF current_user IN ('authenticated', 'anon') THEN
    NEW.post_id := OLD.post_id;
    NEW.initiator_id := OLD.initiator_id;
    NEW.recipient_id := OLD.recipient_id;
    NEW.message_count := OLD.message_count;
    NEW.last_message_preview := OLD.last_message_preview;
    NEW.last_message_at := OLD.last_message_at;
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION private.chats_after_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  -- If an ended chat has been removed by both participants, permanently purge its messages
  IF NEW.status = 'ended'
     AND NEW.initiator_hidden_at IS NOT NULL
     AND NEW.recipient_hidden_at IS NOT NULL
     AND (OLD.initiator_hidden_at IS NULL OR OLD.recipient_hidden_at IS NULL) THEN
    DELETE FROM public.chat_messages WHERE chat_id = NEW.id;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_chats_before_insert
  BEFORE INSERT ON public.chats
  FOR EACH ROW EXECUTE FUNCTION private.chats_before_insert();

CREATE TRIGGER trg_chats_after_insert
  AFTER INSERT ON public.chats
  FOR EACH ROW EXECUTE FUNCTION private.chats_after_insert();

CREATE TRIGGER trg_chats_before_update
  BEFORE UPDATE ON public.chats
  FOR EACH ROW EXECUTE FUNCTION private.chats_before_update();

CREATE TRIGGER trg_chats_after_update
  AFTER UPDATE ON public.chats
  FOR EACH ROW EXECUTE FUNCTION private.chats_after_update();

-- ----------------------------------------------------------------------------
-- Chat Messages: enforce active chat, directional media consent, update preview
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION private.chat_messages_before_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_chat record;
  v_recipient_allows boolean;
BEGIN
  SELECT * INTO v_chat FROM public.chats WHERE id = NEW.chat_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Chat not found.' USING ERRCODE = 'P0002';
  END IF;

  IF NEW.sender_id <> v_chat.initiator_id AND NEW.sender_id <> v_chat.recipient_id THEN
    RAISE EXCEPTION 'Not a participant in this chat.' USING ERRCODE = '42501';
  END IF;

  -- Block new messages on ended/blocked chats (except system chat_ended events)
  IF v_chat.status <> 'active' AND NOT (NEW.type = 'system' AND NEW.event_kind = 'chat_ended') THEN
    RAISE EXCEPTION 'This chat has ended.' USING ERRCODE = '42501';
  END IF;

  -- Server-enforce directional media consent for image messages
  IF NEW.type = 'image' THEN
    IF NEW.sender_id = v_chat.initiator_id THEN
      v_recipient_allows := v_chat.recipient_allows_media;
    ELSE
      v_recipient_allows := v_chat.initiator_allows_media;
    END IF;

    IF NOT v_recipient_allows THEN
      RAISE EXCEPTION 'The other person has not enabled photo sharing yet.'
        USING ERRCODE = '42501';
    END IF;
  END IF;

  -- Enforce one pending media request per sender at a time
  IF NEW.type = 'media_request' THEN
    IF EXISTS (
      SELECT 1 FROM public.chat_messages
      WHERE chat_id = NEW.chat_id
        AND sender_id = NEW.sender_id
        AND type = 'media_request'
        AND request_status = 'pending'
    ) THEN
      RAISE EXCEPTION 'A media request is already pending.' USING ERRCODE = 'P0001';
    END IF;
    NEW.request_status := 'pending';
  END IF;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION private.chat_messages_after_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_preview text;
BEGIN
  v_preview := CASE NEW.type
    WHEN 'text' THEN left(NEW.content, 100)
    WHEN 'image' THEN 'Sent a photo'
    WHEN 'media_request' THEN 'Requested to share photos'
    WHEN 'media_status' THEN
      CASE NEW.event_kind
        WHEN 'media_enabled' THEN 'Enabled photo sharing'
        WHEN 'media_disabled' THEN 'Turned off photo sharing'
        ELSE 'Updated media settings'
      END
    WHEN 'system' THEN
      CASE NEW.event_kind
        WHEN 'chat_ended' THEN 'Ended this chat'
        ELSE left(NEW.content, 100)
      END
    ELSE ''
  END;

  UPDATE public.chats
  SET
    message_count = CASE
      WHEN NEW.type IN ('text', 'image') THEN message_count + 1
      ELSE message_count
    END,
    last_message_preview = v_preview,
    last_message_at = NEW.created_at,
    initiator_last_read_at = CASE WHEN NEW.sender_id = initiator_id THEN NEW.created_at ELSE initiator_last_read_at END,
    recipient_last_read_at = CASE WHEN NEW.sender_id = recipient_id THEN NEW.created_at ELSE recipient_last_read_at END
  WHERE id = NEW.chat_id;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_chat_messages_before_insert
  BEFORE INSERT ON public.chat_messages
  FOR EACH ROW EXECUTE FUNCTION private.chat_messages_before_insert();

CREATE TRIGGER trg_chat_messages_after_insert
  AFTER INSERT ON public.chat_messages
  FOR EACH ROW EXECUTE FUNCTION private.chat_messages_after_insert();

-- ----------------------------------------------------------------------------
-- Client-callable RPCs (SECURITY INVOKER — full RLS respected!)
-- ----------------------------------------------------------------------------

-- Hot Feed: Hacker News decay scored in Postgres, respecting RLS + sensitive toggle
CREATE OR REPLACE FUNCTION public.get_hot_posts(
  p_limit integer DEFAULT 20,
  p_offset integer DEFAULT 0,
  p_include_sensitive boolean DEFAULT false
)
RETURNS SETOF public.posts
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT p.*
  FROM public.posts p
  WHERE p.parent_post_id IS NULL
    AND p.is_removed = false
    AND p.created_at >= now() - interval '72 hours'
    AND (p_include_sensitive OR p.is_sensitive = false)
  ORDER BY
    ((p.like_count + (p.reply_count * 1.5) + (p.chat_count * 2.0) + 1.0)
      / power((EXTRACT(EPOCH FROM (now() - p.created_at)) / 3600.0) + 2.0, 1.5)) DESC,
    p.created_at DESC
  LIMIT LEAST(GREATEST(p_limit, 1), 50)
  OFFSET GREATEST(p_offset, 0);
$$;

GRANT EXECUTE ON FUNCTION public.get_hot_posts(integer, integer, boolean) TO authenticated;

-- Mark a chat as read for the calling participant
CREATE OR REPLACE FUNCTION public.mark_chat_read(p_chat_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
BEGIN
  UPDATE public.chats
  SET
    initiator_last_read_at = CASE WHEN initiator_id = v_uid THEN now() ELSE initiator_last_read_at END,
    recipient_last_read_at = CASE WHEN recipient_id = v_uid THEN now() ELSE recipient_last_read_at END
  WHERE id = p_chat_id
    AND (initiator_id = v_uid OR recipient_id = v_uid);
END;
$$;

GRANT EXECUTE ON FUNCTION public.mark_chat_read(uuid) TO authenticated;

-- Hide an ended chat from the calling participant's inbox
CREATE OR REPLACE FUNCTION public.hide_chat(p_chat_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
BEGIN
  UPDATE public.chats
  SET
    initiator_hidden_at = CASE WHEN initiator_id = v_uid THEN now() ELSE initiator_hidden_at END,
    recipient_hidden_at = CASE WHEN recipient_id = v_uid THEN now() ELSE recipient_hidden_at END
  WHERE id = p_chat_id
    AND (initiator_id = v_uid OR recipient_id = v_uid);
END;
$$;

GRANT EXECUTE ON FUNCTION public.hide_chat(uuid) TO authenticated;
