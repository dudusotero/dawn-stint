# Research: Speed trap polish

All numbers below were measured on `main`'s core at `3a292a6` with a throwaway probe (not committed) that stepped `createRace(seed, { startDay: 2, path })` with `stepRace` and tested the car after each tick against the officer's footprint of FR-003 (`|distance − (trap.place − 4)| < (3.83 + 0.8) / 2` and `|offset + 7| < (1.95 + 0.8) / 2`). They are a starting point for the build, never copied into a test or a release note without being re-measured on the new core (R10).

## R1. Where the officer test sits in `stepRace`

- **Decision**: In `stepRace`, right after `stepCar` and before `resolveContact`, the stepped car (`stepped`, before any contact push) is tested against the officer of every trap within `CONTACT_WINDOW` (`officersBetween`); an overlap on a tick that is not protected (`!isProtected(state.crash, tick)`, the crash state before this tick's contact) ends the race busted on that tick with `car = stepped`, the crash state unchanged, `police.officerHit` set to the trap's road day, and nothing else of the tick (no contact, no count, no fine, no sunrise).
- **Rationale**: FR-006 says the officer wins over that tick's crash, fine and sunrise, like a busting crash; testing the stepped car before the push is the review's note (one car tested, so two builds cannot differ when protection and a sideways push meet). Protection is read from the crash state before this tick, so a crash on this very tick (which comes after) cannot protect the car from the officer.
- **Alternatives**: testing after the contact (the push could move the car off or onto the officer, order-dependent); making the officer a `Vehicle` in `resolveContact` (FR-006: never solid, never a contact).

## R2. The bust's record and the arrest scene's pursuer

- **Decision**: `PoliceState` gains `officerHit: number | null` (the road day of the officer who busted the car, else null). `loop.ts` `stepPolice` on a busted result: when `officerHit` is set and no pursuit is under way (`pursuitUnderWay(pursuit, tick)` false), the scene's pursuer is a new `startPursuer(trapVehicle(trapOf(seed, officerHit)), car, { vehicleId: TRAP_ID + day, start: tick, end: tick })` (kind `trap`, light bar flashing), and `vehicles.ts` hides the parked trap car while it is the pursuer, as spec 028 already does; with a pursuit under way the current pursuer stays. `bustCar` already falls back to `race.car.speed` when no crash is on the bust tick, so the car rolls on from its stepped speed.
- **Rationale**: FR-007; reuses spec 028's trap start and spec 030's `planArrest` unchanged. The trap car stands ahead of the car at an officer bust (its rear 2.1 m before the trap's place, the car's front at most 1.85 m past the officer's centre), which is spec 030's rolling case: the car rolls past and the pursuer waits, then pulls in.
- **Risk to check in the build**: on the shoulder the car's path runs into the parked car; spec 030 D4 holds the car's offset while its next footprint would overlap the pursuer's and D5 moves the pursuer aside. The existing sweep test (`tests/render/arrest.test.ts`, "every bust of seeds 1 to 150 and day-2 seeds 1 to 60 with the brake held from the hit") now meets officer busts (seeds 5, 13, 14, 24, 28, 35, 43, 54 and 60 touch the officer from day 2 with no key) and must pass unchanged; if a scene fails FR-001's 6 to 8 m, the fix is in `planArrest`'s candidates for the `trap` start, not in the core.
- **Alternatives**: a `crash` record for the officer (it is no crash: no shake, no protection, no `crash.last`); the pursuer computed from the result alone without a state field (ambiguous when the race was busted by a pursuit next to a trap).

## R3. The speed read and "Radar: OK"

- **Decision**: `Fine` gains `shown` (the speedometer's reading on the fining tick). `PoliceState` gains `lastPass: TrapPass | null` (`tick`, `roadDay`, `shown`), set by `fineTraps` for every trap passed, fined or not, met day or not. The page shows "Radar: OK" while `lastPass.shown ≤ 120` and its 120 ticks run; the fine notice reads `{lastFine.shown} km/h: +{lastFine.added}`; a pass above the limit on a met day sets `lastPass` only and shows nothing.
- **Rationale**: the notices are drawn from the race state alone (also after `step(n)`, a hidden page and a pause), as spec 026's fine notice is; one more small plain field. `fineTraps` already loops over the traps passed.
- **Alternatives**: deriving the pass in `main.ts` from the loop's `onTick` (misses ticks a page does not draw, and the snapshot would disagree with the core).
- **Note**: on `main` a pass above the limit on an unmet day with the overtakes left already at the target is a fine with `added` 0 (seeds 2, 4, 22, 30, 33 from day 2 with no key). That is spec 026's rule and stays: the notice reads e.g. "125 km/h: +0", the flash and the sound play.

## R4. The away state (online)

- **Decision**: `src/net/protocol.ts`'s police parse accepts the new keys (`officerHit`: null or an integer road day 2 to 1000; `lastPass`: null or `{ tick, roadDay, shown }`; `lastFine.shown`: integer 0 to 250). Nothing is added to the 100-byte status or the relay.
- **Rationale**: the page sends the whole `RaceState` as `away` and parses it exactly (`keysAre`); FR-008 says the status and the relay gain nothing.

## R5. The officer's leap (presentation)

- **Decision**: `src/render/officer.ts`, pure, stepped by the loop on every loop tick of the player's own race and of its arrest scene (the car as the scene draws it once the race has ended, so a bust's leap goes on through the scene and never freezes mid-air; never for a ghost or a watched race): pose `standing`, `leaping` or `clear`. The leap starts on the first tick the car, carried on at its speed and its last tick's across velocity, would overlap the officer's footprint widened by 0.3 m within `LEAP_LOOKAHEAD` ticks (12); it lasts `LEAP_TICKS` (20): the officer's offset goes from −7.0 to beyond the barrier's outer face plus 0.6 m with a smoothstep and a height arc of at most 0.7 m, its facing turned away from the road; then `clear`, standing there until the trap is out of the drawn stretch. A car already overlapping when it comes into view (a page shown again) puts the officer at `clear` at once.
- **Rationale**: FR-007 and the review's note: on the touch tick the footprints overlap by up to one tick of travel, so the leap has to start ahead. A test sweeps the car's speed (1 to 40 m/s), its offset (−5.7 to −7.025) and an across velocity of up to 0.2 m per tick and asserts that the drawn officer and the drawn car never overlap and that the officer is beyond the outer face within 20 ticks of the leap's start.
- **Alternatives**: starting the leap on the touch (drawn overlapping for a tick); the core telling the page (the core must not know a pose).

## R6. The officer, the sign and the flash as drawn

- **Decision**: `src/render/officer-mesh.ts` builds the officer once at load from boxes and cylinders merged into one geometry with vertex colours from the palette (uniform, cap, vest, skin, radar gun), through the shared bent Lambert material, its vest given the car's light floor (spec 008, emissive); one instance is enough (one trap is near the car at a time) and it is reused for every trap. The sign is `src/render/trap-sign-mesh.ts`: a post, a round face of 1.6 m (white disc, red ring), a plate, built once, the top at 2.35 m; "120" and "Radar" are drawn as the DOM label over it (`trap-sign-dom.ts`, now two lines) wherever the face is smaller than 12 px, as spec 026's is. `TRAP_SIGN` in `src/core/scenery.ts` keeps the footprint and its room in the landscape with `height` 2.35, so `overlaps` stays 0 and the Kenney blank sign is no longer drawn for it. The flash is one additive sprite at the radar gun made at load, scaled per draw so its projected square is at most 15 % of the screen and kept clear of the scoreboard's rect and the horizon line, opacity over 12 race ticks from the fining tick (`flashAt(fine, tick)`), hidden with Reduce effects; no light.
- **Rationale**: FR-001, FR-003, FR-004: no asset added, nothing created per frame, the scene keeps 3 lights.
- **Alternatives**: a canvas texture for the sign's text (blurry and below 12 px at 30 m, the review's measure: a 1.6 m face is about 20 px across there).

## R7. The scoreboard's warning

- **Decision**: `radarWarning(seed, carDistance, speed, result)` in `src/ui/radar.ts`, pure: shown while `trap.signPlace ≤ distance < trap.place` for the next trap and the race not ended; `over` when `speedShown(speed) > 120`. The scoreboard (`scoreboard-dom.ts`) gets one more row beside the speed with a mark (an inline SVG triangle with "!" or a check) and the text "Radar 120" at the label's size, coloured with two new palette entries (`radarOver` red, `radarWithin` green), measured inside `scoreboard-layout.ts`'s measure so the board's rect grows and still clears the sweep and the touch buttons.
- **Rationale**: FR-002; the same `speedShown` as the fine, so the two always agree.

## R8. The camera sound

- **Decision**: `src/audio/camera.ts`, pure: `renderCamera()` renders the owner's sample B at `CAMERA_RATE` 44 100 Hz exactly as FR-004 writes it, its noise from the core's seeded RNG (`src/core/rng.ts`, a fixed seed) so every render is identical; `race-audio.ts` decodes `sound.fine` from it as the siren is (`bufferFor(renderCamera(), CAMERA_RATE)`), and the two-note `fine` of `synth.ts` is removed. Level, key, event and cue stay (`CUE_LEVELS.fine` 0.5).
- **Tests**: clicks' onsets at 0.010 s and 0.085 s, the whine's frequency at its start and end (zero crossings) from 0.110 s to 0.660 s, peak 0.7, length 0.7 s, two renders equal.

## R9. Hitting the officer online

- **Decision**: nothing new in `src/net/standings.ts`: a busted result is already reported as `busted` (spec 026 FR-004). One test in `tests/net/` drives a race to an officer bust and checks `endFor` gives `busted` with its day.

## R10. Seeds and addresses: how they are found and checked

The spec's release addresses were measured before the officer existed; the review showed they do not behave as written. The build finds every seed and address with a search over the real new core and checks it in a test, never copied from the spec or this file:

1. After the core lands (T002 to T004, the search itself T005), a short search script in a test helper (`tests/core/trap-seeds.ts`, kept, since tests import it) steps seeds 1 to 150 from `startDay: 2` with three scripts (no key; brake from the sign with hysteresis 100 to 110 km/h; steer right from the sign to offset −6.3) and records the officer touch, the trap pass (tick, shown, added, met, snow cover, fog) and the end.
2. Each address the tests, quickstart and release note use is pinned by a test that replays it and asserts the exact tick, so a later change to the core that moves it fails loudly.
3. Candidates measured on `main` (to be confirmed): officer bust with no key: seed 5 (touch 13 040 at 70 km/h, offset −6.19), seed 24 (13 512, in snow 0.87); above the limit with no key: seed 9 (15 130 at 200 km/h, added 3), seed 38 (13 846 at 200 km/h, in snow 1.0), seed 17 (13 797 at 180 km/h, added 2, snow 0.70); within the limit with the brake script: seed 3 (17 158 at 101 km/h), seed 1 (17 384 at 107 km/h); trap-car pursuit with no officer touch, no key: seed 1 (17 357). A "+10" needs 10 overtakes made on the day, which a car with no key never makes: the build finds it with the autopilot (`autopilot.ts`) or a `?target=` address, or the acceptance test uses a constructed state.
4. Fixtures this feature changes (each car touches the officer first on the new core): `tests/core/achievements-more.test.ts:192` (seed 5, byTheBook at 13 068), `tests/render/pursuer.test.ts` trap rows (seeds 5, 54, 35, 24, 14, 43) and its settle test (seed 5), `tests/render/arrest.test.ts`'s trap row (seed 60 day 2), `tests/core/traps.test.ts`'s shoulder hit at offsets −6.5 and −7.4, and possibly `tests/audio/siren.test.ts:239` and `tests/net/ghost.test.ts:215` (seed 5 day 2). Each gets a new seed or offset from step 1 for which the old behaviour still holds (a trap-car hit needs the car's centre from −4.475 to −5.625 m), and its title says why. CLAUDE.md's debug notes (seed 5's trap count, seed 14's trap-car bust) are updated to the new addresses.
