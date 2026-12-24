# Quickstart: nitro tanks (spec 035)

`pnpm build` then `pnpm preview`; open http://localhost:4173/.

1. **Quick address (FR-007)**: `?debug=1&seed=20&nitro=2`, press Play, keep your hands off the keys. The scoreboard shows two full tanks and "FULL"; the canister ahead in the middle lane is still, darker and has no beam. At tick 367 the car passes over it: the tanks blink 3 times, a quiet blip plays, the count stays 2 and the canister stays on the road. Press Space: "FULL" goes, one tank drains over 3 s, the canisters ahead light up with their beam.
2. **States (SC-001)**: `?debug=1&seed=20` (1 kept: one full tank, one outline), `&nitro=0` (two outlines), Space with 1 kept (the first tank drains), `?debug=1&seed=20&nitro=2` then Space about 100 m before the canister: after the pickup two full tanks, a third draining and "FULL". Add `&tod=0.8` for night, and switch to Portuguese in Options for "CHEIO".
3. **Reduce effects (SC-004)**: turn it on in Options and repeat step 1: a still cyan ring around the tanks for 0.9 s instead of the blink.
4. **Snapshot**: `__dawn.snapshot().scoreboard.tanks`, `.canisterLooks[].dimmed`, `.audio.race.events.canisterFull` and `.played.canisterFull` ([contracts/debug-api.md](./contracts/debug-api.md)); `pause()` then `step(367)` reaches the pass exactly.
5. **Checks**: `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`.
