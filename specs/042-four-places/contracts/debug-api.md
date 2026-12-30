# Debug API additions (spec 042)

All read-only, with `?debug=1`, added to `window.__dawn.snapshot()`. Slice 1 adds every field below except those marked (2), which slice 2 adds; until slice 2 `places.drawn` reports `country` where the rules' place is `desert` or `city`.

## The rules' place (`race.place`, on every screen with a race)

| Path | Type | Meaning |
|---|---|---|
| `race.place.now` | `'country' \| 'coast' \| 'desert' \| 'city'` | The place at the car's road distance: `from` while `share < 0.5`, else `to` (FR-001's "entered") |
| `race.place.from` | same | The place being left, or the place itself outside a change |
| `race.place.to` | same | The place being entered, or the place itself outside a change |
| `race.place.share` | number 0 to 1 | The eased share of `to` at the car (0 outside a change) |
| `race.place.slot` | number | The slot index at the car (slot 0 is `country`) |
| `race.place.changing` | boolean | A change is under way at the car |
| `race.place.toChange` | number | Metres from the car to the next change's start (0 while one is under way) |
| `race.place.ticksToChange` | number | `ceil(toChange / 40 × 60)`, whole ticks at the pace, so `step(ticksToChange)` reaches it at top speed |
| `race.place.next` | place | The place the next change leads to |

`race.place` never reads `?place=`.

## The places as drawn (`places`, on every screen that draws the scene)

| Path | Type | Meaning |
|---|---|---|
| `places.forced` | place or null | `?place=`, or `country` on the first screen, the title drive and the car screen, else null |
| `places.drawn` | place | The place drawn at the car |
| `places.ground` | `{ near: string, far: string, share: number }` | The ground's colours as `#rrggbb` at the car and 120 m ahead, and the share of the change at 120 m |
| `places.outlines` | `Record<'mountains' \| 'coast' \| 'desert' \| 'city', { share: number, top: number }>` | Each outline's share (at the car + 60 m) and its highest point above the horizon line as a share of the viewport height, as drawn; `desert` and `city` (2) |
| `places.cityTowers` (2) | number | The skyline's towers' highest point (share of the viewport), apart from the antennas |
| `places.cityAntennas` (2) | number | The antennas' highest point |
| `places.starsBehind` | boolean | Every outline's `renderOrder` is after the stars', the moon's and the sun's, and the stars test no depth over them |
| `places.shore` | `{ offset: number, onScreen: boolean } \| null` | The waterline's offset from the centre line at the car (metres) and whether the waterline is on screen somewhere from the car's line to 40 m ahead; null with no coast in the window |
| `places.foamMoving` | boolean | The foam moved between the last two drawn ticks (false with Reduce effects) |
| `places.windowsLit` (2) | number | The landscape's windows' glow: 0.85 × spec 008's night share (0 by day) |
| `places.skylineWindows` (2) | number | The skyline's windows as drawn: `windowsLit` less the fog's share, 0 with no city on the horizon |
| `places.lampPools` (2) | `{ count: number, nearest: number }` | The lamp pools drawn and the nearest pool edge's distance from the centre line (metres) |
| `places.lighthouseLit` (2) | boolean | The lighthouse's lamp shows on this frame (at night, the coast's outline above 0.98): dim, or swelling for its flash |
| `places.lighthouse` (2) | number | Its strength: 0.35 × the night share dim, up to the night share at the flash's peak (30 ticks of every 240 from the drawn tick), dim with Reduce effects, less the fog's share |

## The landscape (`landscape`, spec 010's block, widened)

| Path | Type | Meaning |
|---|---|---|
| `landscape.objects[].place` | place | The place the object belongs to |
| `landscape.objects[].kind` | string | The countryside kinds as before, or a place kind (`palm`, `umbrella`, `kiosk`, `boat`, `beachHouse`, `ropeFence`, …) |
| `landscape.objects[].covers` | `'road' \| 'vehicle' \| 'canister' \| 'sign' \| 'officer' \| null` | What its outline covers (spec 010's measure, widened) |
| `landscape.overlaps` | number | Objects whose outline covers the road from the car's line to 40 m ahead, a vehicle, a canister, the radar's sign or its officer |

## Achievements

| Path | Type | Meaning |
|---|---|---|
| `achievements.progress.places` (2) | place[] | The places entered in the race, in the order entered |

## URL flag

`?place=<country|coast|desert|city>` (with `?debug=1`): draws that place on the whole page (every screen, every race); the rules' place and the achievements are untouched. Any other value is ignored.
