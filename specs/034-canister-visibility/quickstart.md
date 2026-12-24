# Quickstart: canister visibility

Build with `pnpm build`, serve with `pnpm preview`, play with Playwright at 1280 × 720 (keyboard) and 390 × 844 (touch). No call places a canister: read `race.canisters` and step.

1. By day (US1-1, SC-001): `?debug=1&seed=7`, Play, `pause()`; read the first entry of `race.canisters` with `gap` > 60, step `round((gap − 60) / 40 × 60)` ticks holding the keys that keep the car on the road (top speed is 40 m/s), adjust by single steps until `gap` is about 60, screenshot; repeat for 40, 25 and 15 m. `canisterLooks[0].beamRect.top` is at most 0.0875 × the height above `touch.horizonY` / the horizon line (SC-002).
2. In fog (US1-2): `?debug=1&seed=7`, Play, `pause()`, step to `race.weather.next.ticksUntil` while it names the fog (seed 7: from 153 s), then 480 ticks more for full fog (`fog.amount` 1); read `race.canisters` and step as above. The beam shows in its lane at 60 and 40 m while vehicles beyond 25 m are hidden; `canisterLooks[0].beamVeil` is 0 at 60 m.
3. Night and snow (US1-3): add `&tod=0.8` for the night; seed 7's snow starts at 20 s.
4. Collect (US1-4, SC-004): steer into the canister's lane; on the frame after the pickup tick its id leaves `drawnCanisters` and `canisterLooks`, and `audio.race.played.canister` rises by 1 (through Play, with sound).
5. Reduce effects (US2, SC-003): set `reduceEffects` in `dawn-stint.settings`; with a canister in view, `step(60)` leaves `angle` and `beamStrength` (0.27) unchanged; the beam is visible at 60 m by day and in fog.
6. Cost (SC-005): `renderer.programs` the same from the race's first frame through the fog, a pickup and a Reduce effects toggle from the pause.
