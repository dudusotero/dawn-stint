# Handover: spec 036a build (controlled radar stretch)

Branch `dudusotero/036a-radar-stretch`, cut from `origin/main` at `859f915`. The PR is not open yet: the Coordinator runs its own self-review first. Delete this file before the PR is opened.

## Done

- Plan, research, data model, debug contract, quickstart and tasks in this folder; all 23 tasks ticked.
- `/speckit-analyze` (done inline): no CRITICAL. One HIGH, A1: spec FR-003 ("a race that ends inside the stretch records nothing") contradicted plan D3, where a missed sunrise on the line tick records the pass because the line keeps its place before the sunrise. Fixed in the spec: FR-003 now says "before its line tick", and an Assumption covers the single-tick sunrise cases from the review. One MEDIUM, C1: the row's changing length might move the board. Noted in T009; `scoreboard-dom.ts` does not lay the board out again when the radar text changes, and the review measured the room. Also fixed in the spec: the out-of-date "pending the owner's answer" wording (twice) and the precise day-one fingerprint wording.
- Core: `src/core/police.ts` has `STRETCH_LENGTH` 100, `TRAP_REWARD` 1, `TrapStretch`, `PoliceState.stretch`, `TrapPass.top` and `.reward`, `stretchTrap`, and `passTraps`, which replaces `fineTraps` at the same place in `stepRace` and now takes the nitro. `src/core/achievements.ts` has `goodDeal` (twentieth), `RADAR_NITROS_NEEDED` 3 and `Tracking.radarNitros`; `byTheBook`, `sayCheese` and `goodDeal` read the `lastPass` recorded on the tick.
- Online: `src/net/protocol.ts` accepts `stretch`, `top` and `reward` with exact keys and ranges.
- UI and audio: the row "Radar 120 · {n} m" (`ui/radar.ts`, `format.ts`, `text.ts`), red once the stretch is over; "Radar: OK" reads `top`; the 30-tick tank fill (`REWARD_FILL_TICKS`, `ui/nitro-tanks.ts`); the `radarNitro` event and cue (`sound.canister`, counted on its own); "Good deal" / "Bom negócio" and the new "By the book" condition in both languages.
- Render: `src/render/stretch-mark-mesh.ts` (12 red and white blocks, 1.2 m along, top at 0.07 m), placed in `placeTrap` in `stage.ts`; snapshot `police.stretchMark`.
- Debug: `race.police.stretch`, `lastPass.top` and `.reward`, `scoreboard.radar.metres`, `police.stretchMark`, `achievements.progress.radarNitros`, `audio.race.events.radarNitro` and `played.radarNitro`.
- Tests: new `tests/core/radar-stretch.test.ts` (SC-001 cases 1 to 9, the bust, the quick addresses, SC-002 determinism) and `tests/core/achievements-radar.test.ts` (SC-004, including a driven race: seed 13 from day 2 earns Good deal at 97 875). Updated: traps, achievements-more (seed 1 and seed 16 now fined), achievements, achievements-nitro, protocol, radar, format, fine-layout, nitro-tanks, race-mix. `pnpm lint`, `pnpm typecheck`, `pnpm test` (1743 passed) and `pnpm build` were green before the last commit; the last commit (band material) passed typecheck, lint and build, and `pnpm test` was not re-run after it (render code only, which no test loads).
- Docs: README (twenty achievements twice, the trap paragraph, the feature line), `docs/game-design.md` (trap row, FR-007, FR-037), CLAUDE.md (trap lines, the seed 1 and seed 16 addresses, a spec 036 debug bullet with the quick addresses).

## Balance table (SC-006, `TRAP_BALANCE=1 pnpm exec vitest run tests/balance/trap-balance.test.ts`, 100 seeds, about 2 min)

Net = overtakes − overtakes added by the fine; "lost" = seconds behind the fast run 300 m past the trap (same seed). Old rule computed on the same run from the line's reading.

| Day | Old rule: fast net | Old rule: line net (lost s) | New rule: fast net | New rule: line net | New rule: clean net (lost s) | Fined % fast / line / clean (new) | Clean nitros per trap | Clean better / fast better / tie (new, %) | Crashes fast / line / clean | Busted fast / line / clean |
|---|---|---|---|---|---|---|---|---|---|---|
| 2 | 60.4 | 66.2 (1.0) | 59.6 | 57.9 | 64.2 (2.2) | 99 / 93 / 13 | 0.40 | 71 / 22 / 7 | 1.7 / 1.9 / 2.4 | 2 / 2 / 3 |
| 3 | 54.5 | 61.7 (0.5) | 53.3 | 53.3 | 59.0 (1.3) | 99 / 94 / 22 | 0.32 | 69 / 17 / 14 | 2.2 / 2.4 / 2.9 | 0 / 0 / 2 |
| 4 | 48.2 | 54.0 (0.4) | 46.3 | 46.3 | 52.7 (0.9) | 98 / 88 / 19 | 0.27 | 75 / 9 / 16 | 2.5 / 2.6 / 3.0 | 1 / 2 / 3 |
| 5 | 43.0 | 49.4 (0.2) | 40.6 | 41.4 | 47.5 (0.5) | 96 / 88 / 21 | 0.33 | 78 / 11 / 11 | 2.5 / 2.6 / 3.1 | 5 / 5 / 7 |

Neither behaviour nets more on every seed of a day (fast still wins on 9 to 22 %), so no change is proposed: 100 m and 1 nitro as the spec says. Nitros per trap are lower than the study's 0.75 because the clean driver often already keeps 2 (it starts with 1 and drives through canisters).

## Checked on the production build (Playwright, 1280 × 720, by me, not Web QA)

- `?debug=1&day=2&seed=9`, no key: fined at 15 130, `lastFine.shown` 200, the row "Radar 120 · 140 m" red; `police.stretchMark` shown at 41 m ahead, a rect 6.7 px tall right at the horizon line.
- `?debug=1&day=3&seed=9&nitro=0`, brake script: clean at 26 314, top 111, reward 1, tanks `[1, 0.1]` two ticks after, `events.radarNitro` 1 and `played.radarNitro` 1, `progress.radarNitros` 1, no console errors.

## What remains

1. **The band was not visible in a screenshot** (`?debug=1&day=3&seed=19`, 21 m ahead, fog at dusk) although the stage placed it and reported its rect. My guess is that the road layers' `polygonOffset` (−1 and −2) won the depth test over a band only 3 cm above the lines. The last commit gives the band its own material with `polygonOffset` −4 (the same light floor at night; no new program, since polygon offset is GL state). **Re-check it on the build**: take a screenshot with the band 15 to 20 m ahead by day, at night (`&tod=0.8`), in snow (`?debug=1&day=2&seed=17`) and in fog. If it is still hidden, raise `STRETCH_MARK.top` (for example to 0.12 m) or check the bend. Also note: at 40 m ahead the band sits right at the horizon line in this camera, so FR-007's "seen from 40 m ahead" is a sliver; Web QA may need to judge it at 20 to 30 m.
2. Re-run `pnpm test` once after the last commit.
3. Then report to the Coordinator for the self-review; the PR text (Refs #153, Risk: high, quick addresses, the table above, label `ui`) comes after its go-ahead.
