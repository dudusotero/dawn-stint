# Tasks: Speed trap polish: a real sign, an officer with a radar gun, and a flash

**Input**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/debug-api.md](./contracts/debug-api.md), [quickstart.md](./quickstart.md)

**Tests**: unit tests for the core's new rule (SC-005) and one test per acceptance scenario (US1 1 to 4, US2 1 to 5), plus the leap's geometric sweep (FR-007's "never overlapping") and the camera sound's recipe (SC-003). Every seed and tick a test uses comes from the seed search of T004 over the new core (research R10), never from the spec or research.md.

## Phase 1: Setup

- [x] T001 Work on branch `dudusotero/031-speed-trap-polish` (from `main` at `3a292a6`), `pnpm install`, `$env:SPECIFY_FEATURE_DIRECTORY = 'specs/031-speed-trap-polish'`

## Phase 2: Foundational (the core and its record; blocks every story)

- [x] T002 Officer constants and functions in src/core/police.ts: `OFFICER_BEFORE`, `OFFICER_OFFSET`, `OFFICER_SIZE`, `officerOf`, `officersBetween`, `touchesOfficer` (data-model.md `Officer.place`, `Officer.offset`, `Officer.size`; plan D1), with the contacts' `EPSILON` exported from src/core/contact.ts if needed
- [x] T003 `Fine.shown`, `TrapPass`, `PoliceState.lastPass` and `PoliceState.officerHit` in src/core/police.ts (data-model.md `PoliceState.lastFine`, `PoliceState.lastPass`, `PoliceState.officerHit`); `createPoliceState` gives null for both; `fineTraps` sets `lastPass` for every trap passed and `shown` on a fine (plan D3)
- [x] T004 The officer test in `stepRace` in src/core/race.ts after `stepCar` and before `resolveContact`, on `stepped`, only with traffic and a day (`plan !== null && day !== null`), guarded by `!isProtected(state.crash, tick)`, returning the busted state with `officerHit` (data-model.md "`stepRace` order on a tick"; plan D2)
- [x] T005 Seed search helper tests/core/trap-seeds.ts: for a seed from `startDay: 2` and a script (no key; brake from the sign with hysteresis 100 to 110 km/h; steer right from the sign to offset −6.3; hold offset −5.0 from the sign), the officer touch, the trap pass (tick, `shown`, `added`, met, snow cover, fog), the pursuit and the end; run it over seeds 1 to 150 and record the chosen addresses in a comment at the top of the file (research R10 steps 1 and 3)
- [x] T006 Away parse of `officerHit`, `lastPass` and `lastFine.shown` in src/net/protocol.ts and its test in tests/net/protocol.test.ts (plan D4)
- [x] T007 Move the fixtures that now meet the officer first to new seeds or offsets found with T005, each title saying why: tests/core/achievements-more.test.ts (seed 5's byTheBook at 13 068), tests/render/pursuer.test.ts (the six `trap` rows and the settle test), tests/render/arrest.test.ts (the trap row of seed 60), tests/core/traps.test.ts (the shoulder hit at offsets −6.5 and −7.4: use −5.0 to −5.6), and tests/audio/siren.test.ts and tests/net/ghost.test.ts if they fail (research R10 step 4); `pnpm test` green except the new stories' tests

**Checkpoint**: the rule is in, every earlier test passes on the new core, and the addresses are known.

## Phase 3: User Story 1 - Warned, then flashed or let through (P1) 🎯 MVP

**Goal**: the speed limit sign, the scoreboard's warning, the officer standing, the flash with the camera sound and the speed read, and "Radar: OK".

**Independent test**: quickstart.md scenarios 1 to 5 and 7.

### Tests for User Story 1

- [x] T008 [P] [US1] Scenario 1 in tests/render/police-lamps.test.ts (or a new tests/render/trap-sign.test.ts): the new sign's top (2.35 m) stays below the horizon line from 15 to 30 m ahead at 1280 × 720 and 390 × 844 with the real `frameFor`/`projectShare`, and `signTextPx` gives at least 12 px for "120" and "Radar"; a 1.8 m officer at 30 m measures at least 16 px at both sizes (FR-003); `TRAP_SIGN` keeps `overlaps` 0 in tests/core/scenery.test.ts
- [x] T009 [P] [US1] Scenario 2 in tests/ui/radar.test.ts: on a T005 address with no key and one braking, `radarWarning` is shown exactly from the sign's place to the pass, `over` with the warning mark at 121 km/h and more, `within` with the check at 120 and less, hidden after the pass and after the race ends
- [x] T010 [P] [US1] Scenario 3 in tests/core/traps.test.ts and tests/ui/fine-layout.test.ts: a constructed day with `left` 10 below the target passed at 168 km/h gives `lastFine { shown: 168, added: 10 }` and the notice "168 km/h: +10" for 180 ticks; a capped one "152 km/h: +4"; `flashAt` lasts 12 ticks from the fining tick and is 0 with Reduce effects; `flashRect` at 1280 × 720 and 390 × 844 covers at most 15 % of the screen and never meets the scoreboard's rect or the horizon line, with the gun anywhere on screen (tests/render/police-look.test.ts); a T005 no-key fine address replays to its pinned tick, `shown` and `added`
- [x] T011 [P] [US1] Scenario 4 in tests/core/traps.test.ts and tests/ui/fine-layout.test.ts: a pass at 120 km/h or less sets `lastPass`, no fine, and `policeNotice` gives `ok` for 120 ticks, on a met day too; a pass above the limit on a met day sets `lastPass` only and shows nothing; the newest of `fine`, `ok` and `getaway` shows
- [x] T012 [P] [US1] The camera sound in tests/audio/camera.test.ts: 0.7 s at 44 100 Hz, onsets at 0.010 and 0.085 s, the whine's frequency near 2 600 Hz after 0.110 s and near 5 200 Hz before 0.660 s, peak 0.7, two renders identical (SC-003)

### Implementation for User Story 1

- [x] T013 [P] [US1] Texts `radarWarning`, `radarOk`, `fineRead`, `radarPlate`, `limit` in both languages and remove `fineNotice` and `radarSign` in src/ui/text.ts (data-model.md "Texts"); palette entries in src/assets/palette.ts (data-model.md "Palette") with tests/ui/text.test.ts and the palette test updated
- [x] T014 [P] [US1] `radarWarning` in src/ui/radar.ts (data-model.md "Radar warning"; plan D10)
- [x] T015 [US1] The warning's row with its SVG mark in src/ui/scoreboard-dom.ts, measured by src/ui/scoreboard-layout.ts so the board still clears the sweep and the touch buttons (FR-002)
- [x] T016 [US1] `policeNotice` with the `ok` kind and `OK_NOTICE_TICKS` 120 in src/ui/fine-layout.ts; the text and the small muted `ok` style in src/ui/fine-dom.ts (data-model.md "Notice in the fine notice's place"; plan D11)
- [x] T017 [P] [US1] `renderCamera` and `CAMERA_RATE` in src/audio/camera.ts; `sound.fine` from it in src/audio/race-audio.ts; the two-note `fine` removed from src/audio/synth.ts (plan D12)
- [x] T018 [P] [US1] The sign mesh built once in src/render/trap-sign-mesh.ts (post, 1.6 m face with a red ring, plate, top 2.35 m, lit by itself at night with a light floor as the car's, spec 008) and drawn for `trapDay` items instead of the Kenney board in src/render/landscape.ts; `TRAP_SIGN.height` 2.35 in src/core/scenery.ts (plan D7)
- [x] T019 [US1] Two labels ("120" over the face, "Radar" over the plate), at least 12 px, opacity `1 − 0.5 × fog`, contrast reported, in src/ui/trap-sign-dom.ts (FR-001)
- [x] T020 [P] [US1] The officer mesh built once in src/render/officer-mesh.ts (about 1.8 m, uniform, cap, vest with the light floor, radar gun, palette vertex colours, the bent Lambert material) (plan D8)
- [x] T021 [US1] The officer placed at `officerOf` of the trap in the drawn stretch, softened by fog as the traffic is, and the flash sprite at the radar gun (`flashAt` and the pure `flashRect(center, viewport, scoreboard, horizonY)` in src/render/police-look.ts: its square at most 15 % of the screen, clear of the scoreboard and the horizon line, hidden by Reduce effects) in src/render/vehicles.ts and src/render/stage.ts (plan D9)
- [x] T022 [US1] Wire it in src/main.ts: the warning each frame, the new notices, the sign's labels, the flash for the player's own race only; the snapshot fields of contracts/debug-api.md (`race.police.lastFine.shown`, `lastPass`, `nextOfficer`, `police.officer`, `police.flash`, `police.sign`, `scoreboard.radar`, `fineNotice.kind`) in src/debug/api.ts

**Checkpoint**: US1 plays on its own: the trap reads, warns, flashes and lets through.

## Phase 4: User Story 2 - Hitting the officer ends the race (P1)

**Goal**: a touch busts the car, the officer leaps clear, the trap's police car stops behind; online it eliminates the player.

**Independent test**: quickstart.md scenarios 6 to 10.

### Tests for User Story 2

- [x] T023 [P] [US2] Scenarios 1 to 4 and SC-005 in tests/core/officer.test.ts: a car with its centre anywhere from −5.25 to 5.25 m passes every officer at 1 to 40 m/s with no hit; a shoulder touch busts on that tick (`reason` busted, `officerHit` set, before that tick's contact, fine and sunrise), with and without a pursuit under way; a touch within 60 ticks of a crash changes nothing; a hold at −5.0 hits only the trap car and starts a pursuit; `officerOf` is the same for the same seed and road day; one T005 no-key officer address replays to its pinned bust tick
- [x] T024 [P] [US2] The leap in tests/render/officer.test.ts: for car speeds 1 to 40 m/s, offsets −5.7 to −7.025 and across velocities up to 0.2 m per tick, the drawn officer never overlaps the drawn car, leaps before the first touch and is beyond the barrier's outer face within 20 ticks; never leaps for a ghost (FR-007)
- [x] T025 [P] [US2] Scenario 1's scene in tests/render/arrest.test.ts: on the T005 officer address, the scene's pursuer is `TRAP_ID + 2`, the scene ends 6 to 8 m behind (spec 030 FR-001); with a pursuit under way the pursuer stays; the existing day-2 sweep passes with its officer busts
- [x] T026 [P] [US2] Scenario 5 in tests/net/standings.test.ts: a race busted by the officer reports `busted` with its day through `endFor`, the others race on

### Implementation for User Story 2

- [x] T027 [US2] `stepOfficer` with `standing`, `leaping`, `clear`, `LEAP_LOOKAHEAD` 12 and `LEAP_TICKS` 20 in src/render/officer.ts (data-model.md `OfficerPose.pose`, `OfficerPose.leapTick`; plan D5)
- [x] T028 [US2] Step the officer on every loop tick of the race and of its arrest scene (reading the scene's car after a bust, so the leap ends within 20 loop ticks, research R5) and give the pose to the stage in src/loop.ts; draw the leap (offset, rise, facing) in src/render/vehicles.ts; never for a ghost or a watched race
- [x] T029 [US2] After a bust with `officerHit` and no pursuit under way, start the scene's pursuer from the trap car in `stepPolice` in src/loop.ts and hide the parked car (plan D6); `police.scene.pursuerId` and `police.officer.pose` in src/debug/api.ts; adjust `planArrest`'s trap start in src/render/arrest.ts only if T025 fails

**Checkpoint**: both stories play.

## Phase 5: Polish & cross-cutting

- [x] T030 `docs/game-design.md`: the officer exception at the lines FR-006 lists (plan D14)
- [x] T031 CLAUDE.md: the officer, `officerHit`, `lastPass`, the sign, the flash, the camera sound, and the debug notes' addresses replaced by T005's (seed 5's trap count and seed 14's trap-car bust no longer hold); quickstart.md's addresses confirmed or replaced
- [x] T032 `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`; play quickstart.md scenarios 1, 4 and 6 once on `pnpm preview`

## Dependencies

- Phase 2 blocks both stories; T005 needs T002 to T004; T007 needs T005.
- US1 and US2 are independent after Phase 2, except T021 (officer drawn standing) before T028 (its leap).
- Polish after both.

## Parallel examples

- US1: T008, T009, T010, T011, T012 together; then T013, T014, T017, T018, T020 together.
- US2: T023, T024, T025, T026 together.

## Implementation strategy

One slice, one PR (plan's size estimate ~1 270 lines outside tests and docs): Phase 2 first, so every later test runs on the new core with its seeds found, then US1, then US2, then polish.
