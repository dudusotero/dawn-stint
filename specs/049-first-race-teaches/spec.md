# Feature Specification: A first race that teaches itself

**Feature Branch**: `049-first-race-teaches`

**Created**: 2026-12-31

**Status**: Draft

**Input**: GitHub issue #210, "A first race that teaches itself: rolling start, goal on screen, tips that wait, gentler first days" (depends on #209, merged as spec 048). Its "What the owner approved (2026-12-30)" and "Details to keep" sections are the owner's decision this spec carries: (1) every race starts rolling at 150 km/h under "3", "2", "1", "Go!" / "Já!" with the day's goal in large letters; (2) tips that wait for the player, one at a time, each until it is done (steer, nitro, brake), with the keys drawn as keys or the touch controls drawn as they are on the screen; (3) the same tips for an invited player, alone or in a room, and in a room one more for the quick messages; (4) gentler first days: targets of 40, 60, 80, 100, 120, 135 and 150 instead of 60, 75, 90, 105, 120, 135 and 150, nothing changing from day 5 on.

**Why** (from the issue, measured by the owner on v0.32.2): a friend of the owner opened the game for the first time on 2026-12-30 and did not know how to turn, what the goal was, or that the race had begun; they found 60 overtakes too many for a first day and the road empty at first. The two tips are small, last 4 s each and never come back, and a player who came by an invite link sees none; a race alone starts with no count while an online race has one; a car that never slows down makes its first overtake after 9.8 s (median of 40 roads, 11.3 s on the worst) and has made 3 after 15 s, because it starts from a standstill behind vehicles that already drive at 100 to 150 km/h; day 1 asks for 60 overtakes while a near-perfect test driver makes about 84 in the whole day.

**Context** (read in the code of `main` at `a3db76e`; "km/h shown" is m/s × 5, so 150 km/h is 30 m/s and 200 km/h the top speed of 40 m/s):

- The car is created at rest (`createCar`, speed 0, `src/core/car.ts:78-80`) and accelerates from 0 to `TOP_SPEED` 40 m/s in 4.5 s (`car.ts:17-19`); the brake stops it from top speed in 2.5 s (`car.ts:21`). The race's clock runs from race tick 0 (60 ticks a second, a race day of 10 800 ticks).
- Play's handover holds the race at tick 0 during its 250 ms crossfade and 1 000 ms camera move (`src/ui/handover.ts:25-26`, `raceMayTick: false` at `:43` and `:48`), so the first race begins under a still picture of a parked car; Race again goes straight to the race.
- Every race starts with one nitro kept (`NITRO_START`, `src/core/nitro.ts:19`).
- The traffic leaves the start clear (`START_CLEAR` 60 m behind, 56 m ahead, `src/core/traffic.ts:61`) and always fills the middle lane's slot 72 m ahead (`traffic.ts:173-180`); lanes drive at 20 to 22, 23 to 26 and 26 to 30 m/s (100 to 150 km/h); spec 005 FR-002 holds.
- The targets: `DAY_ONE_TARGET` 60, `TARGET_STEP` 15, `TARGET_CAP` 150, `dayTarget` the only place of the rule (`src/core/days.ts:13-25`); spec 041's surplus makes a met day's next `left = max(1, target − surplus)`.
- The tips: `src/ui/tips.ts` shows `controls` on race ticks 0 to 239 and `target` on 240 to 479 (`TIP_TICKS` 240, `tipAt`, `:11-21`), 18 px, texts in `src/ui/text.ts:264-268` and `:417-421`; due when the race is created with no saved best (`src/main.ts:355`, `:377`) and never in an online race (`main.ts:2298`).
- The online start: a wall-clock countdown of `COUNTDOWN_MS` 3 000 ms (`src/net/room.ts:37`, `startAt` at `:316`) during which the cars stand still and input does nothing (spec 013 FR-003), drawn as a large number (`.online-countdown`, `src/style.css:1237`: Barlow Condensed 800 italic, centred at 58 % of the height, so over the road ahead) with no sound; race tick 0 comes at its end. Spec 047's idle count starts at the race's first tick (`createIdle`, `src/core/idle.ts:32-34`; 1 800 idle ticks end the race, `IDLE_OUT_TICKS` at `:29`), and the relay accepts a proxy's `stopped` with no status from `startTick + 1 800` (`room.ts:389-391`). `PROTOCOL_VERSION` is 48 (`src/net/protocol.ts:74`).
- The race of the day's record has a format field and `parseDaily` refuses anything but `v` 1 (`src/save/daily-store.ts:110`, written at `:124`).

**Measured by the study on `main` and on a prototype of the rolling start** (seeds 1 to 40, time zero = race tick 0; the "keep" driver never slows down, picks the lane whose next vehicle is farthest, never brakes and uses no nitro; the "standard" driver is spec 033's with the smart nitro):

| | `main` (standstill) | rolling start | issue |
|---|---|---|---|
| 200 km/h shown, keep driver | 4.50 s (tick 270) on every road | 4.12 s (tick 247) on every road | 4.5 s → 4.1 s |
| first overtake, keep, median | 9.82 s | 6.68 s | 9.8 s → 6.8 s |
| first overtake, keep, worst of the roads with no crash before it | 11.28 s (32 of 40 roads) | 7.57 s (37 of 40) | 11.3 s |
| third overtake, keep, median | 13.24 s | 10.44 s | – |
| overtakes by tick 1 080 (15 s after Go!), keep, median | 4.5 | 6 | – |
| overtakes by tick 900 (15 s after tick 0), keep, median | 3 | 5 | 3 → 6 |
| days completed, standard driver, seeds 1 to 12 | 23 (old targets) | 43 (new targets) | – |

The issue's "3 after 15 s" is `main` counted from tick 0; its "6 of them in the first 15 s" matches the rolling start counted over the 15 s after "Go!" (by tick 1 080), which this spec takes as its measure (see Assumptions). The rolling start alone does not change the standard driver's days (22 against 23); the new targets do.

## Clarifications

### Session 2026-12-31

- Q: Does a tip not yet done come back after a crash removes it? → A: Yes: a crash removes the tip on screen at once, and a tip not yet done comes back once the car has control again, since each tip lasts until it is done (FR-003). (auto-answered by agent)
- Q: What happens to a race of the day's best saved earlier the same day by the previous version, whose ghost starts parked and whose result met day 1's 60? → A: It is dropped once: a record of the old format reads as none, the next try of that date is its first, and the new record is written in the new format. This replaces spec 043's "no migration" edge case for this change only; saved best results are not converted (FR-007). (auto-answered by agent)
- Q: What is "today's online cue" that each number enters and goes with? → A: The online countdown's present look (the large Barlow Condensed number in the warm colour with its dark shadow); no sound plays there today, so the count adds no sound (FR-002). (auto-answered by agent)
- Q: How is "a slower vehicle ahead in the car's path less than 2 s away" measured? → A: As the time the car would take to reach that vehicle's rear at the present closing speed (bumper gap ÷ (car speed − vehicle speed)) under 2 s, for a vehicle ahead whose footprint overlaps the car's width across (FR-004). (auto-answered by agent)
- Q: Does a debug `?day` start at a later sunrise get the rolling start and the count? → A: No: it keeps its start at top speed with no count, so every `?day` address of the agent guide keeps its tick; the count belongs to races that start at race tick 0 with a day's target (FR-001). (auto-answered by agent)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - A first race that explains itself (Priority: P1)

A person opens the game for the first time and presses Play. The picture fades from the title onto a car that is already rolling at 150 km/h; "3", "2", "1" come over the sky with "Day 1: overtake 40" in large letters, and keycaps of ← → (or the joystick, on a phone) ask them to steer. They move one lane; a check shows and the steer tip gives way. At "Go!" the car accelerates and the goal shrinks into the scoreboard. A keycap Space (or the Nitro button) asks for the nitro until they use it; later, closing fast on a slower van in their lane, a keycap ↓ (or the Brake button) asks them to brake until they brake or change lanes. Nothing stops the car and nothing needs dismissing.

**Why this priority**: it is the issue's whole complaint: a new player did not know how to turn, what the goal was, or that the race had begun.

**Independent Test**: empty storage, `?debug=1&seed=<n>`, Play; read `snapshot()` each tick for the car's speed, the count, the goal and the tips while holding keys (or touching) as a new player would.

**Acceptance Scenarios**:

1. **Given** a race started by Play, **When** race ticks 0 to 180 run with no key, **Then** the speedometer shows 150 km/h on every one of them, "3" shows on ticks 0 to 59, "2" on 60 to 119, "1" on 120 to 179 and "Go!" on 180 to 239, and the goal "Day 1: overtake 40" shows from tick 0 until it has shrunk into the scoreboard's place by tick 210; then the car accelerates and shows 200 km/h at tick 247 (4.1 s).
2. **Given** the count under way, **When** the player steers or brakes, **Then** the car steers and brakes as always (braking from 150 km/h, it comes back up to 150 km/h at most while the count lasts); **When** they press the nitro, **Then** nothing happens and the scoreboard still shows the kept nitro after "Go!".
3. **Given** the count under way with no key held or with the brake held from tick 1, **When** ticks 1 to 180 run, **Then** the car touches no vehicle.
4. **Given** a device with no saved best, **When** the race starts, **Then** the steer tip shows from tick 0 with ← → and A D drawn as keycaps (keyboard) or the joystick drawn as on screen on its side (touch), and goes with a check once the car's centre is in another lane than the one it started in.
5. **Given** the steer tip done, **When** "Go!" has come and a nitro is kept with none under way, **Then** the nitro tip shows (keycap Space, or the Nitro button's look) until a press starts a nitro.
6. **Given** no other tip on screen, **When** a slower vehicle ahead overlapping the car's width would be reached in less than 2 s at the present closing speed, **Then** the brake tip shows (keycap ↓ and S, or the Brake button's look) until the brake is pressed or the car's lane changes; it never shows again in that page load.
7. **Given** a tip on screen, **When** the car crashes, **Then** the tip goes at once and, if not done, comes back once the car has control again; **When** the race ends (sunrise missed, busted, given up), **Then** every tip goes.
8. **Given** a device that already has a saved best, **When** a race starts, **Then** the count and the goal show and no tip does.

---

### User Story 2 - An invited player is taught too (Priority: P1)

A friend opens an invite link on their phone, types a nickname and waits in the lobby. When the host presses Start, every car of the room is already rolling at 150 km/h under the same "3", "2", "1", "Go!" and goal; nobody waits once in the lobby and again on the road. Since the phone has no best result, the friend sees the same tips as a player alone, and after the steer and nitro tips one more: the speech bubble button drawn as it is on screen with "Quick messages".

**Why this priority**: the issue names the invited player as the one who sees no tip today; an online race is where most friends meet the game.

**Independent Test**: two pages with empty storage, one creates a room, the other joins by its link; Start, then read each page's count, tips and idle state.

**Acceptance Scenarios**:

1. **Given** a room of 2 or more, **When** the host presses Start, **Then** every page's race is at tick 0 when it receives the start, every car rolls at 150 km/h, and every page shows "3", "2", "1", "Go!" and "Day 1: overtake 40" from the race's own ticks; no wall-clock countdown precedes it.
2. **Given** an online race, **When** no command comes during the count, **Then** the idle count is 0 on ticks 1 to 180 and the first idle tick counted is tick 181; with no command at all the race ends `stopped` at tick 1 980, not 1 800.
3. **Given** a page with no saved best in an online race, **When** the steer and nitro tips are done and no other tip shows, **Then** "Keys 1 to 8: quick messages" (keycaps 1 and 8) shows, or on touch the speech bubble button's look with "Quick messages", until the player sends a quick message; it never shows if a quick message was already sent in that page load.
4. **Given** a player out of the race watching another, **Then** no tip shows.

---

### User Story 3 - Gentler first days (Priority: P1)

A player who meets day 1's 40 overtakes with a few to spare starts day 2 with 60 minus the carried overtakes, day 3 with 80, day 4 with 100; from day 5 the targets are the ones they knew (120, 135, then 150).

**Why this priority**: 60 on day 1 was too many for a first race; the owner approved the new table.

**Independent Test**: unit tests on the day rules, and a race from `?debug=1&seed=<n>` read at each sunrise.

**Acceptance Scenarios**:

1. **Given** a race, **When** each day starts, **Then** the target is 40, 60, 80, 100, 120, 135, 150 and 150 on days 1 to 8.
2. **Given** a met day that carries 1 overtake (spec 041), **When** the sun rises on days 2 to 8, **Then** the overtakes left are 59, 79, 99, 119, 134, 149 and 149.
3. **Given** a race of the day, an online race or Race again, **Then** they use the same table.

---

### User Story 4 - Every race starts the same way (Priority: P2)

Race again, the race of the day and its ghost, and an online race all begin rolling under the count, so a ghost saved today and the player's new try leave the line together.

**Why this priority**: the issue asks that Race again, the race of the day and its ghost all start the same way; a ghost that starts parked would trail all race.

**Independent Test**: play a race of the day to its end, press Race again, and read the ghost's place during the count; load a record of the old format and read `daily.saved`.

**Acceptance Scenarios**:

1. **Given** the result of a race, **When** the player presses Race again, **Then** the new race starts rolling at 150 km/h under the count and goal, with no handover.
2. **Given** a race of the day with a ghost saved by this version, **When** the count runs with the same commands as the saved try, **Then** the ghost and the car are at the same place on every tick of the count.
3. **Given** a race of the day record saved by the previous version on today's date, **When** the game loads, **Then** it reads as none (no ghost, `daily.saved` null), the next try counts as the date's first (0 improvements) and its record is written in the new format.

### Edge Cases

- The player brakes to a near stop during the count: the car comes back up to 150 km/h at the normal rate while the count lasts, and the vehicle behind in its lane cannot reach it before tick 191 (worked from the start clearance and the lane speeds), so nothing hits it during the count; braking after "Go!" is the normal rule.
- A pause or a hidden page during the count or a tip: the race ticks stop, so the numbers, the goal, the check and the tips freeze where they are and go on from there.
- Touch mode turns on during a tip (the page's first finger touch): the tip turns to its touch form on the next frame.
- An achievement earned while a tip is on screen: its notice no longer waits for the tip (a tip can last long now); the tip stands clear of the notice, and where no place is clear of both, the tip is hidden while the notice shows and comes back after it.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001** (the rolling start, in the rules; issue point 1 and "Details to keep"): Every race that starts at race tick 0 with a day's target (Play, Race again, the race of the day, an online race, `?race=1`) MUST create the car at 150 km/h shown (30 m/s) in its usual place, and on the steps to ticks 1 to 180 (the count: 3 s of race ticks) the car's top speed on the road MUST be 150 km/h; from the step to tick 181 the normal rules apply (the car accelerates at today's rate, reaching 200 km/h shown on tick 247). The day's clock runs from tick 0 as today. Steering, the brake, the shoulder and the barrier work as always during the count; a nitro press on ticks 1 to 180 MUST do nothing and keep the tank (it is not remembered for "Go!"). The title drive (no target) and a debug `?day` start at a later sunrise keep their start. The traffic MUST stay as it is (its plan and spec 011's day-one fingerprints bit-identical; spec 005 FR-002 kept), and it MUST be impossible to touch a vehicle during the count without steering into another lane. Everything here MUST be deterministic core logic: a pure function of the seed, the ticks and the commands, with no new field in the race state or the online status (the count follows from the tick and the day's target).
- **FR-002** (the count and the goal on screen; issue point 1, "Transitions", Reduce effects): Over the road's sky or beside the road (FR-008), "3" MUST show on race ticks 0 to 59, "2" on 60 to 119, "1" on 120 to 179 and "Go!" / "Já!" on 180 to 239, each entering over the first 9 ticks of its second and going over its last 9 in the look of today's online countdown (Barlow Condensed 800 italic, warm colour, dark shadow; no sound). From tick 0 the day's goal MUST show in large letters, "Day 1: overtake 40" / "Dia 1: ultrapasse 40" (the race's day and its target), and over ticks 180 to 209 move and shrink into the scoreboard's number place and fade, gone from tick 210; the scoreboard shows from tick 0 as today. Play's crossfade MUST show the car already rolling (the race ticks from Play's press, so the count runs under the crossfade and the camera move), so the picture never jumps from a parked car to a moving one. All of it is timed by the drawn race tick: a pause, a hidden page and the debug `pause()` freeze it and `step()` moves it. With Reduce effects the numbers and the goal appear and go at once (no fade, no move).
- **FR-003** (the tips' common rules; issue points 2 and 3, "Details to keep", design FR-036 in spirit): Tips MUST be due in a race created while the device has no saved best result, alone or online, and never while watching another player. One tip at a time: a tip shows when its rule (FR-004) says, stays until it is done, then shows a check for 30 ticks and gives way to the next. A tip done, or whose action happened before it was due, never shows again in that page load (a page-level set, never saved: saved data unchanged). Each tip MUST draw its controls as the player has them: keycaps on the keyboard, or on touch the joystick (ring and knob, on the joystick's side) or the button as drawn on screen (Nitro, Brake, the speech bubble), on the side the brake setting gives; text at least 18 px and keycaps or drawings at least 28 px high. A crash MUST remove the tip on screen at once; a tip not yet done comes back once the car has control again. The race's end (sunrise missed, busted, given up, left) MUST remove every tip. A tip never takes input, needs no dismissal and never slows or stops the car (no tutorial stage). When tips and the count cannot all be placed clear (FR-008), the count and the goal take the place and the steer tip waits for tick 210. With Reduce effects a tip and its check appear and go at once. An achievement notice MUST no longer wait for a tip (spec 021 FR-004); a tip stands clear of a notice, and where no place is clear of both it is hidden while the notice shows. The due and done rules MUST be pure functions of the race states and commands, unit-tested.
- **FR-004** (the four tips; issue points 2 and 3): **Steer** ("Steer" / "Virar" with ← → and A D, or "Drag to steer" / "Arraste para virar" with the joystick): from tick 0 until the car's centre is nearest another lane's centre than the lane it started in. **Nitro** ("Nitro" with the keycap Space / Espaço, or "Tap for nitro" / "Toque para o nitro" with the Nitro button): from the first tick after "Go!" (tick 180 on) with the steer tip done and a nitro kept with none under way, until a press starts a nitro. **Brake** ("Brake" / "Frear" with ↓ and S, or "Hold to brake" / "Segure para frear" with the Brake button): from the first tick with no other tip on screen at which a vehicle ahead whose footprint overlaps the car's width across, slower than the car, would be reached within 2 s at the present closing speed (bumper gap ÷ (car speed − vehicle speed) < 120 ticks), until the brake is pressed or the car's lane changes. **Quick messages** (online only): "Keys 1 to 8: quick messages" / "Teclas 1 a 8: mensagens rápidas" with keycaps 1 and 8, or on touch the speech bubble button with "Quick messages" / "Mensagens rápidas": once the steer and nitro tips are done and no other tip shows, until a quick message is sent (by key or button, the lobby included). The previous two tips (`tipKeys`, `tipTouch`, `tipTarget`) are removed; the goal replaces the target tip.
- **FR-005** (gentler first days; issue point 4, "Details to keep"): The day's targets MUST be 40, 60, 80, 100, 120, 135 and 150 on days 1 to 7 and 150 on every later day, as one table in the one place of the rule (`days.ts`), used by every race (alone, Race again, the race of the day, online, the online ghosts and the watched race). Spec 041's surplus rule is unchanged: a met day's next day has `left = max(1, target − surplus)`. The debug `?target=<n>` keeps setting day 1's target and shifts every day by `n − 40`, capped at 150 (with `?day=d`, day d's target is n and the others shift with it). Saved results are not converted, and no achievement changes its condition.
- **FR-006** (the online start; issue "Details to keep", design FR-085, spec 013 FR-003, spec 047 FR-002): Start MUST begin the race at once: every page's race tick 0 when it receives the start, every car rolling under the count of FR-001 and FR-002; the room's wall-clock countdown and its drawing are removed, so nobody waits twice; "nobody joins after the start" holds from the press, and a page that sets up late catches up with the room's clock as today. Spec 047's idle count MUST stay 0 on ticks 1 to 180 and count from tick 181 (a command during the count still counts as driving and moves the mark); the relay's earliest `stopped` for a seat with no status becomes the start tick + 180 + 1 800. The race's sounds start at race tick 0. Pages of the previous version MUST NOT race with this one (the protocol version goes from 48 to 49).
- **FR-007** (the race of the day and its ghost; issue "Details to keep"): The race of the day MUST start like every race (FR-001, FR-002, FR-005), its ghost recorded and replayed by race tick as today, so a ghost saved by this version leaves the line with the car. A record saved by the previous version MUST be read as none, once (format 1 refused, format 2 written): that date's next try is its first, with 0 improvements. Saved best results (`dawn-stint.best`) and achievements are not converted.
- **FR-008** (layout, languages and the horizon; issue "Details to keep", constitution VII and VIII): The numbers, the goal, the tips with their check MUST stand inside the safe area, clear of each other, of the road ahead of the car (the bands of `stage.roadAheadBands()`), the car's sweep, the scoreboard, every touch button (brake, nitro, pause or Menu, quick messages), the achievement notice, the horizon line and the sun's and moon's discs (the sky above the horizon line may be used, as specs 038 and 041 do), at 1280 × 720, 844 × 390, 800 × 280, 667 × 331, 390 × 664, 393 × 659, 360 × 640, 412 × 732 and 390 × 844, in English and Portuguese, with the brake on each side; the number at least 40 px and the goal at least 24 px. Every string is in `src/ui/text.ts` in both languages ("3", "2", "1" are numerals in both). No new third-party asset or sound. The debug snapshot MUST expose a `count` block (the number or "Go!" shown, its rect and opacity, the goal's text, rect and px, ticks left) and a `tips` block (the tip shown with its id, form `keys` or `touch`, text, rect, px, check, and the page's done list), so Web QA can check them; no flag forces the tips (empty storage does).

### Key Entities

- **Count** (core, derived): the race's ticks 0 to 180 of a race that starts at tick 0 with a target; the car's road cap of 150 km/h on the steps to ticks 1 to 180; nitro presses dropped; the idle count held at 0.
- **Target table** (core): 40, 60, 80, 100, 120, 135, 150, then 150; day 1's target is the table's first entry or `?target`.
- **Tip** (presentation, pure rules): `steer`, `nitro`, `brake`, `quick`; due, shown, done (with its 30-tick check), hidden by a crash; the page-level done set (never saved).
- **Race of the day record**: format 2; format 1 reads as none.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001** (unit tests, the start): the speed on each tick of the start is 30 m/s (150 km/h shown) on ticks 0 to 180, above 30 m/s from tick 181 with no key, 200 km/h shown from tick 247 (4.1 s; tick 270, 4.5 s, on `main`); braking during the count slows the car and it never exceeds 30 m/s before tick 181; a nitro press on ticks 1 to 180 leaves the kept count at 1; with no key and with the brake held from tick 1 no vehicle is touched on ticks 1 to 180 on seeds 1 to 100; a `?day=2` start and the title drive are unchanged.
- **SC-002** (unit tests, the targets): the targets of days 1 to 8 are 40, 60, 80, 100, 120, 135, 150, 150; with 1 overtake carried at each sunrise the overtakes left on days 2 to 8 are 59, 79, 99, 119, 134, 149, 149; `?target=1` gives 1, 21, 41, 61, 81, 96, 111, 111.
- **SC-003** (unit tests, the tips): for keys and for touch, alone and in a room, with a device that has a saved best and one that has not, the tests decide on which tick each tip shows and goes (steer from tick 0 to its lane change; nitro from tick 180 with steering done; brake on the first 2 s closing with no other tip; quick messages online after steer and nitro), that a done tip never comes back in the page, that a crash hides a tip until control returns, that the race's end removes it, and that a device with a best sees none; the online idle count is 0 through tick 180 and a race with no command ends `stopped` at tick 1 980; a race of the day record of format 1 reads as none.
- **SC-004** (balance, by-hand test, numbers in the build PR): on 40 roads (seeds 1 to 40) the keep driver reaches 200 km/h shown at 4.1 s on every road, makes its first overtake at a median of 6.8 s or less (9.8 s on `main`) and under 8 s on every road where it does not crash before it (11.3 s on `main`, 7.57 s in the prototype), and has made a median of at least 6 overtakes by tick 1 080, 15 s after "Go!" (3 by 15 s on `main`); the PR also reports the third overtake's median and, with the standard driver on seeds 1 to 12 or more, the days completed on `main` and on the build (the study: 23 and 43).
- **SC-005** (layout): a unit test over the nine sizes, both languages and both brake sides finds every placed number, goal, tip and check inside the safe area and overlapping none of the rectangles FR-008 names, on the frames of the count, the goal's shrink and each tip.
- **SC-006** (Web QA, real time, not only `step()`): as a new player (empty storage) on the production build at 1280 × 720 with the keyboard and at 390 × 664 and 360 × 640 by touch, Web QA plays the first race (count, goal, steer, nitro and brake tips, each done once), Race again (count and goal, no tip), the race of the day against its ghost (both leave the line together) and an online race joined by an invite link from a second page with empty storage (one count on every page, the tips and the quick messages tip), with screenshots and console output, and finds the horizon on screen and the road ahead, the scoreboard and the touch buttons uncovered.

## Assumptions

- The owner approved the four points and their numbers on 2026-12-30 in the issue. They change these decisions of `docs/game-design.md`, which the build PR updates: FR-036 (kept in spirit: no tutorial stage, no text to dismiss, nothing stops the car; the "two short tips for a few seconds" become tips that wait), FR-085 and section 8's and 9's "3 s countdown" (now the race's own rolling count, still 3 s and everyone together), section 8's "Day 1 target 60" and "+15 per day, up to 150" (the new table), User Story 1 scenario 1 (the car no longer starts standing still), User Story 4 scenarios 3 and 7 and User Story 10's text and scenario 5. Nothing else in the design is contradicted.
- The count is the race's first 180 ticks; the cap applies on the steps to ticks 1 to 180, so the car shows 150 km/h on ticks 0 to 180 and 200 km/h on tick 247 (the prototype measured 4.12 s, the issue's 4.1 s). "Go!" shows for 60 ticks from tick 180; the goal shrinks over the 30 ticks after it.
- The count belongs to races that start at race tick 0 with a target; a debug `?day` start keeps its top-speed start with no count, so the agent guide's `?day` addresses keep their ticks (their day 2+ targets change).
- The present traffic placement already meets "nothing can be hit during the count without steering into it" (ahead: at least 66.8 m bumper gap closing at most 7 m/s for 3 s, measured least 46.8 m left; behind: no lane faster than 30 m/s, and with full braking from tick 1 the middle lane's vehicle behind reaches the car at tick 191 at the earliest), so the traffic plan is not changed.
- "Today's online cue" is the online countdown's look; there is no sound there today and none is added.
- A crash removes the tip on screen; a tip not yet done returns once control is back, since each tip lasts until it is done.
- The steer tip is done when the car's centre is nearest another lane's centre than its start lane, however it got there (the issue: "until the car has moved one lane to a side").
- "A full tank" is a kept nitro (every race starts with one); the nitro tip waits for "Go!", since a press does nothing during the count.
- The brake tip's "less than 2 s away" is the time to reach the vehicle at the present closing speed, for a vehicle ahead overlapping the car's width; a 2 s headway at 200 km/h would fire almost always. It comes only when no other tip shows, so a vehicle met while the steer tip shows does not trigger it.
- The quick messages tip follows the steer and nitro tips and does not wait for the brake tip, which may never trigger; a quick message sent in the lobby of that page load counts as done.
- The tips are due while the device has no saved best, as today; online races no longer turn them off. The done set lives in the page and is never saved; the constitution's saved data is unchanged.
- An achievement notice no longer waits for a tip (spec 021 FR-004), since tips can now last a long time; the two stand clear of each other.
- The online race starts at the press (every page's tick 0 on receiving the start); the protocol version rises to 49 so pages of the previous version, with the old start and targets, cannot race with this one.
- A race of the day saved earlier the same day by the previous version is dropped once (format 1 read as none, format 2 written); this replaces spec 043's "no migration" edge case for this change only. Saved best results are not converted.
- The "6 in the first 15 s" of the issue is measured by tick 1 080 (15 s after "Go!"), where the prototype's median is 6; counted from tick 0 it is 5. The "worst 11.3 s" is `main`'s worst over the roads where the keep driver does not crash before its first overtake.
- The tip texts and the goal's words proposed in FR-002 and FR-004 are this spec's; the issue fixes only the goal ("Day 1: overtake 40" / "Dia 1: ultrapasse 40"), "Go!" / "Já!" and "Keys 1 to 8: quick messages".
- The release is a version of its own; nothing waits for it to be published.

## Changes to earlier specs

- **Spec 002** FR-001 and scenario 1 (the car at rest at the start, accelerating from rest): the car starts rolling at 150 km/h; the acceleration rate is unchanged.
- **Spec 003** (Play's handover): the race ticks from Play's press, so the crossfade and the camera move show it rolling.
- **Spec 005** FR-002: kept as written (no vehicle within 50 m ahead, one between 50 and 120 m, nothing from behind in 10 s without braking).
- **Spec 007** FR-001 (targets 60, 75, 90, 105, 120, 135, 150): the new table; FR-004 and FR-007 and research R5 (the two tips of 4 s each, at three sizes): replaced by FR-003, FR-004 and FR-008.
- **Spec 013 (12a)** FR-003 and FR-006, scenario 4 and its sounds assumption (the 3 s wall-clock countdown with the car still and input doing nothing, the race time from its end), and **spec 014 (12b)**'s countdown that takes every page off the standings: replaced by the race's own count from the press (FR-006). **Specs 016 and 019** edge cases on sounds "after the countdown": the sounds start at race tick 0.
- **Spec 015** (quick messages): unchanged, except that a sent message completes the quick messages tip.
- **Spec 021** FR-004: a notice no longer waits for a first-race tip.
- **Spec 033** FR-002: a nitro press also does nothing during the count.
- **Spec 038 and spec 044** (the upright and sideways phone sizes, spec 044 FR-005's first tip beside the touch column): the tips, the count and the goal follow FR-008 at the nine sizes.
- **Spec 041** (surplus): its rule is unchanged; its examples on days 1 to 8 change with the targets (day 2 is 60 − surplus, not 75 − surplus).
- **Spec 043** FR-003's ghost and the edge case "no migration": a format 1 record is dropped once (FR-007); "Race again" of a race of the day starts with the count.
- **Spec 047** FR-002 ("the count is 0 at the race's start, its first tick, after the countdown"): the idle ticks are counted from tick 181, after "Go!", and the relay's earliest `stopped` moves by 180 ticks.
- **Spec 048**: its steering is what the steer tip teaches (a quick tap moves the car a little, a held key crosses a lane); unchanged.

## Build PR requirements

- Unit tests of SC-001 to SC-003 and SC-005; the by-hand balance test of SC-004 with its table in the PR description; Web QA of SC-006.
- Every day-1 address the agent guide pins (for example seed 3's first crash, the police, getaway, achievement, close-pass, carry-over and race of the day addresses) re-measured on the build and updated; `?day` addresses keep their ticks.
- `docs/game-design.md` (FR-036, FR-085, User Stories 1, 4 and 10, sections 8 and 9), the README (the start, the tips, the "75 − 22" example) and the agent guide updated in the same PR.

## Later

- An old tab of the previous version still open in a room after the release (refused by the protocol version, nothing more).
- The tips' look on a screen narrower than 360 px or a window resized during a tip.
- A player who reloads the page in the middle of the count of an online race (the race catches up as any reload does today).
