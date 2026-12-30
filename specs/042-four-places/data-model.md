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
| `coast`, right (sea side), where the beach is within the family's band | palms, umbrellas, a kiosk on the sand, from 2.6 m beyond the outer face or the sand's inner edge to 1.7 m inside the waterline; rock slots: boats from 7 m beyond the waterline to 24 m beyond the outer face, or umbrellas | rope fence panels or nothing | boats from 24 m beyond the waterline (7 m where there is less room) to 60 m beyond the outer face |
| `coast`, left, and right while the beach is out of reach | palms (3 of 4 tree slots, 1 of 4 rock slots) and low dune bushes | rope fence panels, the countryside's poles, or nothing | beach houses (25 to 60 m) |
| `desert` (2) | tree slots: saguaros (55 %, 3 to 4.4 m, one model at any whole degree), barrel cacti or dry bushes (33 %), a wind pump (12 %, 5.8 m); rock slots: red rocks (30 %), rock towers (30 %, up to 4 m) or low plants | wire fence panels; the countryside's poles kept | adobe houses (2 in 5, 6.2 × 7.6 m) or a large red rock |
| `city` (2) | three rows of whole blocks (the owner's decision): the pair's tree gives the first row's block (4.7 to 12.7 m beyond the outer face), its rock the second row's (15.5 to 23.5 m); blocks 8 m deep, 9 to 10 m along, at most 6 m by lower floors; shop, flats or office by `variant % 5` (2, 2, 1), a small square with trees in one place in five | at their own sizes on the pavement (up to `CITY_PAVEMENT_REACH` 4 m) when the pair of the same 12.5 m stretch is the city's too, else in the 1.5 to 2.5 m band: poles → street lamps at the kerb; fences → hedges or planted trees; signs → bus stops or benches | the third row: up to three blocks side by side in every 40 m slot picked city (29.5 to 37.5 m), also where the countryside has no building |

- Every place object: nearest part ≥ 1.5 m beyond the outer face (clears the officer's landing, at most 1.4 m), height ≤ 6 m.
- On the right, an object of another place that would reach the sand (`shoreOffset − BEACH_WIDTH`, the waterline read at 9 points along its footprint) is dressed as the coast's, so none stands on the beach or in the sea during a change; a city block of any row gives nothing instead.
- Sizes (`PLACE_SIZES`, the owner's decision on issue #171): bus stop 1.6 × 4 m, planted tree 2.1 m wide, hedge 0.7 × 4 m, bench 1.9 m long, street lamp 5.4 m tall; the furniture of a pair whose 12.5 m stretch is all city takes its place from the pair's draw (the tree salt), so it keeps its own size.
- One palm model at any whole degree of turn, its crown 0.78 of its height wide (4.4 to 5.8 m tall at full size), inside its half of the 12.5 m pair and the room across, never below 2.6 m; a boat takes a smaller scale (at least 0.6) where its slot has less room.
- The trap sign (`trapDay`) is never re-dressed; the right side's re-dressed furniture keeps `meetsSign`'s clearance.
- `shoreOffset(seed, layout, s)`: outer face + 8 + 1.2 `sin(s/31 + phase)` + 0.5 `sin(s/11.3)` + `105a² + 12a`, `a = 1 − shareOf(placeAt(seed, s), 'coast')`; `phase = (hash % 6283) / 1000`.
- Capacity: a window holds at most 160 objects in any place (`PLACE_WINDOW_CAPACITY`, the city's three rows included); `PLACE_CAPACITY` gives each place model's pool.

## Palette (`src/assets/palette.ts`)

- `PALETTE.id = 'dawn-2'`, `swatches` (32, unchanged), `places: { coast, desert, city }`, each at most 12 named `0xRRGGBB` sRGB colours.
- Names as built (12 each): coast `grass`, `sand`, `wetSand`, `foam`, `shallowSea`, `sea`, `deepSea`, `palmLeaf`, `palmShade`, `trunk`, `straw`, `roofTile`; desert `ground` (the prototype's ochre `0xc98f55`), `redRock`, `redRockLight`, `redRockDark`, `cactus`, `cactusDark`, `dryBush`, `dryBushDark`, `adobe`, `adobeLight`, `adobeDark`, `wood`; city `ground`, `pavement`, `kerb`, the four wall colours `sand`, `brick`, `teal`, `mustard`, `glass`, `roof`, `leaf`, `leafDark`, `post`.
- The blocks' walls are painted `paper` and marked per vertex (`aPaint.x`); each block takes `city.sand`, `city.brick`, `city.teal` or `city.mustard` by `variant % 4` as its `instanceColor` (every landscape mesh has a white `instanceColor`, so one program); the office is white.
- Light colours outside the palette, in `lamps.ts`'s tables: `windowLight` `0xffd58a`, `lampPool` `0xffb765`, `lighthouse` `0xffdf9a`.

## Places look (presentation)

- `drawnAt(seed, forced, s): PlaceAt` (`forced` gives `{ from: forced, to: forced, share: 0 }`), the seed's places otherwise (slice 1's map of `desert` and `city` to `country` is gone).
- `place-look.ts` (in place of the planned `outline-look.ts`): `OUTLINE_LEAD` 60 m, `LIGHTHOUSE_RISEN` 0.98, `LIGHTHOUSE_PERIOD` 240 ticks, `LIGHTHOUSE_SWELL` 30 ticks, `LIGHTHOUSE_DIM` 0.35 (the owner: the lamp stays dimly lit at night and swells for its flash every 4 s; dim with Reduce effects), outline point lists with heights as shares of `MOUNTAIN_HEIGHT` (coast and desert ≤ 1, `CITY_TOWER_TOP` 1.15, `CITY_ANTENNA_TOP` 1.38), `CITY_WINDOWS` (the skyline's small squares, lit at `WINDOW_GLOW` 0.85 of the night share, fogged, in the skyline's own vertex colours), the ground colours, and the lamp pools' numbers (`LAMP_POOL_WIDTH` 5.2 m, `LAMP_POOL_STRENGTH` 0.36 of the night share, nearest edge beyond `LAMP_POOL_NEAREST` 5.25 m).
- The pavement (`shore-look.ts`): opaque, both sides, from the barrier's outer face, `PAVEMENT_WIDTH` 3.5 × min(1, `PAVEMENT_GROWTH` 1.6 × the city's share) wide with a `KERB_WIDTH` 0.2 m kerb line; drawn in the beach's mesh, so no draw call of its own.
- Foam (`shore-look.ts`): two waves along the shore from the drawn tick, periods 180 and 120 ticks, reaches 0.45 and 0.25 m, a fixed phase with Reduce effects; shore columns: metres from the waterline, a swatch or a point between two, and the share of the foam's shift each takes.

## Tracking (`src/core/achievements.ts`, slice 2)

- `place: Place` (the place now at the car as the tracking last saw it), `placesEntered: readonly Place[]` (the places entered in the race, in order, the start's first; the debug view's `achievements.progress.places`), set at `trackRace` from the start distance and kept through sunrises.
- Transitions per tick: `next = placeNow(placeAt(seed, after.car.distance))`; if `next ≠ place`: `next` is added to `placesEntered` if new; `grandTour` when it reaches four entries; `cityLights` when `next = 'city'` and `timeOfDay(after.tick).phase = 'night'`.
