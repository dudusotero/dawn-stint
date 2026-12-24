# Research: Controlled radar stretch and the radar's nitro

No `NEEDS CLARIFICATION` remained after the spec's clarifications; these are the points the plan settled by reading `main` at `859f915` and the Code Reviewer's review of the spec (PR #160).

## R1. Where the stretch lives

- **Decision**: `RaceState.police.stretch` (`{ roadDay, top }` or null), and `top` plus `reward` on `TrapPass`.
- **Rationale**: a hidden page's car is stepped by the other pages and checked by the relay from its `RaceState` alone (`isAwayState`, `awayRace`); state kept beside the race would let an away car fine differently from its own page (spec FR-004, Assumptions).
- **Alternatives considered**: deriving the stretch from the car's past readings (not in the state, so impossible online); a count of over ticks (the top alone decides the fine and the notice's speed).

## R2. Reading every tick of the stretch

- **Decision**: the stretch opens on the first tick whose car centre after the tick is at or beyond `place − 100`, and is read on every tick through the line tick (`to > place`); `shown = speedShown(car.speed)` after the tick, the reading the fine already used.
- **Rationale**: at the nitro's 56 m/s a tick moves 0.93 m, so no part of the 100 m is skipped; the reading is the speedometer's own integer, so the row, the notice and the rule always agree.
- **Alternatives considered**: reading the speed before the tick (would differ from the speedometer the player reads); opening on the start place strictly passed (one tick later, no gain).

## R3. Order inside `stepRace` and single-tick cases

- **Decision**: keep `fineTraps`' place (after the contact, the busts, the canister pickup and the day's count, before the sunrise).
- **Rationale**: busts return before it (FR-003), a canister on the line tick fills first (edge case), and every existing pinned tick stays. The review noted two 1-in-10 800 cases (a line on the sunrise tick reads the ending day's `met`; a missed sunrise on the line tick records the pass): they act as the fine does today and stay untested (constitution VI).
- **Alternatives considered**: moving the line after the sunrise (changes the met rule of spec 026 for one tick, and the order of existing tests).

## R4. The achievements' source

- **Decision**: `trackTick` reads the `lastPass` recorded on the tick (a new object with `tick === after.tick`).
- **Rationale**: the core records exactly one pass per trap on its line tick with the top, the line reading and the reward; re-deriving passes from distances (today's `trapsCounted`) would duplicate the rule. Seed 16's day-2 test (spec 027) becomes fined: its stretch top is 200 after entering at top speed (review note).
- **Alternatives considered**: counting rewarded nitros from `nitro.count` changes (cannot tell a canister from a radar).

## R5. Showing and hearing the reward

- **Decision**: a 30-tick fill of the new tank (`REWARD_FILL_TICKS`, at once with Reduce effects) from `lastPass.tick`, and a `radarNitro` event played with `sound.canister`, counted on its own.
- **Rationale**: FR-002 asks for the fill; the pickup's cue follows `lastTaken`, which a radar nitro leaves unchanged, so the cue needs its own event (review note), and FR-008 asks for its own count.
- **Alternatives considered**: filling at once like a pickup (simpler, but contradicts FR-002's MUST).

## R6. The road mark

- **Decision**: a flat band of 12 red and white blocks, 1.2 m along, across the three lanes at the stretch's start, using the trap sign's existing lit material (vertex colours, night light floor, no snow tint, fog like the lane lines).
- **Rationale**: one mesh made at load, nothing compiled anew; flat on the road at 0.07 m, so it never rises toward the horizon; red and white is the palette's `player1` and `paper`, already the sign's.
- **Alternatives considered**: a painted texture (needs an asset or a canvas texture); a gantry over the road (would rise into the view).

## R7. Balance without the old code

- **Decision**: run each behaviour once on the new rules with nitro presses off, and compute the old rule's fine on the same run from the line reading (`lastPass.shown > 120` on a day not met, capped at the target like the real fine).
- **Rationale**: fines change only the overtakes left, never the drive, and an unused rewarded nitro does not change it either, so the drive is the same under both rules; the old fine is a pure function of the line reading and the day.
- **Alternatives considered**: keeping the old `fineTraps` in the code for the test (dead code in `src/core/`).
