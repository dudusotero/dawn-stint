# Data model: Close passes charge the nitro

## CloseState (core, in `RaceState.close`, null where `RaceState.nitro` is null)

| Field | Type | Rule |
|---|---|---|
| `marks` | integer 0 to 4 | marks lit; 0 at the start (or `?close`'s value in debug) |
| `open` | `CloseStretch[]`, sorted by id | the open side-by-side stretches |
| `last` | `ClosePass \| null` | the latest close pass |
| `passes` | integer ≥ 0 | close passes in the race |
| `nitros` | integer ≥ 0, ≤ `passes` | nitros they added |

`CloseStretch`: `id` (the vehicle's id), `gap` (the smallest gap across so far, metres, finite; negative while overlapping), `touched` (the stepped car overlapped it on a tick of the stretch).

`ClosePass`: `tick`, `vehicleId`, `side` (`left` or `right`, the vehicle's side of the car), `lit` (the mark it lit, 1 to 5, 5 when it added a nitro; 0 with 2 nitros kept).

### Transitions per tick (`stepRace`)

1. Count (spec 005) as today.
2. `closeStep`: for each vehicle in the count's list: alongside and last wholly ahead → its stretch updated (min gap, touched); ahead → behind with an untouched stretch of gap ≤ 0.5 m and no overlap on the tick → found; anything else → no stretch.
3. Canister pickup, `countDay`, `passTraps` as today.
4. `chargeClose` over the found passes in id order: count < 2 → marks + 1, at 5 → marks 0, nitro + 1, `nitros` + 1; count 2 → nothing; `passes` + 1 and `last` set in every case.
5. Sunrise as today.

A bust returns before step 2's charge; an ended race no longer steps.

## Tracking (beside the race, `src/core/achievements.ts`)

- `weave`: ticks of the race's last 3 close passes.
- `closeDay`: close passes since the day's sunrise or the tracking's start.
- `steady`: no crash outside protection since then.

## Presentation (pure, beside the race)

- `CloseMarksView` (`src/ui/nitro-tanks.ts`): `lit`, `pop` (index or −1), `emptying` (0 to 1), `full`, `shown`.
- `CloseWordLook` (`src/render/close-look.ts`): `shown`, `side`, `ticksLeft`, `opacity`.
- `CloseStreakLook`: `shown`, `opacity`, `fromPlace`, `fromOffset`, `toPlace`, `toOffset`.
- `CloseWordLayout` (`src/ui/close-word-layout.ts`): the box and the side used, or null.
