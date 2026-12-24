# Research: Nitro

## R1. The boost's numbers

- Decision: limit 56 m/s on the road for ticks `start ≤ t < start + 180`; gain 16 m/s² (0.267 m/s per tick) while boosted on the road; after the 3 s the cap is 40 and `stepCar`'s existing branch for a speed above the cap slows it at `OFFROAD_DECELERATION` (8.67 m/s²).
- Rationale: from 40 m/s the car reaches 56 after 60 ticks (59 steps past the press tick's own), inside SC-002's 61; the return is ⌈16 / 0.1444⌉ = 111 ticks, inside 115. Reusing the off-road slowing for the return is the spec's wording ("the rate at which the car loses speed above the shoulder's limit today") and needs no new branch.
- Alternatives: a separate return rate (rejected: a new number for nothing); a boost that also lifts the shoulder's cap (rejected: FR-001).
- The steering's yaw keeps today's formula (`speed / TOP_SPEED`), so at 56 m/s the yaw rate is 1.4 times; the angle limit `STEER_ANGLE_MAX` holds. FR-001: steering keeps today's rules at every speed. The review measured the sharpest 200 m curve at 0.28 rad/s against the 0.73 rad/s available.

## R2. Where the nitro sits in the tick

- Decision: D4's order. The press is read from the effective command (no press without control); the brake from the effective command too (a crash already ended any nitro). A busted tick returns before the pickup. The end of the race sets `end` to the tick.
- Rationale: FR-001's ends, the edge cases ("a canister taken on the same tick as a crash is still collected; on a busted tick nothing is collected"), and the sunrise carry-over (a nitro under way at a met sunrise goes on).
- Alternatives: reading the press from the raw command (rejected: FR-002 asks for control).

## R3. The command's new field

- Decision: `nitro?: boolean`, true only on the tick after a fresh press. The keyboard keeps a `pending` flag set by a non-repeat `keydown` of `Space` and cleared by `command()`; `release()` clears it; `Space` is `preventDefault`-ed so the page never scrolls. Touch sets `pending` on a finger `down` in `nitroRect` and holds that finger like the brake's, so a second press needs a new finger landing. `mergeCommands` ORs the two.
- Rationale: the spec's "a held key's repeats counting for nothing"; one press, one nitro; the core stays edge-free, and a command is still a small plain value for online play.
- Alternatives: a held flag with edge detection in the core (rejected: the core would need the previous command's nitro, and `lastCommand` during a crash is the raw one).

## R4. The canisters and the pickup

- Decision: D5 and D6. The hash is `trapHash`'s mix with its own salt and `k` mixed in. The swept box uses the car's footprint (`startCarPlace(ROAD_LAYOUT)`, as `touchesOfficer`) from `min/max` of the previous and the final distance and offset.
- Rationale: at 56 m/s the car moves 0.93 m per tick, more than the canister's 0.8 m, so a point test could skip one; the union box is exact along the road and generous by at most a tick's sideways drift (≤ 0.13 m) across. The previous-to-final box follows the review's note: a car pushed back by a contact never collects ahead of where it stays.
- `lastTaken` is enough: canisters are ≥ 300 m apart, the car never moves backwards, and the snapshot and the drawing list canisters from 20 m behind only.
- Alternatives: a list of taken ids (rejected: grows with the race, and the away state is capped at 8 KiB).

## R5. A "slightly wider" view that keeps the horizon

- Decision: move the camera back along its fixed orientation, by up to +10 % of its distance (+5 % with Reduce effects), and let `frameFor` solve the field of view as it already does, so the horizon stays at `HORIZON_SHARE` (17.5 %) of the height.
- Measured with `frameFor`: widening the field of view instead would move the horizon down by about 15 px per +2° at 390 × 844 (147.7 px at the normal view, 177.3 at +4°), under interface placed from `horizonY` (the online rows, the quick choice, the award and fine notices, the sign labels), which would then sit over the horizon line (constitution VIII). Pulling back by 10 % shows about 10 % more of the scene around the car (the car draws about 9 % smaller), the field of view falls from 42.16° to 40.15° at 1280 × 720 (35.77° to 33.88° at 390 × 844), and the horizon line does not move.
- The share follows the drawn car's speed (`clamp((speed − 40) / 16, 0, 1)`), which eases in over the gain (about 1 s) and out over the return (about 1.85 s) with no clock.
- The car's sweep is measured from the normal frame and cached at every resize, so the scoreboard and the buttons laid out from it keep their places; the car drawn smaller stays inside it.

## R6. The achievements' windows

- Full send: the tracking keeps `burst` (the press tick and its passes so far) or null. On a tick: a new press replaces any burst (the new one opens on its tick); then the tick's passes are added to an open burst; it is earned when the passes reach 5; then it closes if the nitro was ended early (`end − start < 180` and `t ≥ end`) or `t ≥ end` and `speedShown(car.speed) ≤ 200`.
- Pure engine: `pureOpen` true at a sunrise the tracking saw (as `clean`), false once a press is used that day; earned with `met` (the same expression as `beforeSunset`'s), so on the sunrise tick it counts for the day that ends.
- Turbo getaway: `turbo` holds the start tick of the pursuit a press was used in; earned when `getaway` (spec 027's) and `turbo === pursuit.start`.
- Say cheese: like `trapsCounted`, the traps passed on the tick with `speedShown > 250`, never on a bust's tick.
- A press is detected as `after.nitro.start === after.tick` (a press always sets `start` to its tick).

## R7. Online bounds

- `reachAt(tick) = NITRO_SPEED × tick / 60 + AWAY_DISTANCE_SLACK`: a car at 56 m/s from the start, a loose bound since a nitro lasts 3 s, but simple and never wrong. `report` (standings) already clamps with `reachAt`. The traps' `shown` cap becomes `speedShown(NITRO_SPEED)` = 280. `MAX_AWAY_SPEED` (60) already covers 56.
- The relay's `room-object.ts` parses with `parseClient` from `protocol.ts`: a deploy of the relay is part of the release (constitution IV's production gate), as for every protocol change.
- Ghost flames from the status's speed: outside a nitro the speed is capped at exactly 40 m/s and rounded to 2 places, so `> 40` is exact.

## R8. The buttons' places at 390 × 844 and 844 × 390

Measured on `main`'s production build with `?debug=1&race=1` (`view.carSweep`, `scoreboard.rect`, `touch.brake`): the sweep is the same for all three cars (it is built from the rules' footprint, `CAR_SIZE`), so "every car's sweep" is one box.

| Viewport | Sweep (left, top, right, bottom) | Scoreboard | Brake (left side) | Horizon |
|---|---|---|---|---|
| 390 × 844 | 53, 430, 387, 598 | 134–305 × 604–718 | 16, 740, 88 px | 148 |
| 844 × 390 | 345, 200, 526, 291 | far corner | 16, 286, 88 px | 68 |
| 360 × 640 | 68, 327, 331, 459 | 113–285 × 465–579 | 16, 536 | 112 |
| 320 × 568 | 61, 290, 294, 408 | 136–308 × 442–556 | 16, 464 | 99 |

- Nitro button: 64 px, centred over the brake (x 28–92 on the left at 390 × 844), 12 px above it (y 664–728).
- Pause / messages at (a): 48 px centred on the nitro, 8 px above it: y 608–656, clear of the sweep's bottom (598.x) by `SWEEP_MARGIN` 6 at 390 × 844; at 844 × 390, y 154–202, clear of everything.
- The Menu button online: `menuButtonLayout` tries 12 px above the messages button first, then the rule with the messages button avoided, which now goes up the column (c).
- 360 × 640 and 320 × 568: (a) meets the sweep; (b) meets the joystick's overhang; (c) climbs the column above the sweep's top, under the horizon. These sizes are not in the spec's tests; the result is reported in the PR.

## R9. Balance

- The spec's standard driver is written in the test helper: keeps a lane; moves to the adjacent lane with at least 10 m more clear road; steers to the lane's centre like the autopilot; brakes when the gap ahead falls under 2 m + 0.6 s of closing speed; goes for a canister in its lane or the next one when that lane is clear. "Once" presses whenever a nitro is kept; "smart" with at least 120 m clear ahead. Days 1 to 5, each from its sunrise with the target set to 1 (so no day ends the run), 200 seeds.
- The table (mean overtakes per day, crashes, nitros used, canisters taken) goes in the PR with before/after; the target changes only if some day's mean with nitro exceeds the mean without by 5 % or more, by SC-004's rule.

## R10. The nitro sound

- Issue #144 has no comment with the owner's pick when the plan starts. Asked through the coordinator on 2026-12-23; the coordinator is having three code-made candidates rendered and will send the chosen recipe. The sound is slice 2's last task; nothing else waits for it.
- Decision: the owner picked A, Turbo whoosh, on 2026-12-23 (issue #144). `src/audio/nitro-sound.ts` renders its recipe exactly (4 s, noise seed 1441, the band-pass whoosh, the air, the whistle, the envelope and the pssh, normalized to 0.8); `race-audio.ts` plays it once per press at the recipe's level 0.55 into the master gain (so it follows the volume and the mute), and an early end (a crash, the brake, a bust, the race's end) fades it out within 0.25 s.

## R11. Balance measured on the build

The real core with 8 canisters per road day (the owner's decision of 2026-12-23 on #144; the first measure, with 4, had a largest gain of 3.0 %), 200 seeds, each of days 1 to 5 from its sunrise with the target set to 1, the standard driver of `tests/balance/nitro-balance.test.ts` (means per day run; busted is runs out of 200). The largest gain is 4.1 % (day 5), under SC-004's 5 %, so the target does not change.

| Day | Overtakes, no nitro | Once | Smart | Gain, best (%) | Crashes no / once / smart | Nitros used once / smart | Canisters once / smart | Busted no / once / smart |
|---|---|---|---|---|---|---|---|---|
| 1 | 73.0 | 72.7 | 74.2 | 1.6 | 0.8 / 1.8 / 1.2 | 3.3 / 2.9 | 2.3 / 2.2 | 0 / 7 / 3 |
| 2 | 69.7 | 70.1 | 70.3 | 0.8 | 1.6 / 2.8 / 1.9 | 3.4 / 2.5 | 2.4 / 2.1 | 3 / 3 / 1 |
| 3 | 63.8 | 62.2 | 64.5 | 1.2 | 1.9 / 2.9 / 2.3 | 3.1 / 2.1 | 2.1 / 1.8 | 1 / 11 / 3 |
| 4 | 56.6 | 56.4 | 57.4 | 1.5 | 2.3 / 3.0 / 2.6 | 2.9 / 1.7 | 1.9 / 1.6 | 1 / 4 / 3 |
| 5 | 50.0 | 52.1 | 51.4 | 4.1 | 2.5 / 3.1 / 2.7 | 2.7 / 1.1 | 1.7 / 1.3 | 13 / 12 / 13 |
