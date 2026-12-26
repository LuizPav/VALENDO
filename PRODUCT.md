# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Groups of friends who watch anime, TV series, and movies together while on voice or chat calls (Discord, WhatsApp), joining from both mobile phones and desktop browsers. One player acts as the room host to configure modes, scoring, timer, rounds, and filters; the remaining players join via invite link or 4-character room code.

## Product Purpose

VALENDO is a real-time multiplayer guessing game for anime, characters, openings, TV series, and movies built for fast, frictionless group sessions. Players compete to identify titles from episode stills, character portraits, 30-second openings, TV frames, or text-free movie scenes. Success means a group of friends can open a shared link, jump into a room without creating accounts, switch modes and rules between matches, and play fair rounds together on phones and PCs.

## Positioning

Unlike account-gated or single-mode trivia platforms, VALENDO lets any group join with just a nickname and link, freely switch between five distinct quiz modes (*Animes*, *Personagens*, *Openings*, *Séries*, and *Filmes*) inside the same lobby, toggle between *Tentativa Única* (classic 1-guess) and *Velocidade (Gartic)* (unlimited guesses, 10/8/6/5/4 points), combine Popularity tiers, multi-select Genres/Demographics (including Crime), Minimum Release Year, and character-specific anime filters, and configure an optional round timer with automatic sudden-death tiebreakers — all in Brazilian Portuguese (`pt-BR`).

## Operating Context

- Played live during Discord/WhatsApp calls across mixed desktop and mobile devices.
- Hosted on persistent Node.js hosting (e.g., Render with `npm start`) or shared directly from a host machine via integrated Cloudflare Tunnel (`npm run tunnel`).
- Flexible match pacing: hosts can leave the round timer free (`0`) for call-paced play or set a countdown (`15s`–`60s`, custom up to `120s`). Verdicts stay hidden until everyone responds or time expires, triggering a short `REVELANDO...` broadcast curtain before the eyecatch reveal so nobody gets spoiled. Tied first-place players enter automatic sudden-death `DESEMPATE` rounds. At match end, a 15-second podium screen displays final points and average hit time before returning everyone to the same lobby.

## Capabilities and Constraints

- **Game Modes (5):**
  - *Animes* — episode stills via TMDb API (with automatic Kitsu API fallback when `TMDB_API_KEY` is unset).
  - *Personagens* — popular anime characters via AniList GraphQL API, optionally scoped to selected anime titles.
  - *Openings* — 30-second hard-capped openings via AnisongDB, selectable between Audio-only (MP3) and Video + Audio (WebM, cropped slightly to hide edge title credits).
  - *Séries* — TV series episode frames.
  - *Filmes* — text-free movie stills.
- **Rules & Filtering:**
  - *Tentativa Única (classic):* single guess attempt per player per round; Skip option available; only the first player to guess correctly earns +1 point.
  - *Velocidade (Gartic):* unlimited attempts; correct guesses earn 10 / 8 / 6 / 5 / 4 points by order of completion.
  - Hidden mid-round verdicts and a `REVELANDO...` curtain prevent mid-round spoilers.
  - Configurable round count (1–200) and optional round timer (`0` = Livre, presets `15s` / `30s` / `45s` / `60s`, custom `0`–`120s`).
  - Automatic sudden-death tiebreaker (`DESEMPATE`) when first place is tied after the final round.
  - Multi-select Genre/Demographic chips (`Todos`, Shounen, Seinen, Shoujo, Isekai, Ação, Aventura, Comédia, Drama, Fantasia, Romance, Sci-Fi, Slice of Life, Esportes, Mistério, Suspense, Sobrenatural, Terror, Crime), Popularity tiers (`mainstream`, `popular`, `all`, `underdog`), Minimum Year, and searchable Character Anime picker.
  - Full-catalog autocomplete is always shown regardless of the active draw-pool filter so guesses are not narrowed down artificially.
  - Host moderation: kick players from the room with confirmation modal; seamless reconnect restores a player's seat if disconnected.
- **Durable Constraints:**
  - No mandatory login or user registration — entry must remain nickname + room code/link only.
  - Free public API stack (TMDb free key, Kitsu, AniList GraphQL, AnisongDB) with local disk caching and persistent Node.js + Socket.IO hosting.
  - Interface language is Brazilian Portuguese (`pt-BR`), kept lightweight and responsive for mobile and desktop.
  - Strict anti-cheat on round media: server-side token proxy (`/api/frame/:token`, `/api/media/:token`), `<canvas>` rendering for images, slight anti-credit zoom on opening videos, right-click/drag/long-press blocking, and direct browser-tab navigation blocking (`403`).

## Brand Commitments

- **Name:** `VALENDO`
- **Language & Voice:** Brazilian Portuguese (`pt-BR`); casual, direct, energetic party-game tone without clutter or formal jargon.

## Evidence on Hand

- Working Express + Socket.IO multiplayer web application in `src/` and `public/` (`src/server.js`, `src/game.js`, `public/index.html`, `public/styles.css`, `public/app.js`).
- Live API providers and local caches in `src/tmdb.js`, `src/kitsu.js`, `src/anilist.js`, `src/anilist-meta.js`, `src/openings.js`, and `src/filters.js`.
- Integrated Cloudflare Tunnel launcher in `src/start-tunnel.js`.
- **Absences (do not fabricate):** No user testimonials, external reviews, public usage metrics, or paid/licensed media libraries.

## Product Principles

1. **Zero-friction entry:** Any friend on a call must be able to tap a link, type a nickname, and play immediately with no account wall.
2. **Fair, spoiler-proof competition:** Media origins, filenames, direct image/video tabs, and mid-round verdicts stay hidden until the reveal curtain opens.
3. **Flexible group replayability:** Hosts can switch between all 5 modes, toggle Classic vs Velocidade (Gartic), adjust timers, and combine multi-genre, year, popularity, and character-anime filters between consecutive matches in the same lobby.
4. **Mobile and desktop parity:** Both phone and PC players must have an equally fast, comfortable guessing and autocomplete experience without keyboard occlusion or layout breakage.

## Accessibility & Inclusion

- Responsive touch-friendly mobile and coarse-pointer layout (minimum 44px touch targets via `@media (max-width: 600px), (pointer: coarse)`, in-flow autocomplete below the guess input on mobile, zero horizontal overflow), live announcements for autocomplete status (`#ac-live-status`), `role="progressbar"` meters, `role="timer"` round countdown, and full keyboard navigation (`ArrowUp`, `ArrowDown`, `Enter`, `Escape`, `Alt+R`).
- No formal WCAG certification tier is currently mandated (undecided).
