---
version: 1
slug: "public-index-html"
primary_target: "public/index.html"
related_targets: ["public/styles.css","public/app.js"]
---

# Surface Brief — AnimeQuiz (`public/index.html`)

- **Scope:** Full replacement redesign of all 4 interactive views (`Home`, `Lobby`, `Game`, `Finished`) plus companion `public/styles.css`, `public/app.js`, and supporting server state in `src/game.js`.
- **Mode:** `operate`
- **Audience & Job:** 2–4 friends (up to 16) on late-night Discord PC calls and mobile WhatsApp invitees joining without accounts to compete across Frames, Characters, and 30s Openings.
- **Constraints:** Dark late-night ground; snappy zero-sluggishness feedback; `pt-BR`; all core rules preserved plus discreet host-only skip on 15s podium; WCAG AA ≥4.5:1 contrast; ≥44px mobile touch targets; strict anti-cheat media protection.

## Direction contract

- **THESIS:** AnimeQuiz owns the crisp tension of a late-night Japanese anime TV broadcast eyecatch and quiz show, refusing the generic dark purple-cyan frosted-glass SaaS dashboard look.
- **OWN-WORLD:** Matte carbon-ink charcoal ground (`#101115`) and elevated slate panels (`#16181f`), warm off-white ink (`#f4f1ea`), vermilion broadcast red (`#e11d48`) for primary actions and active broadcast framing, signal gold (`#eab308` with `#101115` dark ink) for highlights and 1st-place hits, `Barlow Condensed` display type paired with `Manrope` UI sans and `JetBrains Mono` tabular data, crisp SVG iconography, and hairline 16:9 corner-ticks framing the media stage.
- **STORY:** Players immediately grasp all three modes (or jump straight into an invited room via `?room=XXXX`), configure or review match rules without clutter, race to submit one clean guess without accidental misclicks or mid-round score spoilers, and enjoy dramatic eyecatch reveals before auto-returning to the lobby in 15s.
- **FIRST VIEWPORT:** Slim topbar (`NO AR` mark + `AnimeQuiz`, room code & `? Como jogar` / `Sair` controls), two-column desktop workspace (`1fr` 16:9 corner-ticked stage capped at `~46vh` so autocomplete opens cleanly below without covering the frame + `340px` live scoreboard), and focused single-column entry/lobby where `Iniciar Partida` sits above the 800px fold.
- **FORM:** Broadcast Eyecatch (candidate 1 of 7 grounded directions, chosen via IMPECCABLE'S PICK over assigned candidate 5; sketch `.impeccable/mocks/decision/model-pick.html`), `seed:95a79685fdcc35b9`.
- **FINISH:** "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
