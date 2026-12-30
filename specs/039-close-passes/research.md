# Research: Close passes charge the nitro

All points were settled from the spec, the reviews of PR #175, the owner's comment on issue #166 and the code of `main` at `934f54e`; nothing was left as NEEDS CLARIFICATION.

## R1. Where the stretch is measured

- Decision: beside spec 005's count, over the same `near` list (`trafficBetween` within `COUNT_WINDOW`, without the police out of the race), after the contact's push; the previous tick's `overtakes.sides` give each vehicle's last wholly side.
- Rationale: an overtake is exactly spec 005's (FR-001); reusing its list and its sides keeps the trap car, the officer and the pursuers out with no new rule.
- Alternatives: tracking inside `updateOvertakes` (would change spec 005's module and its tests for a separate rule); measuring only on the overtake tick (the vehicle is then wholly behind, so the gap across says nothing about the pass).

## R2. The touch

- Decision: `footprintsOverlap(stepped, v)` for every vehicle in an open stretch on every tick of it, the overtake tick included.
- Rationale: `resolveContact` reports only the first vehicle it resolves, and a side push leaves the car 0.3 m clear, which would read as a close pass. The overtake tick is included because a car carried ahead by a faster vehicle ends exactly wholly ahead of it.
- Alternatives: reading `crash.last` (misses protected touches and touches of a second vehicle).

## R3. Order and place in `stepRace`

- Decision: close passes found after the count, charged after the canister pickup and `passTraps`, before the sunrise check.
- Rationale: FR-002 as amended in review; the second review's note asks for "before the sunrise check".

## R4. The board's slot

- Decision: a one-cell grid holding "FULL" / "CHEIO" and the marks; the hidden one keeps its size (`visibility: hidden`).
- Rationale: the board then never re-lays out when the marks give way to "FULL" and is never wider than the reference (two tanks and "FULL"), as long as the marks are narrower than "FULL" (1.7 em against about 2 em).
- Alternatives: swapping `hidden` (the width jumps on every change and needs a re-layout).

## R5. The word's place

- Decision: a pure candidate search beside the car's rear half, passed side first, then the other side, else nothing; boxes read from what is drawn each frame.
- Rationale: FR-004. The car's rect comes from `stage.carRect`, which projects the car's footprint with the camera of the last draw, as the arrest caption does.
- The joystick ring is not avoided: it is not a fixed control (it appears under the thumb, spec 006) and it is translucent.

## R6. The swell's test

- Decision: render the wind and the engine at top speed with `tests/audio/recording.ts` and the fake context, with the swell's levels for the first 9 ticks against none; require at least 1.5 dB and a peak under 1.
- Rationale: SC-001; the second review measured 2.14 to 2.28 dB at 0.5 across the three engines.

## R7. Balance

- Decision: a by-hand Vitest file (`CLOSE_BALANCE=1`) runs two drivers on the core (seeds 1 and 2, days 1 and 2): spec 033's balance driver with late lane changes, and a seeker that steers to pass about 0.3 m from the vehicle it overtakes. It reports close passes, nitros from close passes, overtakes and crashes per day; the table goes in `balance.md`.
- Rationale: SC-004 asks for the real build; the core is what the build runs (deterministic), and the drivers feed it commands exactly as a page does. The table states it was run on the core of the build's commit.
