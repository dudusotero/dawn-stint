# Feature Specification: Quick-tap steering and a softer shoulder

**Feature Branch**: `048-quick-tap-steering`

**Created**: 2026-12-30

**Status**: Draft

**Input**: GitHub issue #209, "Steering that answers a quick tap, and a shoulder that punishes less". Its "What the owner approved (2026-12-30)" section is the decision this spec carries: (1) a key answers at once, starting at 6 of the 15 steps and growing 3 a tick; (2) the car turns at 45° per second at top speed instead of 30°, never less than 60% of that rate while it moves slowly, the largest angle to the road staying 8°; (3) on release it turns back to the road's direction at 45° per second, never faster on snow than on a dry road; (4) the shoulder slows the car to 50% of the top speed instead of 35%, over the same 3 s, and the barrier keeps its rule.

**Context** (read in the code of `main` at `1054e47`): `src/input/keyboard.ts`'s `nextSteer` gives a fresh press ±1 and adds 1 per tick up to `STEER_MAX` (15), so a key is full only on its 15th tick, starting again from 1 at each press. `src/core/car.ts` turns the heading at `YAW_RATE_MAX` (30°/s) × steering/15 × `steerShare(cover)` × speed/`TOP_SPEED` (40 m/s, shown as 200 km/h), clamped at `STEER_ANGLE_MAX` (8°) to the road; on release the car takes the road's direction in one tick on a dry road, and under a snow cover `c` turns to it at `SLIDE_RATE` (16°/s) ÷ `c` (specs 009 and 018). `SHOULDER_SPEED_SHARE` is 0.35 and `OFFROAD_DECELERATION` is derived from it (top speed to the shoulder's floor in 3 s, 8.67 m/s²), used by both the shoulder and the barrier (`BARRIER_SPEED_SHARE` 0.2). The joystick (`src/ui/touch-layout.ts` `steerFor`) gives a proportional steering with no ramp and never goes through `nextSteer`; the title drive's driver (`src/core/autopilot.ts`) inverts the turn rate with `YAW_RATE_MAX` × speed/`TOP_SPEED`.

**Measured by the owner on v0.32.2 and on the issue's prototype, at 200 km/h** (copied unchanged from the issue):

| | v0.32.2 | Prototype |
|---|---|---|
| Sideways move after a 100 ms tap of a key | 2 cm | 21 cm |
| After a 200 ms tap | 14 cm | 1.0 m |
| Changing one lane (3.5 m) with the key held | 0.87 s | 0.73 s |
| Sideways move after a 100 ms flick of the joystick, on a phone | about 20 cm | about 50 cm |
| Largest turn of the car in one frame, when the key is released | 8.3° | 0.8° |
| Speed after 1, 2 and 3 s on the shoulder (km/h) | 157, 113, 70 | 167, 133, 100 |
| From the barrier back to the road, and to 200 km/h | 1.5 s, 4.4 s | 1.1 s, 3.6 s |

The "sideways move" of a tap is the car's change of offset from the press until its heading is back to the road's, on a straight dry road at 40 m/s (the study reproduced the 2 cm, 14 cm, 21 cm and 1.0 m rows by hand from the rules with this reading). The joystick row is a measurement of a real finger on a phone ("about").

## Clarifications

### Session 2026-12-30

- Q: Does the quick start of a key apply to the joystick too? → A: No. The ramp is the keyboard's only (`nextSteer`); the joystick stays proportional and immediate as spec 006 set it, and gains only from the faster turn and the smooth release, as the issue says (FR-001). (auto-answered by agent)
- Q: Does the snow keep halving the steering, now from 45°/s? → A: Yes: the snow's share of the turn rate (`SNOW_STEER_SHARE` 0.5, spread by the cover as spec 018 does) is unchanged, so full snow turns at 22.5°/s at top speed instead of 15°/s; the snow's release keeps its 16°/s ÷ cover, capped by the dry release rate (FR-002, FR-003). (auto-answered by agent)
- Q: Does the low-speed floor apply at a standstill? → A: No. It applies while the car moves (speed above 0); a car at rest neither turns nor moves sideways, as spec 002 FR-002 says (FR-002). (auto-answered by agent)
- Q: Does the barrier's slowing change, since it shares the shoulder's rate? → A: The barrier keeps its floor of 20% of the top speed, its hard limit and its turn parallel to the road. The off-road slowing stays one rate for the shoulder and the barrier, derived from the shoulder's floor and the 3 s, as today; it becomes 6.67 m/s² (was 8.67), which the issue's prototype also does and its barrier row measures (FR-004). (auto-answered by agent)
- Q: Does the turn rate keep growing above the top speed during a nitro? → A: Yes, in proportion to the speed as today: at 280 km/h shown (56 m/s) full steering turns at 63°/s (was 42°/s); the 8° limit and the release rate do not change with speed (FR-002). (auto-answered by agent)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - A quick tap moves the car (Priority: P1)

At 200 km/h the player taps the right arrow for a tenth of a second to slip past a van's corner. The car moves about a fifth of a metre to the right, enough to see and to use, and then runs straight on. Held for a fifth of a second, it moves about a metre. Held down, it crosses a lane in under three quarters of a second.

**Why this priority**: the stiffness of a short tap is the first complaint of the issue; a tap that hardly moves the car makes dodging feel unfair.

**Independent Test**: on a straight dry road at top speed, a tap of 6 ticks and one of 12 ticks, and a key held across one lane, measured from the race state (headless, `?debug=1&seed=<n>`, or a unit test).

**Acceptance Scenarios**:

1. **Given** the car at top speed on a straight dry road with no key held, **When** the player presses right and holds it, **Then** the race's input steering reads 6, 9, 12 and 15 on the first four ticks and 15 after them (`snapshot().race.input.steer`, with `step(1)` between reads); left gives the same values negative.
2. **Given** the same car, **When** a key is held for 6 ticks and released, **Then** the car moves 21 cm (± 1 cm) sideways until its heading is the road's again; for 12 ticks, 1.0 m (± 0.05 m).
3. **Given** the same car in the middle of a lane, **When** a key is held, **Then** its centre reaches the next lane's centre (3.5 m across) in 0.73 s (± 1 tick).
4. **Given** a key held to one side, **When** the player switches to the other key or releases and presses again, **Then** the steering starts again at 6 on that press.

---

### User Story 2 - The car straightens smoothly (Priority: P1)

The player lets go of the key. Instead of snapping to the road's direction in one frame, the car turns back to it over a fraction of a second, so a short tap is not cancelled and nothing jerks on screen. On snow it slides back as it does today, never quicker than on a dry road.

**Why this priority**: the snap on release is the second named cause; it cancels the tap and looks like a jerk.

**Independent Test**: release after a full turn and read the angle to the road on every tick; repeat under a partial and a full snow cover.

**Acceptance Scenarios**:

1. **Given** the car at 8° to the road on a dry road, **When** the key is released, **Then** the angle to the road falls by 0.75° per tick (45°/s) to 0 within 11 ticks and stays 0 with no key held (`race.car.angleToRoadDeg`), and the car is not pulled back to the centre.
2. **Given** a full snow cover, **When** the key is released, **Then** the car turns to the road's direction at 16°/s as today; **Given** a cover of 0.25, **Then** at 45°/s, not at the 64°/s of 16 ÷ 0.25.
3. **Given** a release under way, **When** the player presses a key again, **Then** the steering starts from the angle the car has on that tick.
4. **Given** the race drawn at 60 frames per second, **When** a key is released after a full turn, **Then** the drawn car turns by at most 0.8° from one frame to the next.

---

### User Story 3 - The shoulder costs less (Priority: P1)

A curve throws the car onto the shoulder. The speed falls, but slower and less deep than before: about 167, 133 and 100 km/h after 1, 2 and 3 s instead of 157, 113 and 70, and the car finds the road again sooner with the quicker steering, so the next overtakes are still within reach.

**Why this priority**: the collapse of speed on the shoulder is what makes a mistake end the player's chances; the owner approved the 50% floor.

**Independent Test**: put the car on the shoulder at top speed with no key and read the speedometer each second; scrape the barrier and steer back.

**Acceptance Scenarios**:

1. **Given** the car at 200 km/h shown whose centre has just passed the edge line, **When** it stays on the shoulder, **Then** the speedometer shows 167, 133 and 100 km/h (± 1) after 1, 2 and 3 s and stays at 100 km/h.
2. **Given** the car scraping the barrier at the barrier's floor (40 km/h shown), **When** the player steers back with a key held, **Then** the car's centre is back on the road within 1.1 s (± 0.1 s) and the speedometer shows 200 km/h within 3.6 s (± 0.1 s) of the start of the steering (on `main` the same drive takes about 1.5 s and 4.4 s).
3. **Given** the car on the barrier, **When** it stays there, **Then** the speed falls to 20% of the top speed and no lower, and its side never passes the barrier's inner face, as today.

---

### User Story 4 - The joystick gains too (Priority: P2)

On a phone held upright, the player flicks the joystick for a tenth of a second: the car moves visibly more than before, since it turns faster and straightens smoothly, while the joystick itself stays proportional and immediate.

**Why this priority**: touch is half of the game's players (constitution VII); the change must not break it, and the issue promises it a gain.

**Independent Test**: the same joystick command sequence on the old and the new rules; real touch at 390 × 664 and 360 × 640 with the brake on each side.

**Acceptance Scenarios**:

1. **Given** the joystick held at full steering for 6 ticks at top speed on a straight dry road and then lifted, **When** the car's heading is back to the road's, **Then** it has moved at least twice as far sideways as on `main` with the same commands.
2. **Given** a finger on the joystick, **When** it moves, **Then** the race's steering is the joystick's proportional value on that very tick, with no ramp (`race.input.steer` equals spec 006's `steerFor` of the finger's distance).

### Edge Cases

- A crash brings the car down to 12 m/s (60 km/h shown): once control returns it turns at the low-speed floor, 60% of the rate, not 30%.
- Braking to a standstill: below 120 km/h shown the turn rate stays at 60% of the full rate; at rest the car neither turns nor moves sideways.
- A release in a curve: the car turns to the road's direction at the point of release and keeps it, so it drifts toward the outside of the curve as today, only without the snap.
- A release just as a snow stretch ends: the turn goes on at the lower of 45°/s and 16°/s ÷ the cover of each tick until it is done.
- A nitro: the turn rate grows with the speed as today (63°/s at full steering at 280 km/h shown); the 8° limit and the release rate stay.
- Key repeats while a key is held add nothing beyond the ramp; a page losing focus releases every key, which starts the release turn.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001** (a key answers at once; issue point 1, design FR-002, spec 002 FR-002): On the keyboard, a fresh press of a side (from neither side held, or from the other side) MUST give 6 of the 15 steps of steering on its first tick and 3 more on every following tick it stays held, capped at 15: 6, 9, 12, 15 (full on the fourth tick). Both or neither side held gives 0 on the next tick, and every new press starts again at 6. The joystick MUST stay as spec 006 set it: proportional to the finger's horizontal distance and applied on the tick, with no ramp, and the merge of keys and joystick unchanged (the joystick's steering while one is held, else the keys').
- **FR-002** (the car turns faster; issue point 2, spec 002 FR-002, specs 009 and 018): With steering held, the car's heading MUST change at 45° per second at full steering and top speed (was 30°), in proportion to the steering and to the speed, except that while the car moves (speed above 0) the rate is never less than 60% of the rate at that steering and top speed (27°/s at full steering below 120 km/h shown). At rest the car does not turn. Above the top speed (a nitro) the rate keeps growing with the speed. The snow's share of the rate stays that of specs 009 and 018 (1 on a dry road to 0.5 in full snow, so 22.5°/s at full steering and top speed in full snow). The largest angle to the road that steering builds MUST stay 8°.
- **FR-003** (it straightens smoothly; issue point 3, spec 002 FR-002, specs 009 and 018): When the steering returns to 0, the car MUST turn evenly to the road's direction at the point of release at 45° per second on a dry road (no longer at once), then keep that direction: it is not pulled back to the centre and does not follow a curve by itself. Under a snow cover `c` above 0 the rate MUST be the lower of 45°/s and 16°/s ÷ `c`, so full snow keeps today's 16°/s and no cover turns faster than a dry road. Steering again during the turn starts from the angle of that tick; a crash, a side contact and the barrier end the turn as they end the snow's turn today.
- **FR-004** (the shoulder punishes less; issue point 4, design FR-005 and section 8, spec 002 FR-004): On the shoulder the speed MUST fall evenly from the top speed to 50% of it (100 km/h shown, was 35% and 70 km/h) in 3 s and no lower unless the player brakes, with one off-road slowing rate derived from that floor and those 3 s (6.67 m/s², 0.28% of the top speed per tick, within spec 002's 2%). The barrier MUST keep its rule: a hard limit at its inner face, the car turned parallel to the road when pointing into it, and the speed falling at the same off-road rate to 20% of the top speed, with no instant without control. The owner approved the change of section 8's "speed drops down to 35%" in the issue on 2026-12-30.
- **FR-005** (one named constant per number; issue "Details to keep"): Each tuning number of this spec MUST be one named constant in one place: the key's first step (6) and its step per tick (3) in the keyboard adapter; the full turn rate at top speed (45°/s), the low-speed share (0.6), the dry release rate (45°/s) and the shoulder's share (0.5) in the car's rules; the kept ones stay single constants too (8° largest angle, 0.5 snow share, 16°/s snow release, 20% barrier floor, the 3 s). Everything derived from them (the off-road slowing rate, the title drive's driver, the numbers the debug snapshot reports) MUST be computed from these constants, so that changing one of them changes the behaviour everywhere with no other edit.
- **FR-006** (determinism; constitution III, "One world for every player"): The rules MUST stay in `src/core/`, a function of the seed, the ticks and each tick's input command only, with deterministic arithmetic only (no `Math.sin`, `cos`, `pow`, clock or randomness; lint-enforced) and no dependence on the frame rate or the screen. The car's state MUST keep its fields and its plain data (the release turn uses the existing `slideTo`, now also set on a dry road), the input command keeps its shape, and the online status, the away state and the relay's messages are unchanged, so every page of a room steps the same race from the same commands and the ghosts and replays match.
- **FR-007** (everything that drives keeps moving smoothly; issue "Details to keep"): The title drive's road-following driver MUST steer with the same turn rule (including the low-speed share), so its car keeps to its road as today; the title drive, the arrest scene, the pursuer, the online ghosts, the race of the day's ghost and the camera MUST move without a visible shake of the car or of the camera at any screen rate, also during a nitro. The traffic, the day's targets, the overtake count and the sizes of the cars MUST NOT change.
- **FR-008** (the debug snapshot tells the handling; constitution III): `snapshot().race.weather.handling` MUST report the release as a turn on a dry road too (`release` `turn`) with `turnDegPerSecond` the release's rate in degrees per second at the current cover (45 on a dry road, the lower of 45 and 16 ÷ cover in snow), and `sliding` true while a release turn is under way; `race.input.steer` and `race.car.angleToRoadDeg` keep their meaning. No new player-facing text is added.

### Key Entities

- **Key steering ramp** (keyboard adapter): the steering of the next command from the previous one and the sides held; first step 6, step 3, full 15.
- **Car handling** (core): the turn rate at full steering and top speed, the low-speed share, the dry release rate, the snow's share and release, the largest angle to the road.
- **Off-road slowing** (core): the shoulder's floor (50%), the barrier's floor (20%) and the one slowing rate derived from the shoulder's floor and 3 s.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Unit tests on a straight dry road at 40 m/s reproduce the issue's prototype column: a key tap of 6 ticks moves the car 21 cm (± 1 cm) and one of 12 ticks 1.0 m (± 0.05 m), until its heading is the road's again; a held key crosses one lane (3.5 m) in 0.73 s (± 1 tick); on `main` the same tests give 2 cm, 14 cm and about 0.87 s.
- **SC-002**: After a release from 8° on a dry road the angle to the road changes by at most 0.75° per tick and is 0 within 11 ticks; under a cover of 0.25, 0.5 and 1 the release rate is 45, 32 and 16°/s; drawn at 60 frames per second the car turns at most 0.8° between frames (was 8.3°).
- **SC-003**: On the shoulder from 200 km/h shown the speedometer reads 167, 133 and 100 km/h (± 1) after 1, 2 and 3 s and never less than 100 without the brake; from the barrier's floor (parallel to the road) a key held toward the road from tick 0 brings the car's centre back on the road within 1.1 s and the speedometer to 200 km/h within 3.6 s (± 0.1 s each; about 1.5 s and 4.4 s on `main`); the barrier's floor stays 40 km/h shown.
- **SC-004**: The tests of the rows run on a dry road and on snow, at 60, 200 and 280 km/h shown, with keys and with the joystick; on a straight dry road a 6-tick full joystick flick moves the car at least twice as far as on `main` (on snow, where `main` already releases slowly, the gain is smaller), and the joystick's steering on every tick equals its proportional value.
- **SC-005**: The same seed and the same commands give the same race state, tick by tick, in two runs and on two pages of an online room; tests that pinned a tick of a seeded race are re-pinned on purpose to the new tick, never loosened, and no test of the traffic, the targets or the car's size changes.
- **SC-006** (balance; by-hand test, numbers in the build PR): A by-hand balance test (`STEERING_BALANCE=1`, like `tests/balance/carryover-balance.test.ts`) drives spec 033's standard driver with the smart nitro on at least 6 roads (seeds 1 to 6 or more), whole races from day 1, on `main` and on the build, and the build PR posts per day the overtakes, close passes and crashes, the seconds on the shoulder, and the days completed per race. It reports how much easier the days became and changes no target.

## Assumptions

- The owner approved the four points and their numbers on 2026-12-30 in the issue, including the change of `docs/game-design.md` section 8's shoulder row from 35% to 50%; this spec carries that decision and contradicts no other.
- The owner has not driven the prototype and judges the steering on the release candidate: the release item says what changed and asks whether the car feels right, too light or still stiff. A lighter or heavier car later changes only the FR-005 constants.
- The quick start (6, then +3) is the keyboard's only; the joystick gets the faster turn and the smooth release and nothing else (issue "Details to keep", spec 006).
- The snow keeps its share (half the turn rate in full snow, now 22.5°/s instead of 15°/s) and its release (16°/s ÷ cover), capped by the dry release rate; spec 009's "15° per second" was half of the old dry rate, and half stays the rule.
- The low-speed floor applies while the car moves (speed above 0) and not at rest; above the top speed the rate keeps its proportion to the speed as today.
- The off-road slowing stays one rate for the shoulder and the barrier, derived from the shoulder's floor and 3 s (6.67 m/s² from 8.67); the barrier's floor (20%) and its limit are its rule, unchanged; the prototype's barrier row is measured this way.
- The table's v0.32.2 column equals `main` at `1054e47` for these rules (nothing in steering or the shoulder changed since v0.32.2).
- The "sideways move" of a tap is measured from the press until the heading is back to the road's; the joystick row is a phone measurement, so the unit test checks the ratio (at least twice) rather than the cm.
- The standard driver of the balance is spec 033's (it gives core commands directly, so the key ramp does not enter the balance); the next issue tunes the targets from this report.
- No new player-facing string: nothing to add in English and Portuguese.
- The release is a version of its own; nothing waits for it to be published.

## Build PR requirements

- `docs/game-design.md`: section 8's shoulder row ("speed drops down to 35%" → 50%) and a steering row or note (the key's 6 + 3 a tick, 45°/s with the 60% floor, the 8° angle, the 45°/s release); design FR-002/FR-005 wording if it names the old behaviour.
- `README.md` if it names the steering or the shoulder's numbers.
- The agent guide (`CLAUDE.md`): the car's rules (the release turn on a dry road, `slideTo`), and every debug address it pins that the new handling moves (for example seed 3's first crash at tick 921, the police, trap, close-pass, carry-over and places addresses), re-measured and updated.
- Web QA drives it in real time, not only with `step()`: 1280 × 720 with the keyboard, 390 × 664 and 360 × 640 by touch with the brake on each side, on a dry road, on snow and at night; it watches the car on release frame by frame; and one online race with two pages, where the other car's ghost moves without jumps.
- The SC-006 table in the PR description.

## Later

- An old tab of a previous version still open in a room after the release (pages of different versions in one room).
- A race of the day's ghost recorded before the update on the same date (it replays its track, so it only shows the old handling).
