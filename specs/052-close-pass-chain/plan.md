# Implementation Plan: Close passes in a row, with a sound that rises

**Branch**: `052-close-pass-chain-s1` | **Date**: 2026-12-31 | **Spec**: [spec.md](./spec.md)

## Summary

A small rule in the deterministic core plus its sound and its look. `src/core/close-chain.ts` (new) holds the chain: `CHAIN_TICKS` (240), `CHAIN_STEPS` (0, 2, 4, 7, 9), `NEEDLE_NEEDED` (6) and the pure step `chainStep(chain, ended, links, tick, crashed)`. The chain lives inside `RaceState.close` beside the marks (`chain` and `ended`), so the away state, `awayRace` and the debug `?close` start keep working as they are; `stepRace` steps it once per tick right after `chargeClose`, in this order: the end by time, the tick's links in vehicle-id order, then the crash. `chargeClose` is untouched, so the marks and nitros are spec 039's, in a chain or not. The close pass gets its own code-made sound, `src/audio/close-sound.ts` (new, pure: sample C's air and crystal rendered at 44.1 kHz, one buffer per step, each step's noise from its own seed), played as a cue of `race-audio.ts` under the manifest key `sound.closePass` at the step of the tick's highest link; the wind's swell (`SWELL_LEVEL`, `SWELL_TICKS`, `swellOf`) goes. The fifth mark's collect cue always starts `COLLECT_DELAY_TICKS` (9, 0.15 s) race ticks after the link's sound, held by a pause and cancelled by the end of the race. On screen the word reads "Close! ×{n}" and grows 2 px a link up to 28 px (20 px with Reduce effects), stepping down toward 20 px where its size has no clear place, and a chain of 3 or more ended by time shows "{n} in a row" at 16 px for 60 race ticks in the word's place. One achievement, `threadTheNeedle`, is added at the end of the list (31), and the list takes a third column where the room inside the margins is 1070 px or wider (`THREE_COLUMNS_PX`; the list may grow to 1180 px wide), so at 1280 × 720 its 31 entries stand in 11 rows of 48 px with the text sizes unchanged. `PROTOCOL_VERSION` goes from 51 to 52 because `isCloseState` checks the two new keys exactly.

## Technical Context

**Language/Version**: TypeScript (strict), as before.

**Primary Dependencies**: Three.js, Vite; Vitest, Playwright (dev). No new dependency, no asset file, no sound file.

**Storage**: none changed. Achievements are an array of ids, so the new id needs no migration; nothing of the chain is saved (a best chain is the spec's Later).

**Testing**: Vitest. New `tests/core/close-chain.test.ts` (SC-001: the 240/241 limit, two links on one tick, a crash in a chain of 4, 5, 6 and 12, a sunrise, the same marks and nitros in a chain and spread out, determinism and a JSON round trip mid-chain, a chain through `awayRace`), `tests/core/achievements-needle.test.ts` (SC-003's rule half), `tests/audio/close-sound.test.ts` (SC-002 with `tests/audio/recording.ts`, which gains an IEC 61672 A-weighting filter), `tests/ui/close-total.test.ts` (the word's text and size per link, the total's timeline, Reduce effects, the ended race); updated `tests/ui/close-word-layout.test.ts` (SC-004 at the nine sizes, the two new ones added to `tests/ui/fixtures/close-word-screens.json`), `tests/ui/menu-layout.test.ts` (SC-003's layout half, where `achievementsLayout` is tested today), `tests/net/protocol.test.ts` and `tests/net/ghost.test.ts` (FR-008), `tests/ui/text.test.ts`, every test that pins the number of achievements or `PROTOCOL_VERSION`, and `tests/audio/close-swell.test.ts` (removed; its no-clipping check moves into `close-sound.test.ts`). `tests/balance/close-balance.test.ts` (`CLOSE_BALANCE=1`, by hand) gains the chain columns for SC-006.

**Target Platform**: browsers on desktop and phones; the relay runs the same `isAwayState`.

**Project Type**: static web game with the online relay.

**Performance Goals**: the core adds a few comparisons per tick; the five sound buffers are rendered once per page (about 0.7 s × 44 100 samples each, about 30 ms in all on a desktop), ahead of the first race with the race's other synthesised sounds (`src/audio/race-samples.ts`: one per task from the first screen's picture on, the longest first), since all of them together at the first Play stood still for 1.2 s on a processor six times slower, a quarter of a second of it these five; the word and the total share one element made at load, its text set only when the chain number changes; the layout keeps its fixed handful of candidate boxes, now per size (at most 5 sizes), with no allocation per frame.

**Constraints**: `src/core/` deterministic (integer comparisons only); spec 005's count and spec 039's close-pass detection and charging untouched; the status message and ghosts unchanged; day 1's fingerprints untouched; the horizon unchanged; the relay changes only by its shared check and the version number.

**Scale/Scope**: about 650 changed lines outside tests, docs and generated files (core chain and race ~110, achievements ~25, protocol ~35, close sound ~130, race mix and race audio ~70, manifest and synth export ~10, word and total look ~60, word layout sizes ~40, word DOM ~25, text ~15, achievements layout and CSS ~20, `main.ts` ~50, debug ~60). One slice, **Risk: high** (src/core determinism, close-pass count, online state), labels `ui` and `core`.

## Decisions

| Point | Decision | Why, and what was rejected |
|---|---|---|
| D1. State | `CloseState` gains `chain: ChainNow` (`{ length, last }`, `length` 0 and `last` null when no chain runs) and `ended: EndedChain \| null` (`{ length, tick, by: 'time' \| 'crash' }`, the last chain that ended). `createClose(marks)` gives `{ length: 0, last: null }` and `null`. A race with no target has `close` null, so no chain (FR-001) | FR-001 asks for the chain beside the marks as plain data. Inside `CloseState` rather than a new `RaceState` field: `isAwayState`, `awayRace` and `createRace` already carry `close` whole, so only `isCloseState` changes. A separate `RaceState.chain` was rejected (one more field for every exact-key check and every race built in tests) |
| D2. Stepping | `chainStep(close, found, tick, crashed)` in `src/core/close-chain.ts`, called by `stepRace` right after the tick's `chargeClose` (inside the same `day !== null` block; it also runs on ticks with no close pass, for the end by time). Order: (1) if a chain runs and `tick − last > CHAIN_TICKS`, it ends by time on this tick (`ended` = `{ length, tick, by: 'time' }`, `length` 0); (2) each found pass, in the id order `closeStep` gives, adds 1 (`last` = tick); (3) if `crashed` (this tick's `contact.touched` outside protection, the same test that calls `applyCrash`) and a chain runs, it ends by the crash (`by: 'crash'`). With nothing to change it returns the same object, so states stay equal by reference as `chargeClose`'s callers expect | Clarifications 1 to 3 word for word: a link at 241 ticks first ends the old chain by time on that tick, then starts a new one at 1; the crash's tick's close passes count before the crash ends the chain. A bust returns from `stepRace` before this point, which is fine: the race has ended and nothing of the chain shows or sounds on an ended race (FR-006) |
| D3. Steps | `chainStepOf(link)` = `CHAIN_STEPS[min(link, 5) − 1]` in `close-chain.ts` (semitones; 0 for links ≤ 0). The sound's step for a tick is `chainStepOf(after.close.chain.length)`, the tick's highest link | FR-003. The core holds the numbers (FR-001: one constant each); nothing in the core reads the sound |
| D4. Achievement | `threadTheNeedle` appended to `ACHIEVEMENTS` after `bestOfThree` (31); `trackTick` earns it when `before.close.chain.length < NEEDLE_NEEDED ≤ after.close.chain.length` (so 5 → 7 on one tick earns it), only for a race the player drives, as spec 039's three; no new `Tracking` field (the states carry the chain). `achievements.progress.close.chain` reports the chain now | FR-007, SC-003. A chain carried by the away state onto a page whose tracking starts mid-race still earns it at 6, since only the two states are read |
| D5. The sound (recipe) | Pure `src/audio/close-sound.ts`: `renderCloseStep(step, seed, rate = 44100)` returns one `Float32Array` with both parts summed, `r = 2^(step/12)` computed in the adapter (Math.pow is allowed outside `src/core/`). **Air** (0.42 s curve, the buffer starting at its 0.14 s point, `AIR_START_S`): white noise from synth.ts's `noise(seed)` (exported, unchanged) through a Chamberlin state-variable band-pass, damping 0.55, centre `380r → 1630r → 380r` Hz along a raised-cosine sweep peaking at 0.21 s (the curve's middle, matched to sample C by ear in the build and recorded in research R3), then two one-pole low-passes at `3200r` Hz; envelope `sin(π u)^1.4` with `u` = t/0.42 for the first half and a 15 % faster fall in the second (`u` stretched by 1.15 after the peak, clipped at 1); plus 0.15 × `tanh(1.8 sin(φ))` with the frequency falling from `260r` by 32 % over the curve; air level 0.46. **Crystal** (0.7 s): `1046.5r × {1, 2.76, 5.4}` at `{1, 0.42, 0.18}` fading `e^(−7t)`, `e^(−13t)`, `e^(−26t)`, 2 ms linear attack; level 0.24. Raw, never normalised. `CLOSE_SEEDS` = the five seeds, one per step, starting from the spec's reference seeds (67, 208, 203, 380, 294) and searched again in the build if needed for low peaks; `CLOSE_GAIN` = 1, lowered toward 0.9 only if no seed passes the guard (FR-003) | FR-002 and the spec's Assumptions (the reference seeds and the 0.9 floor were measured with this generator at 44.1 kHz). One buffer per step, rendered at most once per page, never one buffer pitched by `playbackRate` (FR-002). 44.1 kHz like `siren.ts` and `camera.ts`, not synth.ts's 24 kHz, since the bell's fifth partial at step 9 reaches 9.5 kHz |
| D6. Playing it | `raceEvents(before, after)` keeps `closePass` (now a cue, `CueKind` `closePass`, key `sound.closePass`, level `CLOSE_GAIN`) and reports its `step` (D3). `race-audio.ts` plays the buffer of that step through the cue's gain node; a new close-pass sound stops the one still playing (`stop()` on the old node; at most one close-pass voice), so two sounds a few ticks apart never stack. The manifest gets `sound.closePass` (code-made, `url: null`), and `race-audio.ts` builds its five buffers with the other synthesised sounds (a file on the key later would be one buffer for every step, as the other keys' files are). Volume, mute, watching, ended race and hold follow the existing cue path (`audible()`, `watch`, `hold`). The siren gets no rule (FR-003: it is about 2 dB louder than the sound at every step) | FR-003. The spec's note on overlapping sounds (Assumptions) is settled by replacing, the simplest of its two options; the canister cue is not delayed (the issue says its cue does not change) |
| D7. The delayed collect cue | `closeNitro` is no longer queued on its tick: `race-audio.ts` keeps `collectDue` (a race tick or null); `tick(before, after)` sets it to `after.tick + COLLECT_DELAY_TICKS` (9, in `race-mix.ts`) when `raceEvents` reports `closeNitro`, and queues the cue on the first tick whose `after.tick ≥ collectDue` while `after.result === null`; an ended race, `watch` and a fresh `begin` clear it; `hold` and the `begin` that resumes a paused race keep it (race ticks stop, so it waits). Level 0.45 as today. The canister's and the radar's cues are unchanged. The spec's condition "where it would start on the same tick as the close-pass sound" is dropped as redundant (PR #229 review note: a fifth mark is always lit by a close pass on that tick) | FR-003 and issue #213's "Details to keep": 0.15 s after, on race ticks, held by a pause, cancelled by the end. The count `played.closeNitro` rises when it plays; `events.closeNitro` on its tick as today |
| D8. The swell goes | `SWELL_LEVEL`, `SWELL_TICKS`, `swellOf`, `RaceMix.swell` and the snapshot's `audio.race.wind.swell` are removed; the wind is `WIND_FULL × share²` again | FR-003 replaces spec 039 FR-005 |
| D9. The word with the chain | `closeWordLook` gains `chain` (the chain's length at `last.tick`, read from `close.chain.length` while the chain's `last` is `close.last.tick`, else from `ended.length` when the chain ended on a later tick, so a crash right after a link keeps the word's ×n) and `px` (`wordPx(chain, reduced)` = 20 + 2 × (min(chain, 5) − 1), 20 with Reduce effects). Text: `text.closeWord` for 1, `text.closeChain(n)` ("Close! ×{n}" / "Fino! ×{n}") from 2. Timing and fade are spec 039's (42 and 18 ticks); a new link restarts the one element in place with its new text and size | FR-004. One element: never a second word over the first |
| D10. Size steps in the layout | `closeWordLayout` takes `sizes` (px, largest first, from the word's own down to 20 in 2 px steps; one entry with Reduce effects or for the total) and the word's measured size at 20 px; for each size it scales the box by px/20 (Barlow Condensed scales linearly) and runs today's candidates, passed side first, then the other side, before trying the next smaller size; the first clear box wins. The view reports the px it used. The same word (or total) then keeps the place it appeared at, side, steps and size, on every frame while that place stays clear, and chooses again only when it is not or when a new word comes. `close-word-dom.ts` measures each new text once at 20 px and sets the font size per placement | FR-004: "takes the largest size from its own down to 20 px that has one, passed side first". No allocation per frame: the sizes array is one of five made at load |
| D11. The total | Pure `closeTotalLook(out, close, tick, reduced, ended)` in `src/render/close-look.ts`: shown while `ended.by === 'time'`, `ended.length ≥ 3`, `0 ≤ tick − ended.tick < TOTAL_TICKS` (60), no word shows (a link after `ended.tick` hides it for good), and the race has not ended; opacity 1 then fading over the last `WORD_FADE_TICKS` (18), at once with Reduce effects; its side is `close.last.side` (the last link's). It uses the word's element, layout and avoid list with one size, `TOTAL_PX` 16; text `text.closeTotal(n)` ("{n} in a row" / "{n} seguidos") | FR-005. The word and the total never show together, so one element suffices |
| D12. Lifecycle | Both looks read the drawn race tick, so the player's pause freezes them; `ended` (the race's result) hides them at once, as spec 039's word; while watching `main.ts` draws neither (as today for the word); ghosts and statuses carry nothing new | FR-006 |
| D13. The list of 31 | `achievements-layout.ts` gains `THREE_COLUMNS_PX` (1070): where the room inside the margins is that wide or wider the list takes three columns, up to 1180 px wide (`MAX_LIST_PX[3]`); the longest condition takes 282 px at 14 px and 302 px at 15 px, so with its trophy (36 px) each column needs 338 px and stays on one line. At 1280 × 720 the 31 entries take 11 rows of 48 px, all in view, and also at 1280 × 580, 1366 × 650 and 1180 × 820; phones and narrower screens keep one or two columns as on `main` | FR-007 requires the plan to name the way. Rejected after the owner's agent played the build: two columns, whose 16 rows showed every entry but read as one block, a name and its condition as far apart as one achievement from the next; less header or Back space (menu sizes are shared with every screen) |
| D14. Away state and protocol | `isCloseState` (`src/net/protocol.ts`) checks exactly `['marks', 'open', 'last', 'passes', 'nitros', 'chain', 'ended']`: `chain` exactly `{ length, last }` with `length` a count no greater than `passes` and `last` null iff `length` is 0, else a tick; `ended` null or exactly `{ length, tick, by }` with `length` 1 to `passes`, `tick` a tick and `by` `'time'` or `'crash'`. `awayRace` keeps `close` already. `PROTOCOL_VERSION` 51 → **52**: a page built before the change gets `no-room` and reloads. The release notes of the build PR carry the line about the relay | FR-008. The two objects add under 80 bytes to the away message, far under `AWAY_LIMIT` (8192) |
| D15. Debug | Names fixed in [contracts/debug-api.md](./contracts/debug-api.md): `race.close.chain`, `race.close.ended`, `closeWord.chain` and `closeWord.px`, `closeTotal`, `audio.race.closeSound`, `achievements.progress.close.chain`; `audio.race.wind.swell` removed | FR-008 |
| D16. The two new screen sizes | The build records 800 × 280 and 667 × 331 into `tests/ui/fixtures/close-word-screens.json` (the horizon, the sweep, `view.roadAheadBands` and the boards, keys and touch, both languages) from the production build's snapshot with Playwright, the way spec 039 recorded the seven; the layout test then runs the nine sizes | FR-004's last sentence |
| D17. Quick addresses | The build searches seeds with the core alone (a small script in the test, not committed beyond the pinned addresses) for a chain of 3 with no key or a short key script, pins them in `tests/core/close-chain.test.ts` and writes them into `CLAUDE.md` and the quickstart | FR-008: "give quick addresses to see a chain" |
| D18. Documentation | The build PR updates `docs/game-design.md` FR-007 (the chain and its total), FR-074 (the close pass's own sound) and FR-037 (thirty-one achievements, "Thread the needle"), the README and `CLAUDE.md`, each citing this spec, and reports SC-006's table | FR-008 |

## Review notes on the spec, settled

- PR #229 review 6572123345, inline note on FR-003 (not blocking): "where it would start on the same tick as the close-pass sound" is redundant, since a fifth mark is always lit by a close pass on that tick and the issue states the delay without a condition. The plan drops it: the fifth mark's collect cue always starts 9 race ticks after the link's sound (D7). The same review's note that `checklists/requirements.md` line 38 keeps round-1 history superseded by line 39 is history only; the build PR, which touches the spec's folder, may trim it under principle VI's rule for wording fixes.
- The spec's notes for the plan: the siren outside the guard (no rule, D6), overlapping close-pass sounds (a new one replaces the old, D6), the canister on the tick of a step-9 close pass (unchanged, as the issue says; the guard is measured as the spec defines it), A-weighting by IEC 61672 on the raw render (`tests/audio/recording.ts`, D5).

## Constitution Check

| Principle | Check |
|---|---|
| I. Simplicity | One small rule module, one sound module, no dependency, no asset file, no new screen, tip or setting; the chain rides inside the existing close state. Pass |
| II. Original content | The sound is the owner's own recipe made in code; texts are new; no copied material. Pass |
| III. Deterministic core | The chain is integer comparisons on race ticks inside `src/core/`, plain JSON data, unit-tested; traffic and road untouched; the sound and the look are adapters that read the state. Pass |
| IV. Spec-driven | From issue #213 (factory) through spec 052; nothing contradicts `docs/game-design.md`, whose FR-007, FR-037 and FR-074 gain detail in the build PR. Pass |
| V. Proof of done | Unit tests per SC, Web QA at desktop and phone sizes (SC-005) with the label `ui`. Pass |
| VI. Proportionate rigor | 8 FRs, 6 SCs; the edge cases kept are those of normal play; overlapping sounds settled by the simplest rule, not a test of its own. Pass |
| VII. Desktop and touch | No new control; the word's and total's places are tested at the nine sizes, touch on and off; the work per frame does not grow. Pass |
| VIII. Living horizon | The word and the total stay under the horizon line (tested); nothing covers the sky. Pass |

Re-checked after Phase 1 design: unchanged, Pass. No Complexity Tracking entry is needed.

## Project Structure

### Documentation (this feature)

```text
specs/052-close-pass-chain/
├── spec.md
├── plan.md              # this file
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   └── debug-api.md
├── checklists/requirements.md
└── tasks.md             # /speckit-tasks
```

### Source Code (repository root)

```text
src/core/close-chain.ts          # new: CHAIN_TICKS, CHAIN_STEPS, NEEDLE_NEEDED, chainStep, chainStepOf
src/core/close-passes.ts         # CloseState gains chain and ended; createClose
src/core/race.ts                 # stepRace: crashed flag, chainStep after chargeClose
src/core/achievements.ts         # threadTheNeedle (31st)
src/net/protocol.ts              # isCloseState exact keys; PROTOCOL_VERSION 52
src/audio/close-sound.ts         # new: the recipe, CLOSE_SEEDS, CLOSE_GAIN, renderCloseStep
src/audio/synth.ts               # export noise()
src/audio/race-mix.ts            # swell removed; closePass cue level and step; COLLECT_DELAY_TICKS
src/audio/race-audio.ts          # close-pass voice per step, delayed collect cue
src/assets/manifest.ts           # sound.closePass (code-made)
src/render/close-look.ts         # word chain and px; closeTotalLook
src/ui/close-word-layout.ts      # sizes, largest first
src/ui/close-word-dom.ts         # text and font size per placement
src/ui/text.ts                   # closeChain, closeTotal, the achievement's name and condition
src/ui/achievements-layout.ts    # THREE_COLUMNS_PX, a third column
src/main.ts                      # word and total drawing, sizes, snapshot wiring
src/debug/api.ts                 # snapshot types (contract)
tests/core/close-chain.test.ts, tests/core/achievements-needle.test.ts
tests/audio/close-sound.test.ts, tests/audio/recording.ts (A-weighting)
tests/ui/close-total.test.ts, tests/ui/close-word-layout.test.ts, tests/ui/fixtures/close-word-screens.json
tests/ui/menu-layout.test.ts, tests/net/protocol.test.ts, tests/net/ghost.test.ts
tests/balance/close-balance.test.ts
docs/game-design.md, README.md, CLAUDE.md
```

**Structure Decision**: the existing single project; the chain is a sibling of `close-passes.ts` rather than inside it, so spec 039's detection and charging stay as they are.

## Complexity Tracking

None.

## Analyze (`/speckit-analyze`, 2026-12-31)

- First run: no CRITICAL. One HIGH (coverage): the presentation views' constrained fields (`CloseWordLook.px`, `CloseTotalLook.*`, the delayed collect cue's pending tick) had no row in data-model.md and no citation in the implementing tasks; fixed by a field table in data-model.md and citations in T016 and T018. Two MEDIUM: the edge case "close passes with both tanks full are links" had no test (added to T008), and T031 was vague (rewritten with the watching paths it checks). LOW, left as they are: `checklists/requirements.md` line 38 keeps round-1 history (PR #229 review note, history only); two fifth marks within 9 ticks of each other would need 5 close passes in 0.15 s, so one pending collect tick suffices.
- Re-run: no CRITICAL or HIGH; every FR and SC has at least one task (FR-001 T003 to T008, FR-002 T013/T014, FR-003 T009/T015/T016, FR-004 T011/T012/T017 to T021, FR-005 T010/T018/T021, FR-006 T010/T021/T031, FR-007 T024 to T028, FR-008 T006/T022/T029/T030/T032 to T036; SC-001 T008, SC-002 T009, SC-003 T024/T025, SC-004 T012, SC-005 T037, SC-006 T033).
