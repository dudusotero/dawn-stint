# Quickstart: verifying spec 054

## Unit (Vitest)

```sh
pnpm test tests/render/arrest-traffic.test.ts tests/render/arrest.test.ts tests/ui/arrest-flow.test.ts
ARREST_TIMING=1 pnpm test tests/render/arrest-timing.test.ts   # SC-004, reported in the PR
```

Expected results:
- **SC-001**: the sweep has 252 day-1 arrests (seeds 1 to 160; `none`, `brake45`, `brake90`, `brakeRight`) plus 47 day-2 officer busts (seeds 1 to 80). Ahead and side: none over 0.25 m. Hit from behind: at most 5 over 15 ticks and none over 36 (prototype: 2 and 0). Officer: none over 0.25 m after frame 0.
- **SC-002**: every scene ends with the police car 6 to 8 m behind on the chosen shoulder, and every moved vehicle stays within FR-006's per-tick limits.
- **SC-003**: the race state is frozen, frame 0 shows the rule places, and a skip keeps the moved places.
- **SC-004**: the largest choice time per group (day 1, officer) is at most 16 ms (prototype: 13.7 and 2.9 ms).

## In the browser (production build)

```sh
pnpm build && pnpm preview   # http://localhost:4173
```

Play from the title with no key, in real time, at 1280 × 720 (keyboard) and at 390 × 664 and 360 × 640 (touch):

| Address | Bust | Case | Expect |
|---|---|---|---|
| `?debug=1&seed=143` | 3820 | ahead, a truck | the truck pushed on, then away at its own speed; no overlap; police car 6 to 8 m behind |
| `?debug=1&seed=142` | 2520 | side | the police car never in a truck; the car crosses only with its way free |
| `?debug=1&seed=102` | 9211 | ahead, at night | the van never over the car, its lamps and shadow with it |
| `?debug=1&seed=102`, brake and steer right from the hit (the `brakeRight` script) | about 9289 | hit from behind, at night | the hitter brakes with lamps on and goes round away from the shoulder |
| `?debug=1&day=2&seed=5` | 12 999 | officer | the trap's police car waits for the trucks, then pulls in behind |

For each: read `police.scene.plan`, `police.scene.moved` and `drawnVehicles` from `__dawn.snapshot()` (contracts/debug-api.md). Press a key mid-scene: the result fades in and nothing jumps back. Check that the console has no error. Online: `pnpm preview:online` (port 8788), get busted, and the busted page goes on to watch with the real traffic.
