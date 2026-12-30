# Data model: Four places along the road

Everything here is plain data. Nothing is added to `RaceState`.

## Place (core, `src/core/places.ts`)

- `Place = 'country' | 'coast' | 'desert' | 'city'`; `PLACES` in that order.
- Constants: `PLACE_SLOT` 1 800 m, `PLACE_JITTER` 250 m, `PLACE_CHANGE` 300 m, `GROUP` 4.
- `borderOf(seed, k)` (k ≥ 1): an integer, `k × 1800 + (hash % 501) − 250`. Slot 0 starts at 0 m with no change.
- `placeOfSlot(seed, k)`: slot 0 `country`; otherwise the place at position `k % 4` of group `floor(k / 4)` (plan D2).
- `PlaceAt { from, to, share, slot, changeStart, changeEnd, nextChange }`: `slot` holds `s`; `changeStart = borderOf(slot)` (0 for slot 0), `changeEnd = changeStart + 300`; while `s < changeEnd` and `slot ≥ 1`, `from = placeOfSlot(slot − 1)`, `to = placeOfSlot(slot)`, `share = u²(3 − 2u)`; else `from = to = placeOfSlot(slot)`, `share = 0`. `nextChange = borderOf(slot + 1)`.
- `placeNow(at) = at.share < 0.5 ? at.from : at.to`; `shareOf(at, p)` = `(from = p ? 1 − share : 0) + (to = p ? share : 0)`.
- Validation (SC-001): slot 0 `country`; every group a permutation; `placeOfSlot(k) ≠ placeOfSlot(k + 1)`; `|borderOf(k) − 1800k| ≤ 250`; `borderOf(k + 1) − borderOf(k)` in 1 300 to 2 300 for k ≥ 1; share slope ≤ 0.005 per metre.

## Place object (core, `src/core/place-scenery.ts`)

`PlaceItem extends LandscapeItem` with `place: Place` and `kind: LandscapeKind | PlaceKind`. For `place = 'country'` the item is the `landscapeBetween` item unchanged.

Families and their envelopes (nearest to farthest part beyond the barrier's outer face, the same for every place). Each object stays inside its own slot's span along the road (less 0.5 m at each end for the place objects), so two objects of the same family never meet; the three envelopes are disjoint across the road, so two families never meet either, in any place and across a change:

| Family | Countryside slot | Envelope (m beyond outer face) | Height |
|---|---|---|---|
| tree / rock | 6.25 m; a place is picked per 12.5 m pair | 2.6 to 24 (countryside: 3.3 to 15.1) | ≤ 6 |
| furniture | 12.5 m | 1.5 to 2.5 | ≤ 6 |
| building | 40 m | 25 to 60 | ≤ 6 |

SC-003 checks the disjointness over 200 seeds.

Mapping per place (each countryside item gives at most one place object; fence panels one each):

| Place | Tree family | Furniture | Building family |
|---|---|---|---|
| `coast`, right (sea side) | palms, umbrellas, a kiosk on the sand from 2.6 m beyond the outer face to 1.7 m inside the waterline; rock slots: boats from 7 m beyond the waterline to 24 m beyond the outer face, or umbrellas | rope fence panels or nothing | boats 24 to 50 m beyond the waterline |
| `coast`, left | palms and low dune bushes | rope fence panels or nothing | beach houses (25 to 60 m) |
| `desert` (2) | saguaros, barrel cacti, dry bushes; rock slots: red rocks | wire fence panels or nothing | adobe houses, wind pumps |
| `city` (2) | pair = one block from 4 m, 4 to 12 m deep, ≤ 6 m tall; the pair's other slot nothing | street lamps, bus stops, planted trees, benches, hydrants, hedges (on the pavement) | none (hidden behind the blocks) |

- Every place object: nearest part ≥ 1.5 m beyond the outer face (clears the officer's landing, at most 1.4 m), height ≤ 6 m.
- The trap sign (`trapDay`) is never re-dressed; the right side's re-dressed furniture keeps `meetsSign`'s clearance.
- `shoreOffset(seed, layout, s)`: outer face + 8 + 1.2 `sin(s/31 + phase)` + 0.5 `sin(s/11.3)` + `105a² + 12a`, `a = 1 − shareOf(placeAt(seed, s), 'coast')`; `phase = (hash % 6283) / 1000`.
- Capacity: a window holds at most the countryside's capacity, 147 ≤ 160. Per place model the pool size is the capacity of the family it comes from.

## Palette (`src/assets/palette.ts`)

- `PALETTE.id = 'dawn-2'`, `swatches` (32, unchanged), `places: { coast, desert, city }`, each at most 12 named `0xRRGGBB` sRGB colours.
- Proposed names (final in the build, at most 12 each): coast `sand`, `wetSand`, `foam`, `shallowSea`, `sea`, `deepSea`, `palmLeaf`, `palmTrunk`, `canvasRed`, `canvasBlue`, `sail`, `hull`; desert `ochre`, `ochreDark`, `mesa`, `redRock`, `cactus`, `cactusDark`, `dryBush`, `adobe`, `adobeRoof`, `pumpVane`; city `pavement`, `kerb`, `blockLight`, `blockWarm`, `blockDark`, `roof`, `glass`, `awning`, `lampPost`, `shelter`, `hedge`, `cityTree`.
- Light colours outside the palette, in `lamps.ts`'s tables: `windowLight`, `lampPool`, `lighthouse`.

## Places look (presentation)

- `PlaceView { seed: number; forced: Place | null }`, with `drawnAt(view, s): PlaceAt` (`forced` gives `{ from: forced, to: forced, share: 0 }`; slice 1 maps `desert`, `city` to `country`).
- `outline-look.ts`: `OUTLINE_LEAD` 60 m, `LIGHTHOUSE_RISEN` 0.98, `LIGHTHOUSE_PERIOD` 240 ticks, `LIGHTHOUSE_FLASH` 30 ticks, outline point lists with heights as shares of `MOUNTAIN_HEIGHT` (coast and desert ≤ 1, city towers ≤ 1.15, antennas ≤ 1.38).
- Foam: period 180 ticks from the drawn tick, a fixed phase with Reduce effects.

## Tracking (`src/core/achievements.ts`, slice 2)

- `place: Place` (the place now at the car as the tracking last saw it), `placesEntered: number` (bit mask in `PLACES` order), set at `trackRace` from the start distance.
- Transitions per tick: `next = placeNow(placeAt(seed, after.car.distance))`; if `next ≠ place`: `placesEntered |= bit(next)`; `grandTour` when it becomes 15; `cityLights` when `next = 'city'` and `timeOfDay(after.tick).phase = 'night'`.
