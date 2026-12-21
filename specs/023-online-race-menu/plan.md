# Implementation Plan: A menu during an online race, while the race goes on

**Branch**: `feat/023-online-race-menu` | **Date**: 2026-12-21 | **Spec**: [spec.md](./spec.md)

## Summary

The menu is a view of the page beside the online race: a pure reducer (`src/ui/race-menu.ts`) says whether it is closed, on the menu or on the question, which button is highlighted and what each key or press does; a pure layout places the panel and the touch Menu button (`src/ui/online-layout.ts`); one DOM adapter draws it (`src/ui/race-menu-dom.ts`). Nothing waits while it is open: the loop is never held, the keyboard and the fingers keep driving, and the session keeps sending statuses. Leave race uses the leave the relay already understands (`session.leave()`), after saving the race as spec 017's give up does. The rules, the relay and the protocol are untouched.

## Technical Context

TypeScript, Three.js, Vitest and Playwright as in the features before; no new dependency, saved value, asset or relay change. `src/core/` is not touched (`resultNow` from spec 017 is reused). One slice, about 650 changed lines outside tests, docs and generated files. Risk high: it touches the online race's input and the way out of a room.

## Decisions

| Point | Decision | Why, and what was rejected |
|---|---|---|
| D1. Where the menu lives | Outside the screen machine: `RaceMenuState` (`view`: `null`, `menu` or `question`; `highlighted`) in `src/ui/race-menu.ts`, reduced from plain inputs (`key`, `toggle`, `press`, `close`). `main.ts` keeps one value and feeds it from the window's `keydown`, the touch Menu button, the watching view's Menu button and the panel's buttons | The screen machine's `race` screen must stay the race screen: `scene` stays `race`, the scoreboard, the rows and the touch controls keep their rules, and nothing of the single-player pause changes (SC-006). A new `ScreenId` would have to be taught to every check of `screen.screen === 'race'` |
| D2. Keys | A key the menu uses is also stopped (`stopImmediatePropagation`), so the menus' input never sees it: an Enter that confirms Leave race would otherwise press Play on the title screen it opens. With an online race on top (`onlineRaceOnTop()`), a fresh `keydown` (not a repeat) of Esc, or of P with no Ctrl, Alt or Cmd, toggles the menu; on the question it closes the whole panel. With the menu open, Tab and Shift+Tab go round the view's buttons (from no highlight, Tab takes the first and Shift+Tab the last) and Enter, NumpadEnter and Space press the highlighted one; these are `preventDefault`ed so the browser's focus never moves. Every other key is left alone, so the arrows, A, D, S and the keys 1 to 8 work as before. The same holds while watching: Esc and P open the menu there instead of leaving (the reviewer's note on P is taken), and the watch keys keep following | Keys are read on `window` as `keyboard.ts` and the quick keys are, so the driving keys reach the race untouched |
| D3. Highlight | Opening by key highlights Continue; by the Menu button or a pointer, nothing. Leave race by key highlights Back on the question; Back by key highlights Leave race on the menu; by pointer nothing. Closing drops it | FR-002; with nothing highlighted Enter and Space press nothing hidden |
| D4. The touch Menu button | Spec 017's pause button in its online use: `TouchArea.pause` holds its place during an online race too, the touch reducer's pause finger hits it (tap acts on the lift on it, a slide does nothing), and `onPause` toggles the menu when the race is a room's. `touch-dom.ts` draws it with the three bars of a menu (`is-menu`) and the label "Menu". Its place is 12 px above the quick message button when that is clear of the sweep, the scoreboard, the rows, the brake and the panel's first place by 8 px, else the quick button's rule with the quick button avoided (with the brake on the right of a landscape phone it goes beside the brake, since the panel would cover the place above the quick button). The touch layer is hidden while watching, so the button is too | One finger per control is already the reducer's; a second adapter would race it for the same finger |
| D5. The panel | 300 × 136 CSS px: a 28 px line with the heading and "The race goes on", then two rows of 48 px buttons 8 px apart. Menu: Continue, −, "Volume n%", + on the first row; the mute, the language and Leave race on the second. Question: its Leave race on the first row's left, Back on the second row's right, where the menu's Leave race was, so a double tap lands on Back. Landscape: under the horizon at the right edge (x = right − 12 − 300), else at the left edge if that overlaps the sweep, the scoreboard, the rows, the brake, the quick or the Menu button. Portrait: centred under the horizon, over the rows, which are hidden while the panel is open | The prototype's places (spec Assumptions): 968,134; 532,76; 45,156 |
| D6. Presses on the panel | `onPress` of `quick-dom.ts` (pointer up on the node it went down on; a `click` with `detail` 0 from a screen reader), and the panel's `pointerdown` stops propagation, so `createTouch` never takes a finger that starts there | The same reason as the quick messages' buttons (spec 015 research R11) |
| D7. The settings | The menu's actions call `act('volumeDown' / 'volumeUp' / 'toggleMute' / 'toggleLanguage')` of `main.ts`, the very code of Options: saved at once, the sound at once, the texts on the next frame | One place for the settings |
| D8. Leaving | Confirm: if the page's own car still races, `saveIfBest` of `resultNow(state)` (spec 017); then the watching Menu's path: `feed(leaveOnline)`, `leaveOnline()` (`session.leave()` sends `leave`, closes with 4001-free `CLOSE_LEFT`, forgets the seat in the history and the address), `openTitle()`. A watching page has saved its end already and saves nothing more. No online achievement: `earnOnline` needs the room, which is gone | The relay already releases a leaving seat at the last distance received and passes the host |
| D9. What closes the menu | `onOwnEnd` (the elimination, also a win), `openStandings`, `setUpOnlineRace` and `endOnlineRace` feed `close`; a hidden page, a drop and a reconnection, and a resize do not. Opening the menu closes the quick choice (`raceQuick.close()`) | FR-005 |
| D10. Work per frame | The panel's nodes are created once at load; each frame writes only changed text and classes, and the layout runs on resize, open, a change of view or language | Constitution VII |
| D11. Debug | `raceMenu` in the snapshot and `touch.menu`, per [contracts/debug-api.md](./contracts/debug-api.md) | FR-008 |

## Constitution Check

| Principle | Check | Status |
|---|---|---|
| I | The menu serves the sound, the language and leaving a race (issue #104); no new setting, dependency or relay work | PASS |
| II | The bars are drawn in CSS from the palette; texts are the game's own | PASS |
| III | `src/core/` untouched; the menu is never in `RaceState`, the status or the room; the debug view reports it | PASS |
| IV, V | Issue #104, spec merged in #106; `docs/game-design.md` updated in this PR (FR-007); unit tests, CI, Web QA and the Code Reviewer before merge | PASS |
| VI | SC-001's unit tests, one test per acceptance scenario a unit test can reach; nothing from Later | PASS |
| VII | Keyboard and touch, portrait and landscape; 48 px buttons; the Menu button only with touch on; nothing grows per frame | PASS |
| VIII | Everything new lies below the horizon line; the race and its day never stop | PASS |

## Files

New: `src/ui/race-menu.ts`, `src/ui/race-menu-dom.ts`, `tests/ui/race-menu.test.ts`. Changed: `src/ui/online-layout.ts`, `src/ui/text.ts`, `src/ui/touch-dom.ts`, `src/net/watch.ts` (Esc and P no longer leave), `src/debug/api.ts`, `src/main.ts`, `src/style.css`, their tests, `docs/game-design.md`, `README.md`, `CLAUDE.md`, and the wording of FR-005 in `spec.md` (P too, the reviewer's note). The debug fields are in [contracts/debug-api.md](./contracts/debug-api.md). Research, data model and quickstart are left out: the decisions and the state are above, and SC-002 to SC-006 are the validation guide.
