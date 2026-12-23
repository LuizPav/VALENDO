# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Groups of friends who watch anime and play together while on voice or chat calls (Discord, WhatsApp), joining from both mobile phones and desktop browsers. One player acts as the room host to configure rounds, mode, and filters; the remaining players join via invite link or 4-character room code.

## Product Purpose

AnimeQuiz is a real-time multiplayer anime guessing game designed for fast, frictionless group sessions. Players compete to identify anime from episode frames, character portraits, or 30-second openings. Success means a group of friends can open a shared link, jump into a room in seconds without creating accounts, switch modes and filters between matches, and play multiple fair rounds together on phones and PCs.

## Positioning

Unlike account-gated or single-mode anime quiz platforms, AnimeQuiz lets any group join with just a nickname and link, freely switch between three distinct quiz formats (Episode Frames, Characters, and 30s Audio/Video Openings) inside the same lobby, and combine all-time Popularity tiers, Genre/Demographic tags (e.g., Shounen, Romance, Isekai), and Minimum Release Year filters — all in a lightweight Brazilian Portuguese (`pt-BR`) web app.

## Operating Context

- Played live during Discord/WhatsApp calls across mixed desktop and mobile devices.
- Hosted on persistent Node.js hosting (e.g., Render with `npm start`) or shared directly from a host machine via integrated Cloudflare Tunnel (`npm run tunnel`).
- Match flow is call-paced rather than rushed: rounds have no countdown timer and end only when every player in the room submits their single attempt or clicks Skip. On reveal, the host advances to the next round at the group's pace. At match end, a 15-second podium screen displays final points and automatically returns everyone to the same lobby for the next match.

## Capabilities and Constraints

- **Game Modes:**
  - *Frames de Anime* — episode stills via TMDb API (with automatic Kitsu API fallback when `TMDB_API_KEY` is unset).
  - *Personagens* — up to 500 popular anime characters via AniList GraphQL API.
  - *Openings* — 30-second hard-capped openings via AnisongDB, selectable between Audio-only (MP3) and Video + Audio (WebM).
- **Rules & Filtering:**
  - Single guess attempt per player per round; Skip option available; only the first player to guess correctly earns +1 point.
  - Custom round count (1–200) and combined filters for Popularity (`mainstream`, `popular`, `all`, `underdog`), Genre/Demographic (17 options), and Minimum Year, with live lobby match counts.
  - Full-catalog autocomplete is always shown regardless of the active draw-pool filter so guesses are not narrowed down artificially.
- **Durable Constraints:**
  - No mandatory login or user registration — entry must remain nickname + room code/link only.
  - 100% free public API stack (TMDb free key, Kitsu, AniList GraphQL, AnisongDB) with local disk caching and simple persistent Node.js + Socket.IO hosting.
  - Interface language is Brazilian Portuguese (`pt-BR`), kept lightweight and responsive for mobile and desktop.
  - Strict anti-cheat on round media: server-side token proxy (`/api/frame/:token`, `/api/media/:token`), `<canvas>` rendering for images, right-click/drag/long-press blocking, and direct browser-tab navigation blocking (`403`).

## Brand Commitments

- **Name:** `AnimeQuiz`
- **Language & Voice:** Brazilian Portuguese (`pt-BR`); casual, direct, energetic party-game tone without clutter or formal jargon.

## Evidence on Hand

- Working Express + Socket.IO multiplayer web application in `src/` and `public/` (`src/server.js`, `src/game.js`, `public/index.html`, `public/styles.css`, `public/app.js`).
- Live API providers and local caches in `src/tmdb.js`, `src/kitsu.js`, `src/anilist.js`, `src/anilist-meta.js`, `src/openings.js`, and `src/filters.js`.
- Integrated Cloudflare Tunnel launcher in `src/start-tunnel.js`.
- **Absences (do not fabricate):** No user testimonials, external reviews, public usage metrics, or paid/licensed media libraries.

## Product Principles

1. **Zero-friction entry:** Any friend on a call must be able to tap a link, type a nickname, and play immediately with no account wall.
2. **Fair, spoiler-proof competition:** Media origins, filenames, and direct image/video tabs must stay hidden; single-attempt + first-correct scoring rewards genuine recognition and speed.
3. **Flexible group replayability:** Hosts can switch between Frames, Characters, and Openings and tailor Popularity, Genre, and Year filters between consecutive matches in the same lobby.
4. **Mobile and desktop parity:** Both phone and PC players must have an equally fast, comfortable guessing and autocomplete experience without keyboard occlusion or layout breakage.

## Accessibility & Inclusion

- Responsive touch-friendly mobile layout (minimum 44px touch targets, upward-opening autocomplete above mobile keyboards, zero horizontal overflow) and full keyboard navigation (`ArrowUp`, `ArrowDown`, `Enter`, `Escape`) for desktop autocomplete.
- No formal WCAG certification tier is currently mandated (undecided).
