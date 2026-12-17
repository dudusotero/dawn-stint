# Quickstart: checking the base scene

## Local checks

```sh
pnpm install
pnpm lint && pnpm typecheck && pnpm test && pnpm build
pnpm preview   # http://localhost:4173
```

Open `http://localhost:4173/?debug=1&seed=1` and, in the console, `__dawn.snapshot()`. The fields are described in [contracts/debug-snapshot.md](./contracts/debug-snapshot.md).

## Web QA scenarios (Playwright, Chromium, production build)

Since the start screen (spec 003), the page opens on the first screen; add `race=1` to every URL of this file (for example `?race=1&debug=1&seed=1`) to open on the race as these scenarios expect.

Wait for `__dawn.snapshot().ready === true` before reading the view values.

Since the living horizon (spec 004), the sun moves through the day: the contract's fixed sunrise check `sunCentre.y < horizonShare` no longer holds (at tick 0 the sun's centre sits on the horizon line, and at night it is below it); it is replaced by spec 004's FR-002 and that spec's quickstart (the visible sun or moon inside the viewport, never cut by its edges). The rest of SC-001 stands.

1. **US1, SC-001 and SC-002**: at 1280 × 720 (keyboard profile), 390 × 844 (touch, device scale factor 3) and 844 × 390, read the snapshot and check the SC-001 and SC-002 conditions listed in the contract; take one screenshot per size and confirm the road on a diagonal, the car on the middle lane, a level horizon with sky, sun and mountains above it, and the road and the ground going down behind the horizon line with nothing of them at the top edge (the tops of trees, rocks and barriers near the horizon distance may show above the line, as in the concept images).
2. **US2, SC-003**: in one page, set the viewport 1280 × 720 → 390 × 844 → 844 × 390 → 1280 × 720; after each change wait 1 s and repeat the checks of scenario 1; confirm the page did not reload (a value set on `window` before the first change is still there) and that `core` is deep-equal to the first reading.
3. **US3, SC-004**: launch Chromium with `--disable-webgl --disable-webgl2 --disable-3d-apis`; open `?debug=1` with locale `en-US` and then `pt-BR`; expect the English and the Portuguese message, `scene === 'no-webgl'`, and no console error or page error.
4. **SC-005**: at 390 × 844 with device scale factor 3, `viewport.pixelRatio === 2`; record `renderer.geometries` and `renderer.textures` when ready, after 10 s and after the resize sequence of scenario 2: all equal.
5. **Smoke**: each load above has no console error and no uncaught exception, and the canvas is not blank.

Headless Chromium draws WebGL in software; this still scene is drawn on demand, so frame rate is not measured in this slice.

## Owner's check

`pnpm build && pnpm preview -- --host`, open the LAN address on a phone, turn it between portrait and landscape.
