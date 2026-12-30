-- ============================================================================
-- Nana AG — 0001: Initial Schema (Enums, Tables, Constraints, Indexes)
-- ============================================================================

-- Non-exposed schema for private secrets & internal trigger functions
CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC;
REVOKE ALL ON SCHEMA private FROM anon, authenticated;

-- ----------------------------------------------------------------------------
-- Enums
-- ----------------------------------------------------------------------------
CREATE TYPE public.gender_type AS ENUM ('male', 'female', 'other');
CREATE TYPE public.age_range_type AS ENUM ('18-20', '21-25', '26-29', '30-35', '36-44', '45+');
CREATE TYPE public.zodiac_type AS ENUM (
  'aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo',
  'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces'
);
CREATE TYPE public.mbti_type AS ENUM (
  'INTJ', 'INTP', 'ENTJ', 'ENTP',
  'INFJ', 'INFP', 'ENFJ', 'ENFP',
  'ISTJ', 'ISFJ', 'ESTJ', 'ESFJ',
  'ISTP', 'ISFP', 'ESTP', 'ESFP'
);
CREATE TYPE public.background_type AS ENUM ('solid', 'gradient');
CREATE TYPE public.card_finish_type AS ENUM ('matte', 'shimmer', 'aurora', 'prism_foil');
CREATE TYPE public.chat_status AS ENUM ('active', 'ended', 'blocked');
CREATE TYPE public.chat_message_type AS ENUM ('text', 'image', 'media_request', 'media_status', 'system');
CREATE TYPE public.media_request_status AS ENUM ('pending', 'allowed', 'declined');
CREATE TYPE public.media_event_kind AS ENUM ('media_enabled', 'media_disabled', 'chat_ended');
CREATE TYPE public.notification_type AS ENUM ('like', 'reply', 'dm');
CREATE TYPE public.report_target_type AS ENUM ('post', 'chat', 'user');
CREATE TYPE public.report_reason AS ENUM (
  'spam', 'harassment', 'hate_speech', 'explicit_content', 'self_harm', 'other'
);
CREATE TYPE public.report_status AS ENUM ('pending', 'reviewed', 'resolved');

-- ----------------------------------------------------------------------------
-- public.profiles — Safe, non-sensitive anonymous identity & chat vibe pills
-- (Secrets like recovery hash & push tokens live in separate private tables.)
-- ----------------------------------------------------------------------------
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text NOT NULL
    CHECK (char_length(trim(display_name)) BETWEEN 2 AND 30),
  gender public.gender_type,
  age_range public.age_range_type,
  zodiac public.zodiac_type,
  myers_briggs public.mbti_type,
  gender_updated_at timestamptz,
  age_range_updated_at timestamptz,
  zodiac_updated_at timestamptz,
  is_founder boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- public.user_settings — Strictly owner-only preferences & push token
-- ----------------------------------------------------------------------------
CREATE TABLE public.user_settings (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  sensitive_enabled boolean NOT NULL DEFAULT false,
  default_allow_dms boolean NOT NULL DEFAULT true,
  push_token text,
  is_shadow_banned boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- private.user_recovery — Salted recovery hashes (never exposed via Data API)
-- ----------------------------------------------------------------------------
CREATE TABLE private.user_recovery (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  code_salt text NOT NULL,
  code_hash text NOT NULL UNIQUE,
  failed_attempts integer NOT NULL DEFAULT 0,
  locked_until timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- public.posts — Confessions (depth 0), L1 replies (depth 1), L2 replies (depth 2)
-- ----------------------------------------------------------------------------
CREATE TABLE public.posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  parent_post_id uuid REFERENCES public.posts(id) ON DELETE CASCADE,
  root_post_id uuid REFERENCES public.posts(id) ON DELETE CASCADE,
  depth smallint NOT NULL DEFAULT 0 CHECK (depth BETWEEN 0 AND 2),
  display_name text NOT NULL CHECK (char_length(trim(display_name)) BETWEEN 2 AND 30),
  content text NOT NULL CHECK (char_length(trim(content)) BETWEEN 1 AND 280),
  background_type public.background_type NOT NULL DEFAULT 'gradient',
  background_value text NOT NULL,
  card_finish public.card_finish_type NOT NULL DEFAULT 'matte',
  location_label text CHECK (location_label IS NULL OR char_length(location_label) <= 80),
  allow_dms boolean NOT NULL DEFAULT true,
  is_sensitive boolean NOT NULL DEFAULT false,
  is_removed boolean NOT NULL DEFAULT false,
  like_count integer NOT NULL DEFAULT 0 CHECK (like_count >= 0),
  reply_count integer NOT NULL DEFAULT 0 CHECK (reply_count >= 0),
  chat_count integer NOT NULL DEFAULT 0 CHECK (chat_count >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_posts_feed_latest
  ON public.posts (created_at DESC)
  WHERE parent_post_id IS NULL AND is_removed = false;

CREATE INDEX idx_posts_feed_hot
  ON public.posts (created_at DESC, like_count DESC)
  WHERE parent_post_id IS NULL AND is_removed = false;

CREATE INDEX idx_posts_parent_created
  ON public.posts (parent_post_id, created_at ASC)
  WHERE parent_post_id IS NOT NULL AND is_removed = false;

CREATE INDEX idx_posts_root_depth_created
  ON public.posts (root_post_id, depth, created_at ASC)
  WHERE root_post_id IS NOT NULL AND is_removed = false;

CREATE INDEX idx_posts_user_created
  ON public.posts (user_id, created_at DESC);

-- ----------------------------------------------------------------------------
-- public.post_likes
-- ----------------------------------------------------------------------------
CREATE TABLE public.post_likes (
  post_id uuid NOT NULL REFERENCES public.posts(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (post_id, user_id)
);

CREATE INDEX idx_post_likes_user ON public.post_likes (user_id, post_id);

-- ----------------------------------------------------------------------------
-- public.blocks — Symmetric effect in queries; hidden from blocked user
-- ----------------------------------------------------------------------------
CREATE TABLE public.blocks (
  blocker_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  blocked_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (blocker_id, blocked_id),
  CHECK (blocker_id <> blocked_id)
);

CREATE INDEX idx_blocks_blocked ON public.blocks (blocked_id, blocker_id);

-- ----------------------------------------------------------------------------
-- public.chats — 1:1 private chats anchored to an L0 post or L1 reply
-- ----------------------------------------------------------------------------
CREATE TABLE public.chats (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid NOT NULL REFERENCES public.posts(id) ON DELETE CASCADE,
  initiator_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  recipient_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  initiator_display_name text NOT NULL,
  recipient_display_name text NOT NULL,
  initiator_allows_media boolean NOT NULL DEFAULT false,
  recipient_allows_media boolean NOT NULL DEFAULT false,
  status public.chat_status NOT NULL DEFAULT 'active',
  ended_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  ended_at timestamptz,
  initiator_hidden_at timestamptz,
  recipient_hidden_at timestamptz,
  initiator_last_read_at timestamptz NOT NULL DEFAULT now(),
  recipient_last_read_at timestamptz NOT NULL DEFAULT now(),
  last_message_preview text,
  last_message_at timestamptz NOT NULL DEFAULT now(),
  message_count integer NOT NULL DEFAULT 0 CHECK (message_count >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (initiator_id <> recipient_id)
);

-- Prevent duplicate chats between the same pair of users for the same post
CREATE UNIQUE INDEX idx_chats_unique_post_pair
  ON public.chats (post_id, LEAST(initiator_id, recipient_id), GREATEST(initiator_id, recipient_id));

CREATE INDEX idx_chats_initiator_recent ON public.chats (initiator_id, last_message_at DESC);
CREATE INDEX idx_chats_recipient_recent ON public.chats (recipient_id, last_message_at DESC);

-- ----------------------------------------------------------------------------
-- public.chat_messages — Single ordered timeline (text, image, consent, system)
-- ----------------------------------------------------------------------------
CREATE TABLE public.chat_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  chat_id uuid NOT NULL REFERENCES public.chats(id) ON DELETE CASCADE,
  sender_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  type public.chat_message_type NOT NULL DEFAULT 'text',
  content text NOT NULL DEFAULT '' CHECK (char_length(content) <= 2000),
  image_path text,
  image_deleted boolean NOT NULL DEFAULT false,
  request_status public.media_request_status,
  event_kind public.media_event_kind,
  reaction_emoji text CHECK (reaction_emoji IS NULL OR char_length(reaction_emoji) <= 16),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_chat_messages_chat_created
  ON public.chat_messages (chat_id, created_at ASC);

-- ----------------------------------------------------------------------------
-- public.chat_favorites
-- ----------------------------------------------------------------------------
CREATE TABLE public.chat_favorites (
  chat_id uuid NOT NULL REFERENCES public.chats(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (chat_id, user_id)
);

CREATE INDEX idx_chat_favorites_user ON public.chat_favorites (user_id, created_at DESC);

-- ----------------------------------------------------------------------------
-- public.notifications — Created by database triggers
-- ----------------------------------------------------------------------------
CREATE TABLE public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  actor_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  actor_display_name text,
  type public.notification_type NOT NULL,
  post_id uuid REFERENCES public.posts(id) ON DELETE CASCADE,
  chat_id uuid REFERENCES public.chats(id) ON DELETE CASCADE,
  preview_text text,
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_notifications_recipient_created
  ON public.notifications (recipient_id, created_at DESC);

CREATE INDEX idx_notifications_recipient_unread
  ON public.notifications (recipient_id)
  WHERE is_read = false;

-- ----------------------------------------------------------------------------
-- public.reports — Apple UGC compliance (posts, chats, users)
-- ----------------------------------------------------------------------------
CREATE TABLE public.reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  target_type public.report_target_type NOT NULL,
  target_post_id uuid REFERENCES public.posts(id) ON DELETE SET NULL,
  target_chat_id uuid REFERENCES public.chats(id) ON DELETE SET NULL,
  target_user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  reason public.report_reason NOT NULL,
  details text CHECK (details IS NULL OR char_length(details) <= 500),
  status public.report_status NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_reports_status_created ON public.reports (status, created_at DESC);
