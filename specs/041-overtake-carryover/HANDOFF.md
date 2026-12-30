# Handoff: spec 041 build (feat/041-overtake-carryover)

The previous worker stopped at its context limit. Plan, tasks and analyze are done; the code is built, compiles and passes every check; only docs and one browser check remain.

## Done

- `/speckit-plan`, `/speckit-tasks`, `/speckit-analyze` (no CRITICAL or HIGH findings): `plan.md`, `research.md`, `data-model.md`, `contracts/debug-api.md`, `quickstart.md`, `tasks.md`, `balance.md`.
- Core: `DayState.surplus` and `carried`, `countDay` (plan D2), `nextDay` (D3) called at the sunrise in `stepRace` (`src/core/days.ts`, `src/core/race.ts`); `passTraps` unchanged.
- Achievements: `headStart`, `onARoll`, `Tracking.roll`, 25 in all (`src/core/achievements.ts`, `src/ui/text.ts`); `MIN_ITEM_PX` 42 → 40 so the 13 rows still fit at 1280 × 720 (plan D17).
- Online: `isDay` checks exact keys with `surplus`/`carried` bounds (`MAX_SURPLUS` 10 000, a surplus only on a met day), `awayRace` keeps them (`src/net/protocol.ts`, `src/net/ghost.ts`).
- Board: `scoreboardTexts` gives `besideTop`/`besideBottom`, `discount` and `countdown` (`COUNTDOWN_TICKS` 60, `sunriseCountdown`) for the own race; watching keeps `main`'s met view (`src/ui/format.ts`). `scoreboard-dom.ts` has a `scoreboard-row` with `contain: inline-size` holding the number, the two 14 px lines and the 20 px discount (`src/style.css`).
- Notice: `awardLayout` falls back to the sky (`skyAwardLayout`, clear of the discs) where no place under or beside the board is clear, in place of the old last resort that covered the board; `awardInSky` tells `main.ts`, which makes a sky notice wait while the radar warning shows (`radarHeld`); the photo already made every notice wait (`src/ui/award.ts`, `src/main.ts`).
- Debug: `race.day.surplus`/`carried`, `scoreboard.beside`/`discount`/`countdown`, `achievements.progress.roll`, `achievements.notice.where` (`src/debug/api.ts`, `src/main.ts`).
- Tests: `tests/core/carryover.test.ts` (SC-001 and the quick addresses: seed 21 with `?target=1` meets at 462 and loses one at 1434; seed 37 with `?target=1` meets at 2446, loses one at 3753, and day 2 starts at 16 with 12 left, 4 carried), `tests/core/achievements-carryover.test.ts` (SC-002), `tests/ui/board-carryover.test.ts`, `tests/ui/award-sky.test.ts` (five upright sizes, keys and both brake sides, both languages, insets 0/0, 47/34 and 20/0), away-state tests in `tests/net/ghost.test.ts`. Spec 007's tests and the tests pinning 23 are updated. `pnpm lint`, `pnpm typecheck`, `pnpm test` (1998 passed) and `pnpm build` pass.
- SC-004 (`balance.md`): before, 1 day on all 12 roads; after, 1,2,2,2,2,2,2,2,2,1,1,3. No road completes fewer days.
- Playwright check on the build (`?debug=1&race=1&seed=21&target=1`): the board is 171.5 × 147 with a 36 px number both before and after the target is met at 360 × 640, 390 × 664, 1280 × 720, 844 × 390 and 390 × 844, and reads "Target met" / "+0" / ["for", "tomorrow"]. At the upright sizes its left edge moves 6 px on the first relayout after a text-length change. That happens on `main` too (checked with `target=10`, 10 → 9), so it does not come from this change.

## Remaining (tasks.md)

- T020: `docs/game-design.md`: User Story 4, FR-021, FR-031, FR-032, FR-037 (twenty-five, citing spec 041), section 8's table, section 9's race length.
- T021: `README.md` (how a day works, 25 achievements) and `CLAUDE.md` (the days.ts rule, 25 achievements, the notice's sky place, the debug fields and the quick addresses from quickstart.md).
- T023 (rest): a browser check of the notice in the sky. A Playwright run that tapped through the menu at 360 × 640 never got a race running (the tick stayed 0 after the taps; the Play button's key in `menu.buttons` may be different, or the handover needs a wait). Use the address in `quickstart.md` and check that `achievements.notice.where === 'sky'`.
- Then commit, push and report. No PR: this is Risk high, so the Coordinator self-reviews first.

## Plan decisions on the coordinator's points

- Reviews of #180 and #182, and the owner's comment: the coordinator's summary matched them. Each note is settled in plan.md ("Review notes on the spec, settled").
- Notice: in the sky at 390 × 664, 393 × 659 and 360 × 640 (top of the photo's band, 6 px under the safe top, clear of the discs); under the board at 412 × 732 and 390 × 844. It waits while the photo or the radar warning shows (D9, D10); the warning and the photo never move for it.
- Board: the words sit beside the number in two 14 px lines, and the "− N" discount takes the same place at 20 px, with a 6 px gap, weight 600 upright. The row's inline size is contained, so the box stays `main`'s box for a day not yet met (D7, D8).
- Safe-area insets: tested in `tests/ui/award-sky.test.ts` (D11); the board already used the safe area.
- SC-004: see above.
- Mixed versions: accepted (D13); the relay-restart release note is in plan.md.

## Changed lines

About 450 lines changed outside tests and docs (core ~70, achievements ~30, net ~25, UI ~200, main and debug ~80).
