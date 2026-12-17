# Quickstart: verifying traffic, crashes and the count

Prerequisites: `pnpm install`; browsers once with `pnpm exec playwright install chromium webkit`. Field names are those of [contracts/debug-api.md](./contracts/debug-api.md); numbers and rules are in [data-model.md](./data-model.md).

## Unit tests (SC-001 to SC-003)

```powershell
pnpm test
pnpm lint; pnpm typecheck
```

Expected: `tests/core/traffic.test.ts` (determinism across inputs, lane speeds and kinds, sizes, gaps, groups, density, start), `tests/core/contact.test.ts` and `tests/core/crash.test.ts` (rear-end, carried, side push next to the barrier, protection, the vehicle untouched), `tests/core/overtakes.test.ts` (pass, passed, re-pass, floor, crash alongside), `tests/render/vehicle-fit.test.ts`, `tests/render/shake.test.ts`, `tests/render/traffic-window.test.ts`, `tests/ui/scoreboard-layout.test.ts` and `tests/ui/text.test.ts` pass; lint finds no `Math.random`, clock or engine math in `src/core`.

## Web QA on the production build (SC-004 to SC-006)

```powershell
pnpm build; pnpm preview   # http://localhost:4173
```

Playwright, Chromium, 1280 × 720 with the keyboard unless said otherwise. Each scenario once (constitution VI).

1. **Traffic in view** (US1 1–2, SC-004): open `/?race=1&debug=1&seed=1`, `pause()`, then `step(600)` with no key: `race.traffic.vehicles` lists a vehicle with `relation: 'ahead'` (the middle lane's always-filled slot reaches the car near tick 600) and the screenshot shows it in its lane. At tick 0 no vehicle ahead has `gap < 50`.
2. **Pass and count** (US1 3, SC-004): from a fresh `?race=1&debug=1&seed=1`, steer into an outer lane and keep it with the arrow keys (a car with no key held keeps its heading and drifts off on the curves, so the keys must hold the lane), stepping one tick at a time, until the middle lane's vehicle is `behind`: `overtakes.count` rises by 1 once, `scoreboard.text` shows it in the next frame.
3. **Being passed** (US1 4–5, SC-004): hold the brake (Down) until a vehicle goes from `behind` to `ahead`: `count` falls by 1 (or stays 0), `passedBy` rises by 1; release, pass it again: `count` rises by 1.
4. **Crash** (US2 1–2, SC-005): fresh `?race=1&debug=1&seed=3`, `pause()`, step 1 tick at a time with no key until `race.crash` is set (tick 921, a rear-end into the right lane's vehicle 5: with no key held the car drifts off the middle lane on the first curve, so no seed reaches the middle lane's vehicle near tick 600): `crash.speedAfter ≤ 12`, `car.control` false for 30 ticks while Right is held (offset unchanged by the key), the touched vehicle's `gap ≥ 0` every tick and its `speed` and `lane` unchanged, the race running afterwards. Screenshot during the 30 ticks shows the car shaking (by eye).
5. **Kinds** (SC-004): run 3 minutes (`step` in chunks): screenshots show a car, a van and a truck (`drawnVehicles` kinds), and `drawnVehicles` lengths equal the `race.traffic.vehicles` lengths of the same ids.
6. **Scoreboard and picture** (SC-006): at 1280 × 720, 390 × 844 and 844 × 390, in English and Portuguese (`settings` language from the options screen, or a second load with the other language stored): `scoreboard.rect` inside the viewport, `rect.top ≥ view.carSweep.top`, no overlap with `view.carSweep`, `numberPx ≥ 28`, `labelPx ≥ 14`, `camera.horizonShare` in [0.15, 0.20]. `?race=1&debug=1&tod=0.8` screenshot: vehicles readable at night (by eye). Run 3 minutes: `renderer.memory` geometries and textures no higher than the highest seen in the first 30 s; no console errors. The title screen (`/?debug=1`, after the first press): `drawnVehicles` empty.
