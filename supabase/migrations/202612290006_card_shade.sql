-- ============================================================================
-- Nana AG — 0006: Card Shade / Mood Glaze (vivid | deep | noir)
-- Lets users tint any palette deeper without losing clean contrast.
-- ============================================================================

CREATE TYPE public.card_shade_type AS ENUM ('vivid', 'deep', 'noir');

ALTER TABLE public.posts
  ADD COLUMN IF NOT EXISTS card_shade public.card_shade_type NOT NULL DEFAULT 'vivid';
