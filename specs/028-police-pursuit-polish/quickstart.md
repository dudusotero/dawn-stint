# Quickstart: verifying the police pursuit polish

## Play it on the PR preview (the owner, before approving the release)

The PR's preview is `https://pr-<number>-dawn-stint.<account subdomain>.workers.dev`. None of these needs a key or a touch: open the address, press Play and keep your hands off. A random seed is used without `?seed`, so always add it.

| Address | What you see |
|---|---|
| `/?seed=55` | About 7 s in, the car runs into a police car: that car shakes, its bar flashes, the siren rises, it drops behind and follows for 15 s; about 22 s in it turns its lights off and falls away, "You got away!" |
| `/?seed=121` | About 19 s in, the hit and the chase; about 24 s in a second crash busts you: the arrest scene (3 s), "Busted!", then the result. Play again and press any key (or tap) during the scene: the result opens at once |
| `/?debug=1&day=2&seed=5` | The race starts at day 2's sunrise; about 37 s in the car hits the speed trap's parked police car, which pulls out and chases; the bust follows about 8 s later |
| `/?seed=26` | Hit at about 15 s; the car no longer runs into the same police car 1.3 s later (it did before this version); clean getaway about 30 s in |

To watch a moment slowly: add `&debug=1` to the address, open the browser console, and before pressing Play type `__dawn.pause()`; after Play, `__dawn.step(1160)` jumps to just before seed 121's hit, and `__dawn.step(1)` moves one tick (1/60 s). `__dawn.resume()` plays on. On a phone without a console, the addresses above play the same at full speed.

## Unit tests

`pnpm test`: `tests/core/out-of-race.test.ts` (SC-001, User Story 1 scenario 3), `tests/render/pursuer.test.ts` (SC-002, User Story 1 scenarios 1, 2, 4, 5, the braking case of research R5), `tests/render/arrest.test.ts`, `tests/ui/arrest-layout.test.ts`, `tests/ui/getaway-layout.test.ts`, `tests/ui/arrest-flow.test.ts`, `tests/audio/siren.test.ts` (SC-003, User Story 2 scenarios 1 and 2), `tests/net/protocol.test.ts` and `tests/net/standings.test.ts` (SC-001's away parse, SC-006's unit part), and the updated tests of research R10.

## Web QA (production build)

`pnpm build`, `pnpm preview` (http://localhost:4173), Playwright (Chromium), each run once (constitution VI). 1280 × 720 with the keyboard, 390 × 844 with touch (CDP touch events). Field names: [contracts/debug-api.md](./contracts/debug-api.md). After every `step()` wait one animation frame before reading drawn fields. Every run starts with `pause()` before Play, so the race sits at tick 0 (day 2 runs at tick 10 800). Lessons of spec 026: check the pursuer's `rect` inside the viewport at 390 × 844 at every read, and for a trap hit check that the hit starts a pursuit and does not bust; every run steps a little past the last tick that matters.

1. **SC-004 (a)**, 1280 × 720, keyboard, English, snow: `/?debug=1&seed=42`. `step(3239)`, then `step(1)` × 200 (to 3440, 20 past the settle deadline), reading `police.pursuer` and `drawnVehicles` each tick: per tick |Δplace| ≤ 1.0, |Δoffset| ≤ 0.2, speed ≤ 50, |Δspeed| ≤ 0.5; from 3240 the hit id is in neither `drawnVehicles` nor `race.traffic.vehicles` and `police.flashing` holds only it; from 3390 `stage` `chase`, `gap` 7 to 9, `rect` inside the viewport and below `touch.horizonY`/the horizon line. Screenshots at 3240, 3315, 3390. Then `step(720)` to 4140 + 20 = 4160: `race.result` null, `stage` `leaving` or not shown.
2. **SC-004 (b)**, 390 × 844, touch, Portuguese, night: `/?debug=1&seed=128`, `step(9646)`, `step(1)` × 200 as in 1 (side hit at 9647). Then `step()` to 9956 and `step(1)` × 31: the bust at 9957 starts `police.scene`; at scene tick 30 tap the screen: `scene` `result` at once, heading "Preso!", the result's highlighted button not pressed 500 ms later; `result` equal to `race.result`. The pursuer's `rect` inside the 390 px width at every read.
3. **SC-004 (c)**, 390 × 844, touch, English, day: `/?debug=1&seed=150`, `step(2552)`, `step(1)` × 200 (carried ahead at 2553). Then `step()` to 3453 + 20: clean end, "You got away!" in `getaway`.
4. **SC-004 (d)**, 1280 × 720, keyboard, Portuguese, fog: `/?debug=1&day=2&seed=14`, `step(20880 − 10800)`, `step(1)` × 230 (trap hit at 20 881, to the hit + 210 and 20 more): `race.result` null after the hit (a trap hit never busts), `police.trapCar.shown` false, the pursuer pulls out from the right shoulder, settled by 21 061. Then `step()` to 21 131, `step(1)` × 185: the scene plays whole, "Preso!" from scene tick 60, then the result.
5. **SC-004 (e)**, empty storage, 1280 × 720 English and 390 × 844 Portuguese: `/?debug=1&seed=55`, `step(1345)`: `getaway.text` "You got away!" / "Escapou!", the "Clean getaway" notice in `achievements.notice` (let it start: wait one frame), their rects not overlapping; `step(125)` (to 1470): `police.pursuer.shown` false, `audio.race.siren.level` 0. Let the 4 s notice end before long steps.
6. **SC-005**, 1280 × 720, keyboard, English: `/?debug=1&seed=121`, `step(1437)`, `step(1)` × 185: `police.scene.tick` 0 to 180; `scene.car.speed` 0 and |`scene.car.offset`| 6.5 ± 0.3 by scene tick 120; `pursuer.stage` `arrest`, `gap` 6 to 8 from 120, its `rect` inside the viewport; `caption.text` "Busted!", opacity 0 before 60 and 1 from 90, its rect below the horizon line and clear of both cars; `scene.aim` never back, ≤ 1.0 m per tick; then `scene` `result` with `result` equal to `race.result` of tick 1438. Screenshots at scene ticks 0, 90, 179. Reload, same steps to 1438 + 30, press a fresh key (`KeyX`): the result at once, equal, `best` equal, nothing pressed 500 ms later.
7. **SC-005, a bust during the start**, 1280 × 720, English, snow: `/?debug=1&seed=76`, `step(2953)`, `step(1)` × 320 (hit 2954, bust 3082, scene to 3262 + 8): the pursuer's limits hold across the start-to-scene change.
8. **SC-006**, three pages of one room on the PR preview or `pnpm preview:online`: A, the host, 1280 × 720 `?debug=1&seed=121` with no key; B at 1280 × 720 driving; C at 390 × 844 touch, Portuguese, driving. A hits at 1169: B's and C's `race.police.outOfRace` never holds A's hit id (unless their own car hit it) and they show no pursuer. A is busted at 1438: B and C show A's row "Busted · day 1" / "Preso · dia 1" within 1 s; A shows `police.scene` with `online.watching` and `online.notice` null, then the "Busted on day 1" notice, then the watching view.

No console error in any run.
