# Research: Race of the day (spec 043)

Read on `main` at `3d62689` (spec 042 built, constitution 1.4.0 merged as `07d8324`). Inputs folded in: the spec review of PR #187 (review 6558536914, nine inline notes), the owner's decisions on issue #172 (comments 8217137653, 8218062861 and 8219268668) and the two tested starting patches the build applies (`dawn-stint-172-ghost-fade.patch`, made on `ba6023e`; `dawn-stint-172-screens.patch`, made on `30a2275`). Both patches apply cleanly together on `3d62689` and their tests pass there (`tests/ui/menu-layout.test.ts`, `tests/ui/screens.test.ts`, `tests/ui/menu-anim.test.ts`, `tests/net/ghost.test.ts`: 539 tests, checked while planning, nothing committed).

## R1. The date's seed

- **Decision**: `dailySeed(year, month, day)` in a new pure `src/core/daily.ts`: the date as one integer `year × 10 000 + month × 100 + day` (20 261 230), mixed by an integer finaliser of its own (xorshift-multiply with `Math.imul`, two rounds, its own salt constant), `>>> 0`. The adapter reads `new Date()` once when a race of the day is created and passes `getFullYear()`, `getMonth() + 1`, `getDate()` (the device's local calendar date).
- **Rationale**: FR-001 and SC-001: a function of three integers only, no clock in the core; `Math.imul` and shifts are deterministic and already allowed by the core's lint. A salt of its own keeps the seed apart from every stream that hashes seeds.
- **Alternatives**: the date as a string hashed with the core's RNG (more code, same result); days since an epoch (needs calendar arithmetic, gains nothing); a server-given seed (constitution I forbids a server for this).

## R2. Where the date lives and Race again

- **Decision**: `main.ts` keeps `daily: { date: DailyDate; seed: number } | null` beside the race on top (never in `RaceState`), set by `newRace({ daily: true })` and cleared by Play. `act('raceAgain')` on a race of the day reads the date again (owner decision 8218062861: after midnight Race again gives the new date's race). `?seed` is ignored for a race of the day. A race of the day ignores the debug start flags `?day`, `?target`, `?nitro`, `?close` (spec "Later"), so its saved best is always a real race.
- **Rationale**: FR-001, FR-002; the date read at the start stays with the race, so a race past midnight keeps its road and its date.
- **Alternatives**: a debug date flag (`?date=`): rejected (YAGNI); Web QA fixes the browser's `Date` with Playwright's `page.clock.setFixedTime`, which fixes `Date` only while the frames and `performance.now()` keep real time (review note 7 corrects the spec's reason; the spec's Assumption is reworded).

## R3. The ghost's record

- **Decision**: `src/save/ghost-track.ts` (pure): a recorder fed with the car after every tick (`raceTick`'s `after.car`), keeping a tick only when straight-line interpolation from the last kept tick to the candidate would miss any tick in between by more than 5 cm along or across (`KEEP_TOLERANCE` 0.05 m), or when 60 ticks have passed (`MAX_GAP`), or at the end tick; the start tick 0 and the end tick are always kept. Values are stored as integers: distance and offset in centimetres, heading in milliradians. Interpolation (`trackAt(track, tick)`) is linear between the two kept ticks around a fractional tick, clamped to the end. Encoding: four parallel arrays (`t`, `d`, `x`, `h`), each delta-coded (first value, then differences) as JSON integers.
- **Rationale**: FR-003, SC-002: the study notes measured that a fixed rate misses 10 cm at crashes and pushes, while the 5 cm keep rule meets it at about 4.5 kept ticks a second; centimetre rounding adds at most 0.5 cm, so the read-back error stays under 6 cm. Delta coding keeps a kept tick at about 12 to 14 characters, so a ten-day race (about 8 100 kept ticks) is about 110 000 characters, under the 200 000 bound with margin (review note 6: plain absolute JSON would come near it). Places, not keys: a new version never breaks a ghost.
- **Alternatives**: input commands (rejected by the spec: a new version would break the ghost); every tick (about 1.3 MB for ten days); base-36 packing (smaller, unneeded, harder to read in the debug view).
- **Size test driver**: SC-002's size check uses the same lane-weaving driver as the precision check (review note 6): a key script that steers left and right every 90 ticks, brakes every 600, over 108 000 ticks of `createRace(seed, { target: false })` (no sunrise end), on a seed the test pins that drives the whole stretch without being busted; if no such seed is found in a short search, the test records consecutive tries of the same driver until 108 000 ticks are recorded and measures the total.

## R4. The saved day's best

- **Decision**: `src/save/daily-store.ts`, beside `best-store.ts`, key `dawn-stint.daily`, one JSON object `{ v: 1, date: [y, m, d], days, distance, overtakes, end, car, improvements, track: { t, d, x, h } }`. `parseDaily` is strict: every field of its exact type, `car` one of `cars.ts`'s identifiers, the four arrays of equal length ≥ 2, `t` strictly increasing from 0 to `end`; anything else is no record. `loadDaily(storage, today)` returns null for another date. `saveDaily` catches every error; `main.ts` keeps the record in memory too, so blocked storage keeps it for the visit. `nextDaily(saved, tryResult)` (pure, in `src/core/daily.ts` with plain types) decides: same date and `isBetterResult` → replace, `improvements + 1`; same date and not better → unchanged; no record or another date → the try's record with 0 improvements.
- **Rationale**: FR-005, SC-003, constitution 1.4.0's saved data ("the best try of the race of the day with its ghost until the next day's race"). The improvements count is part of that record (review note 9: defensible, kept).
- **Alternatives**: one key per date (keeps old days, against "until the next day's race"); IndexedDB (async, more code, unneeded for about 110 kB).

## R5. The ghost drawn

- **Decision**: reuse spec 013's path. `ghost-fade.patch` adds `clearShare(gap, side)` to `src/net/ghost.ts` and `GhostDraw.share` to `src/render/ghosts.ts` (multiplying the car's and the flames' opacity, never the glow's) and applies it to the online ghosts seen from the own car, with labels taking the share unless they carry a quick message. On top, the build adds: `endFade(tick, end)` (`clamp((end − tick) / 30, 0, 1)`, owner decision 8219268668: the last 30 ticks fade car, flames, label and marker together; nothing after `end`); a `dailyGhost` branch in `updateOnline()`'s "no online race on top" path that, when the race on top is a race of the day with a ghost, places one `GhostDraw` (`player2`, `GHOST_OPACITY`, the track's car, speed from the track's distance difference ×60) at `trackAt(track, min(pose.tick, race.tick))` (the loop's interpolated tick stops with every pause, the hidden page and the debug `pause()`; in the arrest scene the pose's tick runs on as `bustTick + k`, so the race's frozen tick holds the ghost still), its label "Best" / "Melhor" through `onlineDom.setLabels`, its marker through `layoutMarkers` and `markerText(text.dailyGhost, gap)`, and markers gain an `opacity` for the fade.
- **Rationale**: FR-004 and the owner's look decisions; no second ghost system. The ghost touches nothing because it never enters `RaceState`.
- **Alternatives**: a separate ghost mesh (duplicates spec 013's materials and programs).

## R6. Title and result layout

- **Decision**: take `screens.patch` as the base: `daily` in the title's buttons right under Play; upright four rows (Play | Car, Race of the day, Play together | Achievements, Options | Language; five rows under 357 px wide), short landscape three rows (Play | Car, Race of the day | Play together, Achievements | Options | Language), wide window five rows; per-button smaller fonts (`MenuLayout.fonts`); result of a race of the day with Race again full width and Share | Menu halves widened to fit "Compartilhar" at 16 px (at 320 × 568 the row runs 306 px inside the 320 px screen); `ENTRANCE_STAGGER_MS` 120 → 100; the result of a race of the day takes the 400 ms tap guard. Verified at 568 × 320 and 320 × 568 (the repo's test sizes, review notes 4 and 5): every button at least 48 px, labels whole at 16 px or more, no overlap.
- **Rationale**: owner decision 8219268668 wins over the spec's FR-002 rows; the patch was tried at thirteen sizes in both languages.
- **Left for the build** (not in the patch): the `daily` action (start a race of the day), the `share` action, the date, the ghost, the link, the share text, "Copied", the result rows and the `daily` input fed when a race of the day ends.

## R7. Share and the link

- **Decision**: `shareDaily()` in `main.ts`, called from `feed` on a fresh press of `share` inside the gesture (as spec 040's full screen), not from the screen machine's action 100 ms later. With `navigator.share`: `share({ text, url })`; a rejection named `AbortError` does nothing, any other rejection copies. Without it: `navigator.clipboard.writeText(text + ' ' + url)`, then "Copied" / "Copiado" replaces Share's label for 2 000 ms (`COPIED_MS`), as the room link's "Link copied" precedent (`shareLink`, review note 8). The text comes from a pure `shareText(language, date, best)` in `src/ui/format.ts` (month abbreviations fixed, "dd/mm", the result screen's km format, "1 overtake"). The link is `location.origin + location.pathname + '?daily=1'`. `?daily=1` (not a debug flag) in `src/debug/flags.ts`; at load with no `?room` (and no saved room) the page opens the title (`openTitle()`, as the room link does) and highlights `daily` through a new screen input `{ kind: 'highlight', button }`.
- **Rationale**: FR-007; one press, nothing leaves the device unless the player chooses.
- **Alternatives**: the share sheet's `title` field (duplicates the text on some targets); a date in the link (the spec forbids it).

## R8. Achievements

- **Decision**: `ownRival` and `thirdTimeLucky` appended after `cityLights` in `ACHIEVEMENTS` (29), with texts in `ACHIEVEMENT_TEXT`; `dailyEarned(before, after)` in `src/core/daily.ts` gives `ownRival` when a same-date best existed at the try's start and the try is better than it, `thirdTimeLucky` when `after.improvements ≥ 3` and `before.improvements < 3` on the same date. Called once at the end of a race of the day (sunrise, busted, given up) with the record before and after `nextDaily`.
- **Rationale**: FR-008, SC-003; beside the race, never in `RaceState`; the achievements store's array of ids needs no migration.

## R9. Result rows and mark

- **Decision**: `resultRows(ended, best, language, daily?)` in `src/ui/format.ts`: with `daily` the fourth row reads "Best of the day" / "Recorde do dia" with the day's best after this try. Mark: "New best of the day!" when `ownRival`'s condition holds, else "New best!" when the device's best was beaten, else ''. The rows stay whole: the build checks the widest row ("Recorde do dia …", about 36 characters) against `ROW_EMS` and widens `ROW_EMS` only if the existing fit test fails (review note 5).

## R10. Line estimate and slicing

Measured from the patches (`git apply --stat`) and the hooks read on `main`:

| Part | Lines (src, changed) |
|---|---|
| `screens.patch` (menu layout, screens, menu DOM, anim, text, debug types) | ~165 |
| `ghost-fade.patch` (`clearShare`, `GhostDraw.share`, labels) | ~45 |
| `core/daily.ts` (seed, `nextDaily`, `dailyEarned`) + achievements list | ~110 |
| `save/ghost-track.ts` (recorder, interpolation, encode/decode) | ~130 |
| `save/daily-store.ts` (strict parse, load, save) | ~110 |
| `ui/format.ts`, `ui/text.ts` (share text, rows, labels, achievements) | ~90 |
| `main.ts` (daily race, recording, end and save, share, link, ghost branch, snapshot) | ~300 |
| `debug/api.ts`, `debug/flags.ts`, `ui/online-dom.ts` (marker opacity) | ~90 |
| Total outside tests and docs | **~1 040** |

Tests about 700 lines; docs (`docs/game-design.md`, README, `CLAUDE.md`, the spec's wording) about 120. Under the 1 500-line bound: **one slice**, `Risk: high` (save data and `src/core` determinism), labels `ui`, `core`, `save`.
