-- ============================================================================
-- Nana AG — 0008: Curated Card Font Voices
-- Supports 6 curated card fonts while keeping app UI chrome locked to DM Sans.
-- Uses a CHECK constraint on text for easy future additions without enum locks.
-- ============================================================================

ALTER TABLE public.posts
  ADD COLUMN IF NOT EXISTS card_font text NOT NULL DEFAULT 'bricolage';

ALTER TABLE public.posts
  DROP CONSTRAINT IF EXISTS posts_card_font_check;

ALTER TABLE public.posts
  ADD CONSTRAINT posts_card_font_check
  CHECK (card_font IN ('bricolage', 'dm_sans', 'nunito', 'lora', 'jetbrains_mono', 'playpen'));
