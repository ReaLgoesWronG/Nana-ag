# Nana AG — Product & UX Decision Notes

Living reference for product direction, monetization/cost notes, and UX rules decided during the v2 rebuild.

---

## Core Positioning
- **Vibe:** Modernized, calm, high-craft Whisper/Hush for confessions & secrets — zero bloat, zero spam, no sketchy ad clutter.
- **Core v1 Loop:** `Latest / Hot` feed → Expressive Card Composer → Post Detail + 2-level Replies → 1:1 Private Chats (from L0 & L1, with `allow_dms` toggle).
- **Deferred until after v1 feels addictive:** Groups, Nearby radius feed, full Ad SDK / Nana+ IAP, conversational matchmaker (MBTI/Zodiac vibe matching).

---

## Moderation UX & Cost Rules
- **No public "Under review" tombstones (anti-Hush rule):**
  - Never show `"Content under review"` placeholder cards in public feeds.
  - Pre-publish moderation runs synchronously (~200ms) in `moderate-post`; blocked drafts explain why *only to the author* inside the composer.
  - If a live post is ever held for review (e.g., multiple user reports), **hide it completely from public feeds** via RLS. Only the **author** sees a quiet status pill on their own Profile (*"In review"*).
  - If a removed L1 reply has no L2 children, hide it completely; if it has L2 children, collapse it to a tiny single-line muted *"Reply removed"* note (never a full card).
- **Mature / Sensitive framing:**
  - Use **"Mature / Sensitive (18+)"** instead of "NSFW". Default OFF; never serve ads near sensitive content.
- **Moderation Cost Stack (future plug-ins):**
  - Built-in anti-spam regex (links, phone numbers, Snap/Telegram/OF solicitation): **$0** (live).
  - OpenAI `omni-moderation-latest` (text + image safety, already wired in `moderate-post` via `OPENAI_API_KEY`): **$0** (free endpoint).
  - Optional cheap LLM spam classifier (`gpt-4o-mini` / `gemini-2.5-flash-lite`) for coded solicitation: **~$1–$2 per 100k posts**.
  - Dedicated photo moderation at scale (Sightengine / AWS Rekognition) for consent-gated chat images: **$0** free tier (~1–2k/mo), then **~$1–$2 per 1,000 images**.

---

## UX Audit & Design Backlog
1. **Marvel Snap–Inspired Card Finishes:**
   - Replace flat 2-stop overlays with richer procedural/shader finishes (grain, metallic/holographic refraction, living aurora mesh, bevel rims) once visual references are gathered.
   - Keep zero user-uploaded photo backgrounds on public feeds (protects readability, hosting costs, and moderation).
2. **Post Detail & Replies Rethink:**
   - Audit Post Detail layout — hero confession card should stay the visual centerpiece while exploring cleaner typographic thread styling for replies instead of stacking more gradient boxes.
3. **Two-Device Private Chat Testing:**
   - Verify end-to-end 1:1 chat, context strip + vibe pills, directional photo consent, obscured photo → lightbox reveal, End Chat photo wipe, and Remove/auto-purge.
4. **Monetization (Post-v1):**
   - Hybrid model: respectful opt-in rewarded video (Chat Shield + gifting, Global Pass, single-use premium card finish) + optional **$4.99/mo Nana+** (ad-free + unlimited premium card finishes via native Face ID Apple/Google IAP).
   - First 500 accounts automatically flagged `is_founder = true` from Day 1.
