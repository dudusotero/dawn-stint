# Implementation Plan: Full screen on phones

**Branch**: `feat/040-full-screen` | **Date**: 2026-12-30 | **Spec**: [spec.md](./spec.md)

## Summary

Presentation, input, settings and static files only. The options screen (also from the pause) gains one full-screen button after the effects: a switch "Full screen: on / off" where the standard Fullscreen API is present and enabled, a "Full screen" button whose press shows the share icon and "Share, then Add to Home Screen" where it is not, and nothing when the game runs from the home screen. The settings keep the choice (`fullScreen`, off by default); a saved "on" asks for full screen again on the first press of a visit and the first press after the page is shown again. A web manifest, three PNG icons of the game's own dawn and Safari's tags let the game open from the home screen without the browser's bars; the menus, the scoreboard, the tips and the online panels then keep inside the device's safe area, as the race's notices and touch controls already do. Nothing in `src/core/`, `src/net/` or `worker/` changes.

## Technical Context

**Language/Version**: TypeScript (strict), as before.

**Primary Dependencies**: Three.js, Vite; Vitest, Playwright (dev). No new dependency. The icons are committed PNGs made once by `scripts/make-icons.mjs` with the Playwright Chromium the repo already has (dev only, never run by CI or the build).

**Storage**: one more boolean in `dawn-stint.settings` (constitution 1.3.1 already covers settings in local storage).

**Testing**: Vitest: `tests/ui/full-screen.test.ts` (the offer, the saved choice's rules, the restore's rules: SC-001), `tests/ui/settings.test.ts` additions (SC-001), `tests/ui/options-full-screen-layout.test.ts` (SC-002), `tests/assets/web-manifest.test.ts` (SC-003), `tests/ui/safe-area-layout.test.ts` (FR-006 for the pure layouts touched). SC-004 to SC-006 are Web QA (quickstart.md).

**Target Platform**: browsers on desktop and phones; the home screen of Android (Chrome) and iPhone (Safari).

**Project Type**: static web game.

**Performance Goals**: nothing per frame beyond one comparison of the full-screen state and the offer (read from `document.fullscreenElement` and two cached `matchMedia` lists), relabelling only when it changes.

**Constraints**: core untouched; full screen asked for only inside a gesture; the game still works from a link with nothing installed; no service worker.

**Scale/Scope**: about 700 to 900 changed lines outside tests, docs and the generated PNGs; one slice (D12), Risk: normal, label `ui`.

## Decisions

| Point | Decision | Why, and what was rejected |
|---|---|---|
| D1. The offer | `fullScreenOffer(features)` in the pure `src/ui/full-screen.ts`: `'none'` when the page runs from the home screen (`navigator.standalone === true`, or `(display-mode: standalone)` matches, or `(display-mode: fullscreen)` matches while `document.fullscreenElement` is null); else `'switch'` when `requestFullscreen` exists on elements and `document.fullscreenEnabled` is true; else `'addToHome'`. Read again every frame from `createFullScreen()` (`src/ui/full-screen-dom.ts`), so leaving a browser's own F11 full screen brings the button back | Spec FR-001 and the review's probe: `(display-mode: fullscreen)` also matches during API full screen in Chromium, so the element test keeps the switch there. A present but disabled API (an iframe without `allow="fullscreen"`) stays `'addToHome'` as SC-001 says; showing nothing there is listed under Later |
| D2. What goes full screen | `document.documentElement.requestFullscreen({ navigationUI: 'hide' })`, so every layer the game draws (canvas, menus, notices, touch controls) stays visible | Spec Assumption 2; the canvas alone would hide the DOM layers |
| D3. The press acts inside the gesture | The screen machine gives a button's action 100 ms after its press (`PRESS_ACTION_MS`, from the menu clock, outside the event). So `main.ts`'s `feed` calls `fullScreen.press()` synchronously when a step starts a press of `fullScreen` (`step.cue === 'press'` and `screen.pressed.button === 'fullScreen'`), inside the `keydown` or `pointerup` that fed it; the later `toggleFullScreen` action only saves the settings and relabels | A browser grants full screen only during a user activation; the menu's pointer press is the lift (`pointerup`), which Chromium and Safari count. Acting in the delayed action was rejected: Firefox's and Safari's activation windows are short |
| D4. `press()` | Switch, not in full screen: `requestFullscreen()`; refused → the saved choice turns off. Switch, in full screen: `exitFullscreen()`. `addToHome`: `lineShown = true`, which shows the line until the options screen closes (`main.ts` clears it when `screen.screen` leaves `options`) | FR-001(a)(b), FR-004 "a refused press leaves it off" |
| D5. The saved choice | On `fullscreenchange`: entering → `fullScreen: true`, saved; leaving → `fullScreen: false`, saved, unless the page was hidden at any moment since it entered full screen (`hiddenSinceEntry`, set by `visibilitychange` to hidden and cleared on every entry) | Review note 2: `fullscreenchange` runs in the rendering steps, which do not run while a page is hidden, so a browser may report the exit only after the page is visible again; "hidden at that moment" would turn the choice off on every app switch. The spec's Assumption is reworded to this rule |
| D6. The restore | `restorePending` is true at load and set again on `visibilitychange` to visible. `menu-input.ts`'s `onActivate` (every `keydown` but Esc and lone modifiers, `pointerup`, `touchend`: the gestures where a browser lets audio start) calls `fullScreen.restore()`: when pending, saved on, offer `switch` and not in full screen, it clears the flag and asks; a refusal sets the flag again, changing nothing else (label off, saved on). The press then does what it does today | FR-004. `onActivate` runs before the input is fed, so a first press on the switch itself finds the request under way and asks again: both requests resolve to full screen, harmless |
| D7. Held touches | On every `fullscreenchange` `main.ts` calls `touch.release()` (as on blur and a hidden page), re-measures `touchArea` and marks the touch controls, the scoreboard, the tips, the photo and the menu stale; the keyboard's held keys are left alone | Review note 1: a rotation keeps the brake (`relayoutTouch`) and an emulated viewport gives no `resize` on a full-screen change, so the release is tied to the change itself. The spec's edge case is reworded "as when the page loses focus" |
| D8. The options layout | `buttonsOf('options', touch, …, fullScreen)` puts `fullScreen` after `effects` when the offer is not `none` (`ScreenState.fullScreen`, fed by `{ kind: 'fullScreen'; shown }`, like `touch`). `menuLayout` gets `fullScreen` and lays out 5 to 7 rows. Split in landscape, the first column always holds language, volume, mute (3 rows) and the second the rest (effects, full screen, sides, Back: up to 4), replacing `ceil(rows / 2)`. `SECOND_COLUMN_EM` grows to 21 characters ("Tela cheia: desligada") and the second column may widen past the 360 px column cap to fit it (at 740 × 360: 306 px, room 409); in one column the options' font is also capped so that 21 characters fit (`floor(width / SECOND_COLUMN_EM)`) | Review notes 3 and 4: at 740 × 360 the second column was capped at 290 px against about 306 needed; 3 + 4 rows fit (107 to 335 of 360) |
| D9. The iPhone line | The button's content becomes a drawn share icon (inline SVG, a square with an arrow up, `currentColor`) and the line, at `linePx` from the layout: the largest of 14 to 12 px at which the longer half of the Portuguese line ("Adicionar à Tela de Início", 26 characters at 0.6 em) plus the icon (1.2 em) and the pads fits the button; two lines of `1.2 × linePx` fit the 48 px height. The button keeps its rect | Spec clarification 3; the review measured about 241 × 34 px at 12 px |
| D10. The manifest and icons | `public/manifest.webmanifest`: name and short name "Dawn Stint", `start_url` and `scope` `./`, `display` `fullscreen`, `background_color` and `theme_color` `#1d2550`, no `orientation`, icons `icons/icon-192.png` and `icons/icon-512.png` (purpose `any`, and again `maskable`). `public/icons/icon-180.png`, `-192`, `-512`: the game's own dawn (sky, sun, mountains, road and the car from behind) drawn to the edges of the square, the sun and the car inside the centre circle of 80 % of the side. `index.html`: `<link rel="manifest">`, `apple-touch-icon` (180), `apple-mobile-web-app-capable` and `mobile-web-app-capable` `yes`, `apple-mobile-web-app-status-bar-style` `black-translucent`, `apple-mobile-web-app-title` "Dawn Stint" | FR-005. Vite copies `public/` to `dist/`'s root, served as assets at production's and every preview's root, so `./` resolves to the game in both (review) |
| D11. The safe area (FR-006) | One source of the insets: `measureTouchArea()`'s `safe` box (the existing probe), measured at load, on resize and on `fullscreenchange`. `menuLayout` lays out every screen inside `area.safe` (a non-pause screen is laid out in the safe box's size and moved by its top left; the pause and the achievements already use it), and `main.ts` passes `touchArea` everywhere it calls it (also the result panel). `standingsLayout`, `scoreboardLayout`, `rowsLayout`, `noticeLayout`, `watchLayout` and `tipLayout` take the safe box and keep `EDGE` from its edges instead of the viewport's. Already inside it: the touch controls, the pause and its question, the achievements, the award, the fine notice, the photo, the radar warning, the arrest caption, the close word, the race menu, the quick messages and the online screen (CSS padding). Ghost labels and markers follow the cars in the picture and are left as they are | FR-006, the review's list of layouts that ignored it |
| D12. Slices | One slice. Measured plan: about 250 lines for the offer, the adapter and the wiring, 150 for the options layout and the line, 60 for the settings and texts, 150 to 250 for the safe area, 60 for the snapshot, the manifest and the tags; well under the owner's 1,500-line split rule | Review suggestion to split FR-006: not needed by the owner's rule |
| D13. Debug | `fullScreen` block in the snapshot ([contracts/debug-api.md](./contracts/debug-api.md)); `settings.fullScreen` comes with `settings` | FR-008 |
| D14. Docs | `docs/game-design.md` FR-034 (the full-screen preference among what is saved) and FR-054 (the game may also be put on the home screen, which installs nothing beyond the browser's shortcut); `README.md` (how to put the game on the home screen; on an iPhone it may keep its record and achievements apart); `CLAUDE.md` (architecture, debug); spec.md wording of the two review notes (D5, D7) | FR-008 |
| D15. Ride-along | `tests/core/out-of-race.test.ts`'s "leaves the traffic a function of the seed and the tick (seeds 1 to 20, days 1 to 5)" already has a `60_000` timeout on `main` (added with #178), as the owner asked; nothing to change. Issue #167's note (the achievement notice over the scoreboard at 390 × 664) is not touched: this feature moves the scoreboard only by the safe area's insets, which are zero there | Task brief |
| D16. No install bar | `blockInstallPrompt(window)` at load calls `preventDefault()` on every `beforeinstallprompt` and keeps nothing, so Chrome's automatic install bar never opens over the scoreboard and the brake in a race; the browser menu's install stays, and the game has no install invite of its own | Owner's request through the Coordinator during the build; FR-005 already excludes an install button of the game's own |

## Constitution Check

| Principle | Check | Status |
|---|---|---|
| I. Simplicity | One button on an existing screen; no new screen, dependency, service worker or service; static files only | Pass |
| II. Original content | The icons are the game's own art; the share icon is drawn by the game; the texts are the game's own | Pass |
| III. Deterministic core | No `src/core` change; full screen and the safe area are presentation, no rule reads them; the race goes on across a change (FR-003) | Pass |
| IV. Spec-driven | Issue #168 (`factory`), spec 040 reviewed PASS (PR #177); the `docs/game-design.md` changes are the owner's decision recorded in the issue and ship in this PR | Pass |
| V. Proof of done | CI, Code Reviewer, Web QA at desktop and phone sizes (label `ui`) | Pass |
| VI. Proportionate rigor | Unit tests for the pure offer, settings, layout and manifest; one Web QA run per scenario | Pass |
| VII. Desktop and touch | Works with keys and touch, upright and landscape; buttons ≥ 48 px, texts ≥ 12 px; held touches released on a change | Pass |
| VIII. Living horizon | Full screen gives the picture more room; the horizon stays on screen and only the interface keeps inside the safe area | Pass |

Re-checked after the design: unchanged.

## Project Structure

```text
specs/040-full-screen/          plan.md, research.md, data-model.md, quickstart.md, contracts/debug-api.md, tasks.md
index.html                      (manifest link, Safari tags)
public/manifest.webmanifest     (new)
public/icons/icon-{180,192,512}.png (new, generated)
scripts/make-icons.mjs          (new, dev only)
src/ui/full-screen.ts           (new, pure: offer, saved-choice and restore rules, line size)
src/ui/full-screen-dom.ts       (new: the adapter over document and window)
src/ui/settings.ts              (fullScreen)
src/ui/screens.ts               (ButtonId fullScreen, ScreenState.fullScreen, input, action)
src/ui/menu-layout.ts           (options rows, split, widths, safe area for every screen)
src/ui/menu-dom.ts              (fullScreen button content and labels)
src/ui/text.ts                  (five strings in both languages)
src/ui/online-layout.ts, src/ui/scoreboard-layout.ts, src/ui/scoreboard-dom.ts, src/ui/tips.ts (safe box)
src/main.ts                     (wiring: feed, act, onActivate, fullscreenchange, safe area)
src/debug/api.ts                (fullScreen block)
src/style.css                   (the line's look)
tests/…                         (see Testing)
docs/game-design.md, README.md, CLAUDE.md
```

## Complexity Tracking

None.

## Analyze (2026-12-30)

Run over spec, plan, tasks and data-model; no CRITICAL finding. HIGH, fixed in tasks.md: T001, T003, T004 and T005 named the constrained fields of data-model.md (`Settings.fullScreen`, the offer's features, `ScreenState.fullScreen`, the adapter's state) without citing them; they now cite them. MEDIUM, fixed in spec.md: the edge case "released as on a rotation" and the Assumption "visibility at that moment" contradicted plan D7 and D5 (review notes 1 and 2); reworded. LOW, kept: FR-003's "Esc keeps its race meaning" needs no task (nothing changes); the API-present-but-disabled case goes to the spec's Later list. Re-run after the fixes: no CRITICAL or HIGH. Coverage: every FR and SC maps to a task or to Web QA (tasks.md, Coverage).
