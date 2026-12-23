# Feature Specification: Arrest scene, the police car always stops behind

**Feature Branch**: `dudusotero/dawn-stint-135-spec`

**Created**: 2026-12-23

**Status**: Draft

**Input**: GitHub issue #135, "Arrest scene: the police car always stops behind the player's car". When the player hits a police car from behind, brakes at once and is busted within a few seconds, the arrest scene (#127, spec 028 FR-005) can end with the police car beside the player's car or a little ahead of it, instead of stopped behind it; the owner saw it on the preview of v0.23.0 on 2026-12-23. **Cause**: the bust can come while the pursuer is still ahead of or beside the player's car; the scene then makes the pursuer stop and waits for the player's car to roll by, but that car always stops by scene tick 120 from its speed at the bust, so a slow car stops before it has passed. **Wanted**: every arrest scene ends with the police car behind the player's car on the same shoulder, 6 to 8 m between their centres, whatever the speeds and places at the bust; a car busted with the police car ahead or beside keeps rolling as far as it needs to, and the scene may last a little longer than 3 s for it (at most 5 s in all). The movement stays as smooth as today's: neither car jumps, reverses, overlaps the other or leaves the road's shoulders, and the pursuer keeps its limits per tick. An arrest with the police car already behind looks as it does now. Presentation only: the result, the achievements and the online standings stay those of the tick of the crash, and a key or a tap still skips the scene. **Done when**: over many seeds and driving scripts, including braking right after a hit from behind, from the side and on a speed trap's police car, every arrest scene that is not skipped ends with the police car 6 to 8 m behind; checked by eye once at 1280 × 720 and 390 × 844.

**Context** (read in the code of `main` at `e34c0cd` (v0.23.0) and measured on 2026-12-23 with throwaway unit tests that step the pursuer and the scene exactly as `src/loop.ts` does, with no narrow-screen easing; "measured" means those runs, "read" means the code or the merged specs): the scene is `src/render/arrest.ts` (read): 180 loop ticks; the car rolls on from its speed before the busting crash and slows evenly to 0 by scene tick 120 (so it rolls that speed × 1 s), easing to its shoulder (centre 6.5 m from the centre line); while the pursuer is less than a car's length (4.2 m) behind the car it is told to stop. Holding the brake from the tick after the hit stops the car at once, the pursuer (still in its start, letting the car by) stops beside it, and a traffic vehicle then runs into the stopped car: the bust comes at a car speed near 0 with the police car beside or ahead, and the car never passes it (measured). Sweep: seeds 1 to 150 from day 1 and 1 to 60 from `?day=2`, each driven to its first bust within one race day by nine scripts applied from the tick after each hit (no key; the brake held for 15, 30, 45 or 90 ticks; the brake held from 30 to 150 ticks; the brake held to the bust; the brake held to the bust with the steering at −8 or +8 for the first 40 ticks): 934 busts, of which 321 end today with the pursuer not 6 to 8 m behind at the car's offset (272 after a hit from behind, 46 after a side hit, 3 after a trap car; none with no key or with the brake held 45 ticks or less) (measured).

## Clarifications

### Session 2026-12-23

- Q: Do the caption, the siren's fade, the drive sounds' fade and the result keep fixed scene ticks (60, 90, 120, 180) or follow the car's stop in a longer scene? → A: They follow the stop: 60 ticks before it, 30 before it, at it and 60 after it (FR-004). Fixed ticks would put "Busted!" and the silence over a car still rolling past the police car, and the result would need its own rule; following the stop keeps every scene's last second still and today's scenes unchanged. (auto-answered by agent)
- Q: May a car busted at a standstill speed up to pass the police car? → A: Yes, gently: at most 0.15 m/s per tick, the car's own acceleration (FR-002). After braking at once the bust comes at a speed near 0 in nearly every failing case (measured), so "keeps rolling as far as it needs to" can only be met by rolling on from rest; measured, the scratch rule needs at most 6 m/s² and 5.7 m/s above the speed at the bust. (auto-answered by agent)
- Q: When the police car is beside the car on the side of the car's shoulder, does the car go to the other shoulder? → A: No. The shoulder stays the one spec 028 picks (the side of the car's centre at the bust); the car crosses toward it only once its footprint is clear of the police car's (FR-002). Measured, the car has to wait before crossing in 16 of the 934 busts (seeds 68 and 126 from day 1, seeds 8, 48 and 50 from `?day=2`), and those scenes still end within 290 ticks. (auto-answered by agent)
- Q: Is the scene's length decided once at the bust or found as the cars move? → A: Once, at scene tick 0, from the cars' places and speeds at the bust (Assumptions, "Planned at the bust"), so the fades are known from the start and a page online or shown again after being hidden knows when the scene ends. (auto-answered by agent)
- Q: On a narrow screen, where spec 028 eases the pursuer's offset toward the road's centre, does "the same shoulder" still mean within 0.3 m of the car's offset? → A: Within 0.3 m of the car's offset as spec 028 eases it on that screen (FR-001); the easing is unchanged, and the gap along the road is 6 to 8 m on every screen. (auto-answered by agent)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Busted, the police car always ends up behind (Priority: P1)

A player who hits a police car and brakes at once, and is busted a few seconds later, sees their car roll on past the police car and onto the shoulder, and the police car pull in and stop a few metres behind it with its lights flashing, as in every other arrest; the scene lasts a little longer for it, never more than 5 s. A player busted with the police car already behind sees the same 3 s scene as today.

**Why this priority**: it is the whole issue; the scene's last picture is what the player remembers of a bust.

**Independent test**: `?debug=1&seed=121`, `pause()`, Play, `step()` to tick 1169 (the hit), hold the down arrow, `step()` to the bust at 1360, then `step(1)` through the scene reading `police.scene` and `police.pursuer`.

**Acceptance Scenarios**:

1. **Given** a race on seed 121, **When** the car hits a police car from behind at tick 1169 and the player holds the brake from tick 1170, **Then** the bust comes at tick 1360 with the police car beside the stopped car (today the scene ends with it 1.1 m ahead and 2.1 m across), the car rolls on past it and onto the shoulder, and the scene ends with the police car stopped 6 to 8 m behind the car on the same shoulder, within 300 scene ticks, and then the result of tick 1360.
2. **Given** a side hit (seed 101, hit at 3078, brake held from 3079, busted at 3205; today it ends 2.2 m behind and 2.1 m across) or a trap car (`?day=2` seed 60, hit at 13 664, brake held from 13 665, busted at 13 866; today it ends 5.98 m behind), **When** the scene plays, **Then** it ends the same way.
3. **Given** the police car well ahead at the bust (seed 112, hit at 4365, brake held from 4366, busted at 4533 with the police car 7.7 m ahead), **When** the scene plays, **Then** it ends the same way within 300 scene ticks.
4. **Given** a race on seed 121 with no key held, **When** it is busted at tick 1438 with the police car already behind, **Then** the scene is today's: 180 scene ticks, the car stopped on the shoulder at scene tick 120, the police car 6 to 8 m behind, the same drawn places at every tick.
5. **Given** any arrest scene, longer or not, **When** the player presses a fresh key or taps, **Then** the result screen opens at once, equal to the unskipped one, as spec 028 FR-006 sets.

### Edge Cases

- Online, a busted player's longer scene follows the room's clock like today's; the "Busted on day {n}" notice and the watching view (or the standings) come after the scene's own end, and a page hidden through that end goes straight there when shown again.
- `?race=1`: the longer scene plays, then its last picture stays (no result screen), as today.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001** (the end; issue): Every arrest scene that is not skipped MUST end with both cars stopped, the pursuer's centre 6 to 8 m behind the car's centre along the road and its offset within 0.3 m of the car's (of the car's offset as spec 028 FR-005 eases it toward the centre on a narrow screen), the car on its shoulder as spec 028 FR-005 sets (centre 6.5 m from the centre line, on the side of its centre at the bust), whatever the cars' places and speeds at the bust.
- **FR-002** (the car rolls on; issue): When spec 028's scene would not end as FR-001 sets (the police car beside or ahead of the car at the bust, or unable to stop 6 m behind where the car stops today), the car MUST roll on past the police car as far as needed, also from a standstill: its speed rises by at most 0.15 m/s per tick (the car's own acceleration, 8.9 m/s²) and falls by at most 0.34 m/s per tick (today's fastest slowing, 40 m/s over 120 ticks), it never goes back, its drawn place changes by at most 1.0 m along and 0.2 m across the road per tick, and it moves toward its shoulder (the one spec 028 picks, never the other) only where its footprint stays out of the police car's. It MUST stop by scene tick 240. While the police car is not yet wholly behind the car it MUST stop and hold its offset (or move aside, away from the car's shoulder, when in the car's path) and then pull in behind; throughout it keeps spec 028 FR-002's limits (at most 1.0 m along and 0.2 m across per tick, 0 to 50 m/s, speed changing by at most 0.5 m/s per tick, never reversing, its 2.1 × 4.2 m footprint never overlapping the car's, its centre at most 7 m from the centre line).
- **FR-003** (already behind; issue): For a bust where the police car's footprint is wholly behind the car's at the bust and spec 028's scene already ends as FR-001 sets, the scene MUST be today's tick for tick: 180 scene ticks, the car's drawn place, offset and speed those of spec 028 FR-005 (slowing evenly from its speed at the bust to 0 by scene tick 120), the pursuer's the same.
- **FR-004** (the marks follow the stop; issue, spec 028 FR-005 and FR-006): With `stop` the scene tick on which the car stops (120 for FR-003's scenes, at most 240), the caption "Busted!" / "Preso!" MUST fade in from `stop − 60` over 30 ticks, the siren fall evenly from its level at the bust to 0 by `stop − 30`, the engine, wind and tyre sounds fall to silence by `stop`, and the result screen fade in at `stop + 60`, the scene's last tick (so at most 300 scene ticks, 5 s); for `stop` 120 these are today's 60, 90, 120 and 180. Everything else of spec 028 FR-005 to FR-007 stays: the scene's clock, the camera's aim moving forward by at most 1.0 m per tick, the caption's place, the skip by a fresh key or a press at any scene tick, the race state frozen at the busting tick, the result, the best result, the achievements and the online end report fixed at the busting tick, and online the notice and the watching view after the scene's last tick.
- **FR-005** (debug view, design document; constitution III and IV): With `?debug=1` the snapshot's `police.scene` MUST also report `stop` (the scene tick the car stops) and `length` (its last tick, `stop + 60`); `tick` runs from 0 to `length` and `over` turns true there or at a skip. The build's contract names the fields. The build's PR MUST update `docs/game-design.md` section 8's "Police pursuit" row (line 375), which says the bust "plays a 3 s arrest scene", to an arrest scene of 3 to 5 s.

### Key Entities

- **Arrest scene** (spec 028, presentation only): gains its stop tick and its length, both fixed when the scene starts from the cars' places and speeds at the bust.

## Success Criteria *(mandatory)*

### Measurable Outcomes

Seeds, ticks and counts below were measured on `main` (`e34c0cd`) and on a scratch version of FR-002 (the car's speed a closed form from its speed at the bust, planned at scene tick 0 to stop 7 m ahead of where the police car can stop at its braking limit, at the earliest of scene ticks 120 to 240 that keeps the car's speeding up within 6 m/s²); the build's own rule must meet the same outcomes, and the build confirms them.

| Case | Hit | Brake held | Bust | Today's end | Scratch scene |
|---|---|---|---|---|---|
| behind, seed 121 | 1169 | from 1170 | 1360 | 1.1 m ahead, 2.1 m across | stop 171, 231 ticks, 7.0 m |
| side, seed 101 | 3078 | from 3079 | 3205 | 2.2 m behind, 2.1 m across | stop 132, 192 ticks, 7.0 m |
| trap car, `?day=2` seed 60 | 13 664 | from 13 665 | 13 866 | 5.98 m behind | stop 120, 180 ticks, 7.0 m |
| behind, seed 112 (police 7.7 m ahead) | 4365 | from 4366 | 4533 | 7.7 m ahead | stop 230, 290 ticks, 7.0 m |
| behind, seed 5 | 1194 | 1195 to 1284 | 1302 | 4.1 m behind, 2.1 m across | stop 120, 180 ticks, 7.0 m |
| behind, seed 121, already behind | 1169 | none | 1438 | 7.0 m behind | today's, 180 ticks |

- **SC-001** (FR-001, FR-002; unit tests of the presentation steppers over the Context's sweep, 934 busts, the pursuer stepped as the loop steps it): every scene not skipped ends as FR-001 sets, with `stop` ≤ 240 and `length` ≤ 300; at every scene tick both cars keep FR-002's per-tick limits, neither goes back, the footprints never overlap, the car's |offset| never exceeds 6.5 m and the pursuer's 7 m. Each row of the table gives its bust tick and ends 6 to 8 m behind (scratch: 934 of 934, ends 6.04 to 7.29 m, longest 290 ticks; `main`: 613 of 934).
- **SC-002** (FR-003; unit tests): every bust of the sweep where the police car is wholly behind the car at the bust and `main`'s scene ends as FR-001 sets has `stop` 120 and `length` 180, and the car's drawn speed at scene tick k is its speed at the bust × (1 − k / 120) and its offset spec 028's ease, at every tick; seed 121 with no key (busted at 1438) is one of them.
- **SC-003** (FR-004; unit tests): for a scene with stop `s` (120 and the table's 171 and 230), the caption's opacity is 0 before `s − 60` and 1 from `s − 30`, the siren's share is 0 from `s − 30`, the engine's, wind's and tyres' 0 from `s`, the scene is over at `s + 60` and not before; the race state at every scene tick equals the busting tick's; a skip at scene tick 30 and at `s` gives the same result and best as no skip; online, the bust's end is sent on the busting tick and the watching starts after `s + 60`.
- **SC-004** (User Story 1; Web QA on the production build, once each run, `?debug=1`, `pause()`, Play, `step()` to the hit tick, the brake held from then, `step()` to the bust, then `step(1)` through the scene reading `police.scene` and `police.pursuer`, screenshots at scene tick 0, at `stop` and at `length − 1`): (a) 1280 × 720, keyboard (the down arrow), English: seed 121, busted at 1360: `stop` and `length` are reported, `length` ≤ 300, the caption "Busted!" from `stop − 60`, from `stop` on `police.pursuer.gap` stays 6 to 8 m and its rect lies wholly inside the viewport below the horizon line, then `scene: 'result'` with the `result` of tick 1360; a second load of seed 121 with no key, busted at 1438, reports `stop` 120 and `length` 180. (b) 390 × 844, touch (the brake button held), Portuguese: seed 101, busted at 3205: the same checks with "Preso!". The screenshots at `length − 1` show the police car behind the player's car. No console errors.

Done when (issue) → SC: every unskipped scene ends 6 to 8 m behind over many seeds and scripts, braking after hits from behind, from the side and on a trap car → SC-001; at most 5 s, smooth, no jump, reverse, overlap or leaving the shoulders → SC-001; already behind looks as now → SC-002, SC-004 (a); presentation only, skip still works → SC-003; checked by eye at 1280 × 720 and 390 × 844 → SC-004.

## Assumptions

- **A new spec, not an amendment of spec 028** (the Spec Analyst's decision): feature #127 is closed and released (v0.23.0), so this change gets its own plan and build; "Changes to earlier specs" lists what it supersedes.
- **The marks follow the stop**: the caption, the siren's fade, the drive sounds' fade and the result keep their places relative to the car's stop (60 before, 30 before, at it, 60 after), rather than fixed scene ticks with only the result waiting; this keeps FR-003's scenes exactly today's and the caption over a stopped scene in every case.
- **Planned at the bust**: the stop tick and the length are fixed when the scene starts, from the cars' places and speeds at the bust, so the fades and the end are known from scene tick 0; the pursuer's place where it can stop is read from its speed and spec 028's 0.5 m/s per tick braking.
- **Rolling from a standstill**: a car busted at a speed near 0 (the usual case after braking at once) speeds up gently to pass the police car; the issue's "keeps rolling as far as it needs to" allows it, and its speeding up stays within the car's own acceleration. Measured, the scratch rule's car speeds up by at most 6 m/s² and goes at most 5.7 m/s above its speed at the bust.
- **The 7 m aim**: the build aims at 7 m, the middle of 6 to 8 m, as spec 028's `ARREST_GAP` does; a scene that FR-003 keeps as today may end anywhere from 6 to 8 m.
- **Label and risk**: `ui`, risk normal (presentation only: no rule, no constitution and no saved data change); Web QA plays it.

## Notes for the plan

- The change sits in `src/render/arrest.ts` (the car's profile, the stop tick and the length, the pursuer's wanted speed and offset before it is behind), `src/audio/race-mix.ts` (`sceneSirenShare`, `sceneDriveShare` taking the stop), the caption's opacity, the code that waits for the scene's end (`src/main.ts`, `src/ui/arrest-flow.ts`, online), and the snapshot; `tests/render/arrest.test.ts` asserts the fixed 180 ticks and is updated.
- The sweep of SC-001 runs in about 80 s on the factory machine; it may be cut to the table's rows plus the script that holds the brake to the bust if the suite's time matters (that script gives 132 busts, 93 of them failures on `main`).

## Changes to earlier specs

- Spec 028 FR-005: the scene lasts `stop + 60` loop ticks (180 to 300) instead of 180; the car stops at `stop` (120 to 240) instead of by 120, rolling on past a police car beside or ahead of it; the pursuer stops behind it by the scene's last tick (`stop + 60`); the siren's silence, the caption's fade-in and the drive sounds' silence follow `stop` (FR-004 here). For a bust with the police car already behind, nothing changes.
- Spec 028 FR-006: a skip ends the scene as if its last tick were reached (not "scene tick 180").
- Spec 028 FR-008 and its contract: `police.scene.tick` runs to `length`, not 180; `stop` and `length` are new.
- Spec 028 SC-003: "the scene lasts 180 loop ticks" holds for FR-003's scenes; others last `stop + 60`.
- Spec 028 SC-005: unchanged for seed 121 with no key; for seed 76 (busted at 3082 during its start, police car 4.0 m behind the car at the hit) the scene stays 180 ticks (measured).

## Later

- The traffic giving way to the car rolling on and to the shoulder (it may still be drawn over a traffic vehicle, as spec 028 allows).
- A scene that pulls the police car ahead to block the car instead of behind it.
