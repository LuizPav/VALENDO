---
name: QuizHub
description: Late-night broadcast eyecatch design system for real-time multiplayer anime, series, and movie quizzes
colors:
  carbon-ink: "#101115"
  studio-slate: "#16181f"
  panel-raised: "#1c1f29"
  surface-hover: "#242836"
  input-well: "#0c0d11"
  hairline-border: "#2b2f3c"
  strong-border: "#636c85"
  border-hover: "#7d87a3"
  paper-ink: "#f4f1ea"
  pure-white: "#ffffff"
  muted-ink: "#a8aeb9"
  placeholder-ink: "#8b92a1"
  broadcast-vermilion: "#d41640"
  broadcast-vermilion-deep: "#b81136"
  error-text: "#fecdd3"
  wrong-text: "#fda4af"
  signal-gold: "#eab308"
  signal-gold-deep: "#d4a007"
  warn-text: "#fde047"
  hit-emerald: "#10b981"
  hit-mint: "#6ee7b7"
  late-blue: "#93c5fd"
typography:
  display:
    fontFamily: "Barlow Condensed, system-ui, sans-serif"
    fontSize: "3.1rem"
    fontWeight: 800
    lineHeight: 1.06
    letterSpacing: "0.01em"
  headline:
    fontFamily: "Barlow Condensed, system-ui, sans-serif"
    fontSize: "1.9rem"
    fontWeight: 800
    lineHeight: 1.08
    letterSpacing: "0.02em"
  title:
    fontFamily: "Barlow Condensed, system-ui, sans-serif"
    fontSize: "1.4rem"
    fontWeight: 800
    lineHeight: 1.15
    letterSpacing: "0.02em"
  body:
    fontFamily: "Manrope, system-ui, -apple-system, sans-serif"
    fontSize: "0.94rem"
    fontWeight: 600
    lineHeight: 1.48
  label:
    fontFamily: "Manrope, system-ui, -apple-system, sans-serif"
    fontSize: "0.78rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "0.05em"
  mono:
    fontFamily: "JetBrains Mono, ui-monospace, monospace"
    fontSize: "0.84rem"
    fontWeight: 700
    lineHeight: 1.2
    fontFeature: "tnum"
rounded:
  none: "0px"
  bar: "2px"
  xs: "4px"
  sm: "6px"
  md: "10px"
  pill: "999px"
spacing:
  xs: "6px"
  sm: "8px"
  md: "14px"
  lg: "20px"
  xl: "26px"
components:
  button-primary:
    backgroundColor: "{colors.broadcast-vermilion}"
    textColor: "#ffffff"
    rounded: "{rounded.sm}"
    padding: "10px 18px"
    height: "44px"
  button-primary-hover:
    backgroundColor: "{colors.broadcast-vermilion-deep}"
  button-gold:
    backgroundColor: "{colors.signal-gold}"
    textColor: "{colors.carbon-ink}"
    rounded: "{rounded.sm}"
    padding: "10px 18px"
    height: "44px"
  button-gold-hover:
    backgroundColor: "{colors.signal-gold-deep}"
  button-ghost:
    backgroundColor: "{colors.panel-raised}"
    textColor: "{colors.paper-ink}"
    rounded: "{rounded.sm}"
    padding: "10px 18px"
    height: "44px"
  active-chip:
    backgroundColor: "rgba(234, 179, 8, 0.14)"
    borderColor: "{colors.signal-gold}"
    textColor: "{colors.warn-text}"
    rounded: "{rounded.sm}"
  input-field:
    backgroundColor: "{colors.input-well}"
    textColor: "{colors.paper-ink}"
    rounded: "{rounded.sm}"
    padding: "11px 14px"
    height: "44px"
  surface-panel:
    backgroundColor: "{colors.studio-slate}"
    textColor: "{colors.paper-ink}"
    rounded: "{rounded.md}"
    padding: "20px 22px"
---

# Design System: QuizHub

## Overview
**Creative North Star: "Late-Night Broadcast Eyecatch"**

QuizHub borrows its visual discipline from late-night television broadcasts and mid-episode eyecatch title cards: matte carbon-ink surfaces keep the screening room quiet so the 16:9 anime, TV series, movie frame, or character artwork commands every ounce of color and attention. Controls snap with zero decorative blur, zero gradients, and unmistakable contrast built for friends racing on desktop Discord calls and mobile phones in dim rooms.

The system explicitly rejects generic dark-glass purple/cyan SaaS aesthetics, gradient headline text, ambient glowing background orbs, eyebrow kickers stacked over headings, one-sided rounded accent bars, and raw emojis used as UI icons.

**Key Characteristics:**
- Native dark chrome (`color-scheme: dark`) on matte carbon-ink ground (`#101115`) with native number spin arrows hidden
- High-contrast Broadcast Vermilion (`#d41640`) for primary live actions, `NO AR`, and `DESEMPATE` badges
- Refined Signal Gold (`#eab308`): solid fill with Carbon Ink (`#101115`) strictly on action buttons; recessed `--gold-tint` with `--warn-text` (`#fde047`) on active chips and format pills
- Condensed broadcast display headings (`Barlow Condensed`) paired with crisp UI sans (`Manrope`) and tabular data numerals (`JetBrains Mono`)
- Square-cornered 16:9 viewfinder frame with hairline vermilion corner ticks and an animated `REVELANDO...` broadcast curtain wipe
- Flat border-defined elevation with snappy state changes and full WCAG AA legibility

## Colors
A restrained late-night broadcast palette built on matte carbon neutrals, punctuated by vermilion for live triggers and signal gold for secondary CTAs, room codes, timers, and active selection tints.

### Primary
- **Broadcast Vermilion** (`#d41640`, hover `#b81136`): Primary CTAs (`Criar Sala`, `Chutar`, `Iniciar Partida`, `Próxima rodada`, `Remover`), the `NO AR` and `DESEMPATE` badges, topbar divider rule, and 16:9 viewfinder corner ticks. Always paired with pure white (`#ffffff`, ≥5.2:1 WCAG AA).

### Secondary
- **Signal Gold** (`#eab308`, hover `#d4a007`): Solid fill with Carbon Ink (`#101115`) on high-priority action buttons (`.btn-gold`, `#btn-copy-link`, `#btn-join-room`, `#btn-media-toggle`). As a recessed tint (`rgba(234, 179, 8, 0.14)` with `#eab308` border and `#fde047` `--warn-text`), it marks active `.format-pill`, `.preset-chip`, `.genre-chip`, and `.char-anime-chip` selections. Also used for room codes, round numbers, timers, autocomplete match highlights, and keyboard `:focus-visible` rings.

### Tertiary
- **Hit Emerald** (`#10b981`) & **Hit Mint** (`#6ee7b7`): First-place round winners, `.verdict-first` banners, and available draw-pool confirmation.
- **Late Blue** (`#93c5fd`): Subsequent correct answers (`correct-late` / `.verdict-correct`).

### Neutral & Semantic Tokens
- **Carbon Ink** (`#101115`), **Studio Slate** (`#16181f`), **Panel Raised** (`#1c1f29`), **Surface Hover** (`#242836`), **Input Well** (`#0c0d11`).
- **Hairline Border** (`#2b2f3c`), **Strong Border** (`#636c85`, ≥3.1:1 WCAG 1.4.11), **Border Hover** (`#7d87a3`).
- **Paper Ink** (`#f4f1ea`), **Muted Ink** (`#a8aeb9`), **Placeholder Ink** (`#8b92a1`).
- **Semantic Text Tokens:** `--warn-text` (`#fde047`), `--error-text` (`#fecdd3`), `--wrong-text` (`#fda4af`).

### Named Rules
**The Refined Gold Rule.** Solid Signal Gold (`#eab308`) with Carbon Ink (`#101115`) belongs exclusively to action buttons (`.btn-gold`, `#btn-copy-link`, `#btn-join-room`, `#btn-media-toggle`). Selected/active toggles, format pills, genre chips, preset chips, character-anime chips, and `.host-badge` tags use recessed gold tint (`--gold-tint`, `--gold-border`/`--gold` border, `--warn-text` `#fde047`) so active filters and role labels never compete with primary CTAs.

**The Quiet Frame Rule.** All ambient surfaces stay neutral matte charcoal (`#101115`–`#1c1f29`) with zero colored blurs or gradients behind cards so the quiz still or character portrait remains the sole chromatic hero.

## Typography
**Display / Body / Mono Fonts:** `Barlow Condensed` (700/800) for broadcast display titles, brand lockup, round counters, `REVELANDO...` curtain, `DESEMPATE` badge, and reveal headings; `Manrope` (500–800) for scannable UI controls, multi-genre chips, hints, and autocomplete rows; `JetBrains Mono` (500/700) strictly for room codes, tabular scores, round timers, response counts, podium average hit time (`média 4.2s`), keyboard caps, and 30-second opening timecodes.

### Hierarchy
- **Display** (`Barlow Condensed`, 800, `clamp(2.1rem, 4.3vw, 3.1rem)`, line-height `1.06`, uppercase, `text-wrap: balance`): Home hero headline.
- **Headline** (`Barlow Condensed`, 800, `1.8rem`–`2.3rem`, line-height `1.08`, uppercase): Brand title, reveal title, and final podium heading.
- **Title** (`Barlow Condensed`, 800, `1.35rem`–`1.65rem`, line-height `1.15`, uppercase): Section headers (`Criar Nova Sala`, `Placar ao Vivo`, `RODADA 01 / 10`).
- **Body** (`Manrope`, 600/700, `0.92rem`–`1.02rem`, line-height `1.48`, `text-wrap: pretty`): Descriptions, autocomplete suggestions, player names, and modal instructions.
- **Label** (`Manrope`, 700, `0.78rem`, uppercase, tracking `0.05em`): Form field labels and metadata keys.
- **Mono Data** (`JetBrains Mono`, 700, `0.78rem`–`2.15rem`, `tabular-nums`): Room codes (`K7M2`), round timers (`00:30`), scores (`10 pts`), response counts (`2 / 4`), average time (`média 4.2s`), and opening scrub timer (`00:12 / 00:30`).

## Layout
- **Container:** Centered `.app-shell` capped at `1240px` (`padding: 16px 24px 48px` desktop, `12px 12px 56px` mobile). `#view-game` carries no extra bottom padding slab.
- **Desktop Grids:** Lobby splits `1.65fr 1fr` (tightening to `1.45fr 1fr` at `≤1060px`). The 5-mode `.mode-selector` uses 5 columns on wide desktop (`>1060px`), 3 columns at `≤1060px`, and equal-width single-column horizontal cards at `≤600px`. `.lobby-rules-row` pairs `#scoring-mode-selector` and round timer in a `1fr 1fr` row collapsing to `1fr` at `≤760px`. Game splits `1fr 330px` (`1fr 290px` at `≤1060px`).
- **Stage Geometry:** `.frame-card` maintains exact `16:9` aspect ratio on desktop via `max-height: clamp(220px, 39vh, 410px)` paired with `max-width: calc(clamp(220px, 39vh, 410px) * 16 / 9)` (`margin: 0 auto`) so the reveal band and round result chips fit inside an `800px` desktop viewport. Opening Video mode tightens to `max-height: clamp(190px, 31vh, 330px)` (`16:9`) so `#opening-controls` + `#reveal-box` remain inside `800px`. Opening Audio mode uses a compact deck (`max-width: 100%; aspect-ratio: auto; height: clamp(180px, 28vh, 240px)` desktop; `height: 170px; min-height: 170px` on `≤600px`) so reveal chips and CTAs fit cleanly above the fold. Opening `<video>` applies `transform: scale(1.06)` to crop edge credit logos out of view.
- **Breakpoints:** `1060px` (3-column modes, compact two-column laptop), `760px` (single-column collapse + in-flow autocomplete below `.input-group` + stacked rules row; `min-width: 761px` makes `.lobby-players-panel` and `.scoreboard-panel` sticky), `600px` and `(pointer: coarse)` (44px touch targets across chips, buttons, `.btn-kick`, and inputs; single-row mobile lobby topbar, symmetric `Lobby`/`Sair` short labels in game, compact `.in-reveal` opening controls, and bottom-anchored toast respecting `env(safe-area-inset-bottom)`).

## Elevation & Depth
Flat tonal layering with explicit single-declaration hairline borders — zero drop shadows, zero `backdrop-filter` blur, zero gradients, and zero colored glow halos. Depth steps cleanly between Input Well (`#0c0d11`), Carbon Ink (`#101115`), Studio Slate (`#16181f`), and Panel Raised (`#1c1f29`) separated by `1px` borders (`#2b2f3c` / `#3d4356`).

### Named Rules
**The Single-Elevation Rule.** Every container declares its boundary once with a crisp `1px` border (never stacking a border with a soft box-shadow or backdrop blur).

## Shapes
- **Viewfinder Frame (`.frame-card`):** Sharp square corners (`0px` radius) framed by four `14px` vermilion `2px` corner ticks.
- **Panels & Modals (`.surface`):** Crisp `10px` radius.
- **Controls, Inputs, Chips, Player Rows:** Tight utilitarian `6px` radius, with `4px` on small tags (`NO AR`, `DESEMPATE`, `HOST`, `Enter` keycaps).
- **Progress Bars & Curtain Track:** Full pill (`999px`) at `4px`–`6px` height.
- **Equalizer Bars:** `2px` radius.

## Components
- **Primary & Gold Action Buttons (`.btn-primary`, `.btn-gold`, `.btn-ghost`):** Crisp utilitarian triggers (`6px` radius, `min-height: 44px`). Vermilion for commits, solid Signal Gold (`#101115` ink) for secondary high-priority actions, Ghost for utility.
- **5-Mode Selector (`#mode-selector`):** Stacked icon-above-text cards (`Animes`, `Personagens`, `Openings`, `Séries`, `Filmes`) with `aria-pressed` state and vermilion active tint.
- **Rules & Filter Controls:** `#scoring-mode-selector` (`Tentativa Única` vs `Velocidade (Gartic)`), round timer (`#input-round-time` + `#round-time-presets`), multi-select `#genre-chips` (`Todos` + 18 genres/demographics including `Crime`), and searchable `#character-animes-wrap` (`#input-char-anime-search`, `#char-animes-selected-bar`, `#char-animes-list` max-height `150px`). All active chips use the recessed gold tint.
- **Stage Header & Badges:** `#game-round-badge`, solid vermilion `#overtime-badge` (`DESEMPATE`), `#game-mode-badge`, `#round-timer-badge` (`.urgent` shifts to `--red-tint` / `--error-text`), and `#responses-badge` above a `role="progressbar"` track.
- **Reveal Curtain (`#reveal-curtain`):** Full-coverage overlay inside `.frame-card` displaying `REVELANDO...` above a two-tone segmented vermilion/gold horizontal scan bar animated via GPU `transform: scaleX(...)` (`1.15s cubic-bezier(0.16, 1, 0.3, 1)`). Zero CSS gradients.
- **Eyecatch Reveal Band (`#reveal-box`):** Gold-bordered reveal card leading with `#reveal-verdict-banner` (`.verdict-first`, `.verdict-correct`, `.verdict-wrong`, `.verdict-skipped`, `.verdict-timeout`), followed by poster, title, details, per-player chips, and host `Próxima rodada` CTA.
- **Scoreboard & Moderation (`.player-item`, `.player-right`, `.btn-kick`):** High-contrast avatar, truncated name + `.host-badge` (`--gold-tint`, `--gold-border`, `--warn-text`, `4px` radius), tabular score, and compact host kick button (`32×32px` desktop, `44×44px` mobile/coarse) opening `#modal-kick`.
- **WAI-ARIA Autocomplete (`#input-guess` + `#autocomplete-list` + `#ac-live-status`):** Full-catalog suggestions always opening downward on desktop (`top: calc(100% + 6px); bottom: auto; max-height: min(210px, 28vh)`) and switching to normal in-flow layout directly below `.input-group` on `≤760px` (`position: static; max-height: 185px`) so suggestions never cover `#frame-card`, with inert `.autocomplete-empty` states (no hover highlight).
- **Stepped Podium (`.podium-slot`):** Distinct heights for `place-1` (`178px`), `place-2` (`146px`), and `place-3` (`118px`) with `.podium-avg-time` mono subtitle (`média 4.2s`).

## Do's and Don'ts

### Do:
- **Do** keep solid Signal Gold (`#eab308`) with Carbon Ink (`#101115`) strictly for action buttons, and use `--gold-tint` + `--warn-text` (`#fde047`) for active pills and chips.
- **Do** enforce `44px` minimum touch targets under `@media (max-width: 600px), (pointer: coarse)`.
- **Do** author UI icons as crisp inline SVGs (`stroke-width="2"`) matching active foreground ink.
- **Do** withhold verdicts until reveal and open `#reveal-curtain` before showing answers.
- **Do** keep motion GPU-composited (`transform`, `opacity`, `clip-path`) with Broadcast Eyecatch timing (`cubic-bezier(0.16, 1, 0.3, 1)`).
- **Do** honor `@media (prefers-reduced-motion: reduce)` by disabling spatial animations while preserving legible color/border/opacity transitions and gentle opacity fades on modals and `#reveal-curtain`.

### Don't:
- **Don't** introduce CSS gradients, `.gradient-text`, `backdrop-filter` glassmorphism, or blurred ambient background orbs.
- **Don't** place tracked uppercase eyebrow/kicker labels directly above headings.
- **Don't** combine one-sided colored accent bars with rounded card corners; use full borders and subtle tints.
- **Don't** use raw Unicode emojis as UI icons or bright light-mode grounds.
- **Don't** expose external media URLs, empty `<img src>` tags in static HTML, or leave uncropped opening title credits visible.
