---
name: AnimeQuiz
description: Late-night Japanese anime broadcast eyecatch design system for real-time multiplayer anime quizzes
colors:
  carbon-ink: "#101115"
  studio-slate: "#16181f"
  panel-raised: "#1c1f29"
  input-well: "#0c0d11"
  hairline-border: "#2b2f3c"
  strong-border: "#3d4356"
  paper-ink: "#f4f1ea"
  muted-ink: "#a8aeb9"
  placeholder-ink: "#8b92a1"
  broadcast-vermilion: "#d41640"
  broadcast-vermilion-deep: "#b81136"
  signal-gold: "#eab308"
  signal-gold-deep: "#d4a007"
  hit-emerald: "#10b981"
  hit-mint: "#6ee7b7"
typography:
  display:
    fontFamily: "Barlow Condensed, system-ui, sans-serif"
    fontSize: "3.2rem"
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

# Design System: AnimeQuiz

## Overview
**Creative North Star: "Late-Night Broadcast Eyecatch"**

AnimeQuiz borrows its visual discipline from late-night Japanese anime television broadcasts and mid-episode eyecatch title cards: matte carbon-ink surfaces keep the screening room quiet so the 16:9 anime frame or character artwork commands every ounce of color and attention. Controls snap with zero decorative blur, zero sluggish transitions, and unmistakable contrast built for 2–4 friends racing on desktop Discord calls and mobile phones in dim rooms.

The system explicitly rejects generic dark-glass purple/cyan SaaS aesthetics, gradient headline text, ambient glowing background orbs, eyebrow kickers stacked over headings, and raw emojis used as UI icons.

**Key Characteristics:**
- Matte carbon-ink dark ground (`#101115`) that protects night-time eyes and lets full-color anime stills lead
- High-contrast Broadcast Vermilion (`#d41640`) and Signal Gold (`#eab308` with `#101115` dark ink) reserved for primary triggers, active state, and first-place hits
- Condensed broadcast display headings (`Barlow Condensed`) paired with crisp UI sans (`Manrope`) and tabular data numerals (`JetBrains Mono`)
- Square-cornered 16:9 viewfinder frame with hairline vermilion corner ticks as the signature motif
- Flat border-defined elevation with snappy state changes and full WCAG AA legibility

## Colors
A restrained late-night broadcast palette built on matte carbon neutrals, punctuated by vermilion for primary live actions and signal gold for highlights and active controls.

### Primary
- **Broadcast Vermilion** (`#d41640`, hover `#b81136`): Primary CTAs (`Criar Sala`, `Chutar`, `Iniciar Partida`, `Próxima rodada`), the `NO AR` broadcast mark, topbar divider rule, and 16:9 viewfinder corner ticks. Always paired with pure white (`#ffffff`, ≥5.2:1 WCAG AA).

### Secondary
- **Signal Gold** (`#eab308`, hover `#d4a007`): Secondary high-visibility actions (`Entrar`, `Copiar link`, `Pular`, `Tocar`), active filter/preset chips, room codes, round numbers, autocomplete match highlights, and keyboard `:focus-visible` rings. Always paired with Carbon Ink (`#101115`, ≥10:1 contrast) when used as a fill.

### Tertiary
- **Hit Emerald** (`#10b981`) & **Hit Mint** (`#6ee7b7`): First-place round winners, available draw-pool confirmation, and successful first-correct feedback banners on dark emerald tint.

### Neutral
- **Carbon Ink** (`#101115`): Application canvas ground and dark text ink on gold fills.
- **Studio Slate** (`#16181f`): Primary panel and card container surface.
- **Panel Raised** (`#1c1f29`): Interactive cards, mode tiles, ghost buttons, and player leaderboard rows.
- **Input Well** (`#0c0d11`): Recessed text inputs, selects, and filter drawer interior.
- **Hairline Border** (`#2b2f3c`) & **Strong Border** (`#3d4356`): Structural separation without drop shadows.
- **Paper Ink** (`#f4f1ea`), **Muted Ink** (`#a8aeb9`), **Placeholder Ink** (`#8b92a1`): High-contrast warm off-white text hierarchy passing WCAG AA (≥4.5:1) against dark grounds.

### Named Rules
**The Dark Ink on Gold Rule.** Whenever Signal Gold (`#eab308`) fills a button, active chip, or badge, foreground text must be Carbon Ink (`#101115`) across default, hover, and active states — never white or off-white.

**The Quiet Frame Rule.** All ambient surfaces stay neutral matte charcoal (`#101115`–`#1c1f29`) with zero colored blurs or gradients behind cards so the anime still or character portrait remains the sole chromatic hero.

## Typography
**Display / Body / Mono Fonts:** `Barlow Condensed` (700/800) for broadcast display titles, brand lockup, round counters, and reveal headings; `Manrope` (500–800) for scannable UI controls, hints, and autocomplete rows; `JetBrains Mono` (500/700) strictly for room codes, tabular scores, round progress, keyboard caps, and 30-second opening timecodes.

### Hierarchy
- **Display** (`Barlow Condensed`, 800, `clamp(2.2rem, 4.4vw, 3.2rem)`, line-height `1.06`, uppercase, `text-wrap: balance`): Home hero headline.
- **Headline** (`Barlow Condensed`, 800, `1.8rem`–`2.3rem`, line-height `1.08`, uppercase): Brand title, reveal anime/character title, and final podium heading.
- **Title** (`Barlow Condensed`, 800, `1.35rem`–`1.65rem`, line-height `1.15`, uppercase): Section headers (`Criar Nova Sala`, `Placar ao Vivo`, `Rodada 01 / 10`).
- **Body** (`Manrope`, 600/700, `0.94rem`–`1.02rem`, line-height `1.48`, `text-wrap: pretty`): Descriptions, autocomplete suggestions, player names, and modal instructions.
- **Label** (`Manrope`, 700, `0.78rem`, uppercase, tracking `0.05em`): Form field labels and metadata keys.
- **Mono Data** (`JetBrains Mono`, 700, `0.82rem`–`2.15rem`, `tabular-nums`): Room codes (`K7M2`), scores (`2 pts`), response counts (`2 / 4`), and opening scrub timer (`00:12 / 00:30`).

## Layout
- **Container:** Centered `.app-shell` capped at `1240px` (`padding: 16px 24px 48px` globally plus `132px` bottom clearance on desktop `#view-game` so downward autocomplete clears the fold without adding scrollbars to Home/Lobby/Finished; `12px 12px 56px` on `≤600px`).
- **Desktop Grids:** Lobby splits `1.65fr 1fr` (tightening to `1.45fr 1fr` at `≤1060px`); Game splits `1fr 330px` (`1fr 290px` at `≤1060px`), keeping `Placar ao vivo` readable without name clipping even on 1280px Windows laptops at 150% scaling.
- **Stage Geometry:** `.frame-card` maintains `16:9` capped at `clamp(240px, 46vh, 450px)` on desktop so `#input-guess` and its downward autocomplete sit comfortably below without obscuring the anime still.
- **Breakpoints:** `1060px` (compact two-column laptop), `760px` (single-column collapse + mobile upward autocomplete + hide desktop `<kbd>` hints), `600px` (mobile 44px touch ergonomics + top-anchored toast above virtual keyboard).

## Elevation & Depth
Flat tonal layering with explicit single-declaration hairline borders — zero drop shadows, zero `backdrop-filter` blur, and zero colored glow halos. Depth is communicated purely by stepping between Input Well (`#0c0d11`), Carbon Ink (`#101115`), Studio Slate (`#16181f`), and Panel Raised (`#1c1f29`) separated by `1px` borders (`#2b2f3c` / `#3d4356`).

### Named Rules
**The Single-Elevation Rule.** Every container declares its boundary once with a crisp `1px` border (never stacking a border with a soft box-shadow or backdrop blur).

## Shapes
- **Viewfinder Frame (`.frame-card`):** Sharp square corners (`0px` radius) framed by four `14px` vermilion `2px` corner ticks — never rounded, preserving authentic broadcast crop geometry.
- **Panels & Modals (`.surface`):** Subtle crisp radius (`10px`).
- **Controls, Inputs, Chips, Player Rows:** Tight utilitarian radius (`6px`), with `4px` on small tags (`NO AR`, `HOST`, `Enter` keycaps).
- **Progress Bars:** Full pill (`999px`) at `6px` height.

## Components
- **Primary & Gold Buttons (`.btn-primary`, `.btn-gold`, `.btn-ghost`):** Crisp utilitarian triggers (`6px` radius, `min-height: 44px`, `10px 18px` padding). Vermilion carries primary commit actions; Signal Gold with `#101115` ink carries high-priority secondary triggers (`Entrar`, `Pular`, `Copiar link`, `Tocar`); Ghost handles utility controls. Focus draws a `2px solid #eab308` ring with `2px` offset; disabled drops to `0.48` opacity.
- **Broadcast Viewfinder Stage (`.frame-card`):** Signature 16:9 anti-cheat stage with square corners, vermilion corner ticks, protected `<canvas>` / `<video>` positioned flush inside `8px` padding, interactive shield overlay (toggles play/pause in Opening mode while blocking right-click/drag), and centered Play/Unmute overlay when autoplay is blocked.
- **WAI-ARIA Autocomplete Combobox (`#input-guess` + `#autocomplete-list`):** Input well (`#0c0d11`, `44px` height, `#3d4356` border turning `#eab308` on focus) paired with a full-catalog suggestion list opening downward on desktop (`>760px`) and upward on mobile (`≤760px`), with `44px` rows, gold match spans, `Enter` active cue, and touch-scroll delta protection.
- **Mode & Format Selectors (`.mode-card`, `.format-pill`):** Crisp SVG-led buttons (`6px` radius) switching between `Frames`, `Personagens`, and `Openings` (revealing `Apenas Áudio` vs `Vídeo + Áudio` progressively).
- **Eyecatch Reveal Band (`.reveal-box`):** Gold-bordered reveal card displaying anime/character poster, `Barlow Condensed` title, episode or opening song details, color-coded per-player result chips (`first`, `correct-late`, `wrong`, `skipped`), and host `Próxima rodada` CTA with `Enter` shortcut.
- **Live Scoreboard Rows (`.player-item`):** Compact `6px` bordered rows with high-contrast deep-hue avatars (`Array.from(name)[0]`), truncated `.player-name-text` + `HOST` badge, anti-spoiler status lines during play, and tabular `JetBrains Mono` scores.

## Do's and Don'ts

### Do:
- **Do** use Carbon Ink (`#101115`) text on every Signal Gold (`#eab308`) button, active chip, or badge across default and hover states.
- **Do** keep all mobile interactive controls (`≤600px`) at `min-height: 44px` (including `.btn-icon`, `.preset-chip`, `.btn-link`, and `.rename-row input`).
- **Do** author UI icons as crisp inline SVGs (`stroke-width="2"`) matching the active foreground ink.
- **Do** withhold current-round score and tiebreaker speed from `room:state` until every player responds or skips.
- **Do** keep motion GPU-composited (`transform`, `opacity`, `clip-path`) with Broadcast Eyecatch timing (`100–380ms`, `cubic-bezier(0.16, 1, 0.3, 1)`): 15-bar `scaleY` audio spectrum + concentric radar rings during Opening Audio playback, horizontal eyecatch wipe + gold corner-tick snap + aperture poster reveal on `round:reveal`, and staggered podium rise (`#3 -> #2 -> #1`).
- **Do** honor `@media (prefers-reduced-motion: reduce)` by removing spatial animations while keeping a gentle non-spatial opacity fade (`120ms`) on modals and subtle opacity VU pulse on playing audio bars.

### Don't:
- **Don't** introduce purple/cyan gradients, `.gradient-text`, `backdrop-filter` glassmorphism, or blurred ambient background orbs.
- **Don't** place tracked uppercase eyebrow/kicker labels directly above headings.
- **Don't** combine one-sided colored accent bars (`border-left: 3px solid ...`) with rounded card corners; use full borders and subtle background tints instead.
- **Don't** use raw Unicode emojis as UI icons or bright light-mode grounds that disrupt late-night calls.
- **Don't** expose external media URLs, empty `<img src>` tags in static HTML, or block right-click on revealed text titles.
