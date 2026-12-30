# Nana AG

Clean architectural rebuild of **Nana** — a calm, modern anonymous confession & private 1:1 chat mobile app built with **Expo Router**, **TypeScript**, and **Supabase**.

## What's Included in v1
- **Home Feed (`Latest` + `Hot`)** — 2-column portrait confession cards with Postgres-scored Hot ranking (`get_hot_posts`).
- **Marvel Snap–Inspired Card Finishes** — Procedural GPU finishes (`Matte`, `Shimmer`, `Aurora`, and gyroscope tilt-reactive `Prism Foil`) with zero image-hosting or feed-moderation overhead.
- **Card Composer** — 280-char confessions, curated dark palettes, `Allow DMs` toggle, `Mature (18+)` toggle, optional coarse `"City, ST"` tag (never raw GPS), and server-side moderation (`moderate-post` Edge Function).
- **Post Detail + 2-Level Replies (L1 & L2)** — Muted gradient L1 replies with per-reply `Allow DMs` toggle + ⋮ Report/Block menu; compact solid L2 replies (no L3, no DMs).
- **1:1 Private Chats** — Anchored context strip with subtle optional vibe pills (`age`, `gender`, `zodiac`, `MBTI`), directional photo sharing consent (`MediaSettingsModal`), obscured thumbnails opening a fit-to-screen lightbox, emoji reactions, favorites, unread dots, quiet Blocked tab, and server-side **End Chat** (`end-chat` Edge Function wipes both sides' photos and freezes text read-only until hidden/purged).
- **Anonymous Identity & Real Recovery** — Silent first-launch anonymous sign-in with editable generated display name, Founder flag for the first 500 accounts, and PBKDF2-salted server-side recovery (`account-recovery` Edge Function) that restores a real Supabase Auth session.

## One-Time Supabase Dashboard Check
Before launching the app on your phone for the first time, make sure **Anonymous Sign-Ins** are enabled in your new Supabase project (`Nana AG`):
1. Open **Supabase Dashboard → Authentication → Providers / Sign In Settings**.
2. Turn **Allow anonymous sign-ins** **ON**.
3. *(Optional)* Add an `OPENAI_API_KEY` Edge Function secret to enable AI text moderation inside `moderate-post` (anti-spam links/handles filtering is already active without it).

## Run Locally
```bash
npm start
```
Open in **Expo Go** on iOS or Android (same Wi-Fi), or run `npx expo start --tunnel` if your Windows firewall blocks LAN connections.

## Verify Types
```bash
npm run typecheck
```
