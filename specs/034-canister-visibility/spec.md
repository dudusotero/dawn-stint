# Feature Specification: Nitro canister larger, floating, with a beam of light

**Feature Branch**: `dudusotero/dawn-stint-151-spec`

**Created**: 2026-12-24

**Status**: Draft

**Input**: GitHub issue #151, "Nitro canister: larger, floating, with a beam of light visible in fog", approved by the owner on 2026-12-24. The nitro canister of spec 033 (issue #144, live in v0.25.0) is too small to notice: checked on the production build of v0.25.0 at 1280 × 720 with a real GPU, seeds 7, 9, 12, 20, 33 and 44, at 60, 40, 25 and 15 m ahead, by day, in snow and at night it is a cyan dot a few pixels wide (0.45 m wide and 0.8 m tall beside cars about 2 m wide), and in full fog it is not visible at 25 m and is visible at 15 m, which leaves about 0.4 s at 200 km/h, too late to change lanes. The owner first felt that there were too few canisters; part of that may be that they are hard to see. The owner approved a presentation-only change: the canister drawn about 2.5 times larger, floating a little above the road and slowly turning, with a vertical beam of light in its cyan over it that shows through fog from about 60 m, while the fog keeps hiding everything else as today.

**Context** (read in the code of `main` at `3e6a4a0`): the canister is a code-built upright cylinder 0.45 m across and 0.8 m tall standing on the road, in the palette's cyan (`player7`, which no vehicle wears) with a white band and a dark cap, an emissive floor so it reads at night, and one additive glow 2.2 m across; at most 2 are drawn (the drawn window is 20 m behind to 300 m ahead and canisters are at least 300 m apart), from a pool made at load. It reads the rules' canisters and the last one taken and decides nothing; it has no rotation, no float and no beam. The fog veils everything drawn from 0 at 15 m to full at 25 m from the car's centre (spec 009, `FOG_CLEAR` and `FOG_HIDDEN`), times the fog's amount, which comes and goes gradually (spec 018). Reduce effects is an existing setting (spec 008) that already softens the nitro's flames, widening and speed lines (spec 033). The pickup is a rule of `src/core/nitro.ts`: the car's footprint touching the canister's 0.8 m square, 8 canisters per road day at lane centres at least 300 m apart, from the seed and the road day only.

## Clarifications

### Session 2026-12-24

- Q: Is "2.5 times larger" a linear factor or a volume factor? → A: Linear, in every dimension: about 1.1 m across and 2.0 m tall instead of 0.45 m and 0.8 m, matching how the issue compares the canister's width and height with a car's. (auto-answered by agent)
- Q: Where does the beam start: over the canister's top, or from the road? → A: From the road under the canister, up through it, so its foot marks the lane where the body is hidden by fog (the issue's "its lane can be told at 40 m … in fog too", where the body is veiled beyond 25 m). (auto-answered by agent)
- Q: How far does the beam reach through fog, and where does it disappear? → A: The beam alone has its own fog distances, unveiled up to 60 m and fully veiled at 90 m (times the fog's amount), so it is clearly visible from about 60 m and the fog still means something beyond; every other object keeps 15 m and 25 m. (auto-answered by agent)
- Q: What "pulse" does Reduce effects remove, given the issue names one only there? → A: A gentle pulse of the beam's brightness (between 80 % and 100 % of its strength, about once a second); with Reduce effects the canister does not turn and the beam is steady and softer. (auto-answered by agent)
- Q: Do the turn and the pulse follow the wall clock or the race? → A: The drawn tick, so they stop on a paused race and a screenshot of a paused race is reproducible; no rule reads them. (auto-answered by agent)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - See a canister in time to steer for it (Priority: P1)

A player driving at top speed sees a canister far enough ahead to choose its lane and change lanes calmly, by day, at night, in snow and in fog.

**Why this priority**: this is the issue: today the canister is noticed too late, so the nitro feels rarer than it is.

**Independent Test**: on the production build with `?debug=1`, find a canister ahead by reading `race.canisters` (its `gap` and `lane`), pause, step until its gap is 60, 40, 25 and 15 m, and take a screenshot at each, in each light and weather, at both screen sizes.

**Acceptance Scenarios**:

1. **Given** a race by day with a canister 60 m ahead, **When** the player looks at the road, **Then** the canister or its beam is clearly visible (at 60 m it stands beyond the horizon point, so only its part above the horizon line shows) and, on a straight road, the lane it stands in can be told.
2. **Given** a race in full fog with a canister 60 m or 40 m ahead, **When** the player looks at the road, **Then** the beam shows through the fog in the canister's lane while vehicles and scenery at the same distance stay hidden as today.
3. **Given** a race at night or in full snow, **When** a canister is 40 m ahead, **Then** the canister and its beam stand out from the dark road or the white ground and its lane can be told.
4. **Given** a canister 15 m ahead, **When** the car drives through it and collects it, **Then** the canister, its glow and its beam disappear on the same frame and the collect cue plays as today.

---

### User Story 2 - The same with Reduce effects (Priority: P2)

A player who turned Reduce effects on sees a still, softer canister that is readable from the same distances.

**Why this priority**: Reduce effects is a promise to players on slower devices or who prefer less motion; the canister must not become hard to see again for them.

**Independent Test**: with Reduce effects on (Options, or `reduceEffects` in the saved settings), repeat the 60 m screenshots by day and in full fog, and step 60 ticks with a canister in view.

**Acceptance Scenarios**:

1. **Given** Reduce effects on and a canister in view, **When** the race steps on, **Then** the canister keeps the same angle and the beam the same brightness.
2. **Given** Reduce effects on and full fog, **When** a canister is 60 m ahead, **Then** its beam is still visible in its lane.

---

### Edge Cases

- A vehicle passes over a canister's place (vehicles drive over it; spec 033): the canister and its beam stay drawn; a vehicle nearer the camera hides what is behind it as usual, and a vehicle beyond the beam stays visible through it.
- With 2 nitros kept, a canister met gives nothing and stays drawn (spec 033): its beam stays with it.
- The car's side passes through the outer part of the drawn canister without touching the 0.8 m square: nothing is collected. The drawn body (about 1.1 m across) is about the 0.8 m square's diagonal (1.13 m), so it differs from the square only at the edges; the pickup area is a rule the issue keeps.
- The fog comes and goes gradually (spec 018): the beam's veil follows the same fog amount as everything else, only with its own distances.
- A nitro under way widens the camera view (spec 033): the canister and its beam are drawn in the same world and follow the view.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001 (size, float, turn)**: The canister MUST be drawn `CANISTER_SCALE` (default 2.5) times today's size in every dimension (about 1.1 m across and 2.0 m tall), at the same place and lane centre as today, its bottom `FLOAT_HEIGHT` (default 0.4 m) above the road, turning slowly about its vertical axis at `SPIN_SECONDS` (default one turn in 4 s), with a shape whose turn can be seen (not a plain cylinder). It MUST stay an original, code-built object in the palette's cyan with its glow scaled with it, unlike any vehicle in shape and colour, with no new asset.
- **FR-002 (the beam)**: A vertical beam of light in the canister's cyan MUST stand from the road under the canister up through it to `BEAM_HEIGHT` (default 6 m, as tall as the tallest trees and poles beside the road), no wider than the canister's body, brightest near the canister and fading to nothing at its top, at `BEAM_STRENGTH` (default 0.45, at most 0.5 opacity at its brightest) and pulsing gently between 80 % and 100 % of that about once a second. It MUST be readable by day, at night, on snow-white ground and in fog; it MUST be translucent, so a vehicle beyond it stays visible through it and a vehicle nearer the camera hides it; it MUST cast no shadow and light nothing, and, like the landscape (spec 010 FR-005), it MUST never rise above the horizon line by more than half the horizon's height share, so the upper half of the sky band stays clear (constitution VIII); near and beyond the horizon distance its upper part shows above the line, as trees and vehicles come up from behind the curved ground (design US3 scenario 7).
- **FR-003 (the beam in fog)**: The beam alone MUST be veiled by fog with its own distances, `BEAM_FOG_CLEAR` (default 60 m) unveiled and `BEAM_FOG_HIDDEN` (default 90 m) fully veiled, from the car's centre, times the fog's amount; the canister's body, its glow, the vehicles, the scenery and everything else MUST keep today's fog distances (15 m and 25 m).
- **FR-004 (Reduce effects)**: With Reduce effects on, the canister MUST NOT turn and the beam MUST NOT pulse; the beam MUST be drawn at `REDUCED_BEAM_SHARE` (default 0.6) of its strength, with the same size, float height and fog distances, so it is readable from the same distances; turning the setting on or off creates and compiles nothing.
- **FR-005 (collecting and the rules)**: Collecting a canister MUST remove its body, glow and beam on the first frame drawn at or after the pickup tick, with today's collect cue. Nothing in `src/core/` changes: the pickup area (0.8 m square), the places, the 8 canisters per road day, the balance, the day targets, the achievements and the online status stay as they are, and a run with the same seed and commands stays identical tick for tick. The float, the turn and the pulse follow the drawn tick and are never read by a rule; online every player, also while watching, sees the same canisters as today.
- **FR-006 (cost and tuning)**: Every geometry, material and texture of the canister and its beam MUST be made at load, no shader program MUST be compiled during a race and nothing MUST be allocated per frame; at most one more drawn object per drawn canister (at most 2 in the drawn stretch). The constants of FR-001 to FR-004 MUST be single named values in one place, easy for the owner to tune on the preview. The build's pull request MUST give quick preview addresses (with the steps) that reach a canister by day and one in fog.

### Key Entities

- **Canister look**: presentation only, per drawn canister: its scale, float height, angle of turn, the beam's strength now (after the pulse and Reduce effects) and its fog veil; read from the rules' canisters and the drawn tick, never written back.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001** (FR-001 to FR-003; Web QA on the production build, each shot once): At 1280 × 720 with the keyboard and at 390 × 844 by touch, by day, at night (`?tod=0.8`), in full snow and in full fog (the weather's `cover` and the fog's `amount` at 1), with a canister found by reading `race.canisters` (the build's hashes move seeds, so no fixed seed is required) and stepped to a gap of 60, 40, 25 and 15 m: the canister or its beam is clearly visible in each of the 32 screenshots, and at 40 m QA names the canister's lane from the screenshot alone and it matches the snapshot's `lane`, in fog too (at 60 m, where the beam's foot is behind the curved ground, QA names the lane only when the road ahead is straight); at 25 and 15 m in fog vehicles and scenery are veiled as before this feature.
- **SC-002** (FR-002; Web QA, the same screenshots): In every screenshot the beam's top rises above the horizon line by at most half the horizon's height share (0.0875 of the screen height; with `main`'s camera a 6 m beam rises at most about 0.067 of it at 1280 × 720 and 0.060 at 390 × 844), and in any screenshot where a drawn vehicle's rectangle overlaps the beam's, the vehicle's outline stays readable through the beam.
- **SC-003** (FR-004; Web QA once): With Reduce effects on, at 1280 × 720, a canister in view keeps the same angle and the beam the same strength over 60 stepped ticks (read in the snapshot's canister look), and the beam is clearly visible in its lane at 60 m by day and in full fog.
- **SC-004** (FR-005; Web QA once and the existing tests): Driving through a canister removes its id from `drawnCanisters` and its body, glow and beam on the first frame drawn at or after the pickup tick, and `audio.race.played.canister` rises by 1; the diff of the build's pull request touches nothing in `src/core/` and every existing core test, including spec 033's determinism tests, passes unchanged.
- **SC-005** (FR-006; Web QA once and a unit test): The snapshot's `renderer.programs` is the same from the race's first frame through a canister in fog, its collection and a Reduce effects toggle from the pause, and the race's draw calls are at most 2 more than before this feature (the pool's 2 canisters are always drawn, parked when unused); a unit test checks the pure look (turn and pulse from the drawn tick, none with Reduce effects, the beam's fog veil 0 at 60 m and 1 at 90 m at full fog, the other fog distances still 15 m and 25 m). A frame-rate observation in a headed browser is reported as information, not as a verdict (headless Chromium draws WebGL in software).

## Assumptions

- "About 2.5 times larger" is linear (about 1.1 m across, 2.0 m tall), and the float height of 0.4 m, the turn of one per 4 s, the beam's 6 m, its strength of 0.45, its 80 % to 100 % pulse, its fog distances of 60 m and 90 m and Reduce effects' share of 0.6 are the agent's defaults, to be tuned by the owner on the preview; none is a rule. The beam's 6 m matches the tallest trees and poles beside the road, whose tops may show above the horizon line near the horizon distance within spec 010's bound (half the horizon's height share); a canister 60 m ahead stands beyond the horizon point (48 m ahead at 1280 × 720, 52 m at 390 × 844), so only its part above the horizon line shows there. (auto-answered by agent)
- The beam starts from the road, not from the canister's top, so its foot marks the lane where the body is veiled beyond 25 m in fog. (auto-answered by agent)
- The pulse the issue names under Reduce effects is a gentle pulse of the beam's brightness; there is no bob up and down (the issue asks for floating and turning only). (auto-answered by agent)
- The turn and the pulse follow the drawn tick, so a paused race shows them still and screenshots are reproducible; the issue allowed any presentation clock. (auto-answered by agent)
- "Never hides a vehicle or the road ahead enough to make a crash unfair" is met by a translucent beam no wider than the body and at most 0.5 opacity, which a nearer vehicle hides and a farther vehicle shows through; the opaque body (about 1.1 m across) is narrower than a lane and a car, and only stands where vehicles drive over it briefly. (auto-answered by agent)
- The drawn body is wider than the 0.8 m pickup square at its edges (it is about the square's diagonal); the issue keeps the pickup area, so a car brushing the body's edge may not collect it. (auto-answered by agent)
- `docs/game-design.md` mentions canisters only in FR-007 (what may be collected), with nothing about their look, so no line needs a wording touch; the README's nitro paragraph may name the beam in the build's last slice (the factory's README rule). (auto-answered by agent)
- Nothing new is written on screen, so no string enters `src/ui/text.ts`; no asset enters, so `CREDITS.md` is unchanged; no achievement changes. (auto-answered by agent)

## Notes for the plan

- One slice, labels `ui`; presentation only, so `Risk: normal`.
- New snapshot fields for QA (the plan's debug contract fixes the names): per drawn canister its look (scale, float, angle, the beam's strength now and fog veil) and its body's and beam's rectangles on screen, so SC-002 and SC-003 are read, not guessed.
- An additive beam vanishes over white snow and a light fog colour; the plan picks a blending that reads in each (FR-002, SC-001).
- The beam needs a fog reach of its own while everything else keeps 15 m and 25 m (spec 009's per-material fog modes); how is the plan's choice.

## Later

- A soft ground shadow under the floating canister.
- A bob up and down, a beam that changes with the nitros kept, or a different look for a canister met with 2 kept.
- A canister drawn under or inside a ghost or a vehicle that passes over it.
- A sound that grows as the car nears a canister.
