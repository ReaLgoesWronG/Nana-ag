-- ============================================================================
-- Nana AG — 0003: Row-Level Security, Private Storage Bucket, and Realtime
-- ============================================================================

-- ----------------------------------------------------------------------------
-- Enable RLS on every public table (+ defense-in-depth on private)
-- ----------------------------------------------------------------------------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.user_recovery ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.post_likes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blocks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chats ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_favorites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;

-- ----------------------------------------------------------------------------
-- public.profiles
-- Public identity only (no secrets). Any signed-in user can read display names
-- & optional vibe pills; users can only insert/update/delete their own row.
-- ----------------------------------------------------------------------------
CREATE POLICY profiles_select_authenticated ON public.profiles
  FOR SELECT TO authenticated
  USING (true);

CREATE POLICY profiles_insert_own ON public.profiles
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = id);

CREATE POLICY profiles_update_own ON public.profiles
  FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = id)
  WITH CHECK ((SELECT auth.uid()) = id);

CREATE POLICY profiles_delete_own ON public.profiles
  FOR DELETE TO authenticated
  USING ((SELECT auth.uid()) = id);

-- ----------------------------------------------------------------------------
-- public.user_settings (strictly owner-only)
-- ----------------------------------------------------------------------------
CREATE POLICY user_settings_select_own ON public.user_settings
  FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);

CREATE POLICY user_settings_insert_own ON public.user_settings
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY user_settings_update_own ON public.user_settings
  FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

-- ----------------------------------------------------------------------------
-- public.posts (filter removed posts + blocked users symmetrically)
-- ----------------------------------------------------------------------------
CREATE POLICY posts_select_visible ON public.posts
  FOR SELECT TO authenticated
  USING (
    is_removed = false
    AND NOT public.is_blocked_between((SELECT auth.uid()), user_id)
  );

CREATE POLICY posts_insert_own ON public.posts
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY posts_update_own ON public.posts
  FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY posts_delete_own ON public.posts
  FOR DELETE TO authenticated
  USING ((SELECT auth.uid()) = user_id);

-- ----------------------------------------------------------------------------
-- public.post_likes
-- ----------------------------------------------------------------------------
CREATE POLICY post_likes_select_own ON public.post_likes
  FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);

CREATE POLICY post_likes_insert_own ON public.post_likes
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY post_likes_delete_own ON public.post_likes
  FOR DELETE TO authenticated
  USING ((SELECT auth.uid()) = user_id);

-- ----------------------------------------------------------------------------
-- public.blocks (strictly blocker-only; blocked user never sees they are blocked)
-- ----------------------------------------------------------------------------
CREATE POLICY blocks_select_own ON public.blocks
  FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = blocker_id);

CREATE POLICY blocks_insert_own ON public.blocks
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = blocker_id);

CREATE POLICY blocks_delete_own ON public.blocks
  FOR DELETE TO authenticated
  USING ((SELECT auth.uid()) = blocker_id);

-- ----------------------------------------------------------------------------
-- public.chats (strictly participants only)
-- ----------------------------------------------------------------------------
CREATE POLICY chats_select_participant ON public.chats
  FOR SELECT TO authenticated
  USING (
    (SELECT auth.uid()) = initiator_id
    OR (SELECT auth.uid()) = recipient_id
  );

CREATE POLICY chats_insert_initiator ON public.chats
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = initiator_id);

CREATE POLICY chats_update_participant ON public.chats
  FOR UPDATE TO authenticated
  USING (
    (SELECT auth.uid()) = initiator_id
    OR (SELECT auth.uid()) = recipient_id
  )
  WITH CHECK (
    (SELECT auth.uid()) = initiator_id
    OR (SELECT auth.uid()) = recipient_id
  );

-- ----------------------------------------------------------------------------
-- public.chat_messages (strictly participants only)
-- ----------------------------------------------------------------------------
CREATE POLICY chat_messages_select_participant ON public.chat_messages
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.chats c
      WHERE c.id = chat_messages.chat_id
        AND (c.initiator_id = (SELECT auth.uid()) OR c.recipient_id = (SELECT auth.uid()))
    )
  );

CREATE POLICY chat_messages_insert_participant ON public.chat_messages
  FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT auth.uid()) = sender_id
    AND EXISTS (
      SELECT 1 FROM public.chats c
      WHERE c.id = chat_messages.chat_id
        AND (c.initiator_id = (SELECT auth.uid()) OR c.recipient_id = (SELECT auth.uid()))
    )
  );

CREATE POLICY chat_messages_update_participant ON public.chat_messages
  FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.chats c
      WHERE c.id = chat_messages.chat_id
        AND (c.initiator_id = (SELECT auth.uid()) OR c.recipient_id = (SELECT auth.uid()))
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.chats c
      WHERE c.id = chat_messages.chat_id
        AND (c.initiator_id = (SELECT auth.uid()) OR c.recipient_id = (SELECT auth.uid()))
    )
  );

-- ----------------------------------------------------------------------------
-- public.chat_favorites (strictly own favorites on chats you participate in)
-- ----------------------------------------------------------------------------
CREATE POLICY chat_favorites_select_own ON public.chat_favorites
  FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);

CREATE POLICY chat_favorites_insert_own ON public.chat_favorites
  FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT auth.uid()) = user_id
    AND EXISTS (
      SELECT 1 FROM public.chats c
      WHERE c.id = chat_favorites.chat_id
        AND (c.initiator_id = (SELECT auth.uid()) OR c.recipient_id = (SELECT auth.uid()))
    )
  );

CREATE POLICY chat_favorites_delete_own ON public.chat_favorites
  FOR DELETE TO authenticated
  USING ((SELECT auth.uid()) = user_id);

-- ----------------------------------------------------------------------------
-- public.notifications (strictly recipient-only; created by DB triggers)
-- ----------------------------------------------------------------------------
CREATE POLICY notifications_select_own ON public.notifications
  FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = recipient_id);

CREATE POLICY notifications_update_own ON public.notifications
  FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = recipient_id)
  WITH CHECK ((SELECT auth.uid()) = recipient_id);

CREATE POLICY notifications_delete_own ON public.notifications
  FOR DELETE TO authenticated
  USING ((SELECT auth.uid()) = recipient_id);

-- ----------------------------------------------------------------------------
-- public.reports (reporters can file and view their own reports)
-- ----------------------------------------------------------------------------
CREATE POLICY reports_select_own ON public.reports
  FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = reporter_id);

CREATE POLICY reports_insert_own ON public.reports
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = reporter_id);

-- ----------------------------------------------------------------------------
-- Private Storage Bucket: chat-images (strictly participant-only!)
-- Path convention: {chat_id}/{sender_id}/{filename}
-- ----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'chat-images',
  'chat-images',
  false,
  10485760, -- 10 MB max
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/heic']
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

CREATE POLICY chat_images_select_participant ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'chat-images'
    AND EXISTS (
      SELECT 1 FROM public.chats c
      WHERE c.id::text = (storage.foldername(name))[1]
        AND (c.initiator_id = (SELECT auth.uid()) OR c.recipient_id = (SELECT auth.uid()))
    )
  );

CREATE POLICY chat_images_insert_consented ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'chat-images'
    AND (storage.foldername(name))[2] = (SELECT auth.uid())::text
    AND EXISTS (
      SELECT 1 FROM public.chats c
      WHERE c.id::text = (storage.foldername(name))[1]
        AND c.status = 'active'
        AND (
          (c.initiator_id = (SELECT auth.uid()) AND c.recipient_allows_media = true)
          OR (c.recipient_id = (SELECT auth.uid()) AND c.initiator_allows_media = true)
        )
    )
  );

CREATE POLICY chat_images_delete_own ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'chat-images'
    AND (storage.foldername(name))[2] = (SELECT auth.uid())::text
  );

-- ----------------------------------------------------------------------------
-- Realtime publication
-- ----------------------------------------------------------------------------
ALTER PUBLICATION supabase_realtime ADD TABLE public.chats;
ALTER PUBLICATION supabase_realtime ADD TABLE public.chat_messages;
ALTER PUBLICATION supabase_realtime ADD TABLE public.chat_favorites;
ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
