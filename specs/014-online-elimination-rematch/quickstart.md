# Quickstart: verifying online elimination, watching, standings and rematch (spec 014)

Where to play, the local relay (`pnpm preview:online`, http://127.0.0.1:8788) and how to hide a page are in `specs/013-online-rooms-ghosts/quickstart.md`. Field names: [contracts/debug-api.md](./contracts/debug-api.md). Pages are separate browser contexts, and a race runs in real time (a day is 180 s).

## Unit tests

```sh
pnpm test   # slice 1: tests/net/{standings,room,protocol,ghost,session}.test.ts, tests/ui/{online-layout,menu-layout,screens,format,text}.test.ts
            # slice 2: tests/net/watch.test.ts, tests/loop.test.ts, tests/audio/race-mix.test.ts, tests/ui/{online-layout,screens,format,text}.test.ts
```

## Slice 1 (elimination, winner, standings, rematch)

1. **SC-004** (about 3 minutes). On `?race=1&debug=1&seed=25&day=6&target=3`: `pause()`, `step(10800)` with no key gives `race.result.days === 5` (else pick another seed as the spec says). A hosts with `?debug=1&seed=25&day=6&target=3` and B joins; right after tick 0 hide B and close its page. A meets the target. D opens the link during the race and waits in the lobby. Within 1 s of tick 64 800, A's `online.standings.rows` are A (6 days, `Winner`) and B (5 days), with the trophy line, and B's entry has `own: false`. A presses Rematch: A and D race, `online.race.id` is 2 and B is not in `entries`. After Menu, A's title shows the best of 6 days with the trophy mark.
2. **SC-003, standings part** (about 6 minutes). Host `?debug=1&target=12`; A and B overtake until day 1's target is met, C (390 × 844, touch, `pt-BR`) holds the brake. (Not `target=1`: the traffic bumps a standing car forward, which can count a pass and meet a target of 1.) Within 1 s of tick 10 800 all pages have C `eliminated` with `day: 1` and no ghost or marker of C; C sees spec 007's result with the line "Esperando a corrida em andamento terminar" and Menu only. On day 2 B brakes: within 1 s of tick 21 600 the three pages have the same `online.race.entries` and the same order of `standings.rows`. B and C read the waiting text; A presses Rematch; the seed changes.
3. **Reload**: in the same run, reload C on the standings: the rows are the same as on A.
4. **Hidden at the start**: on the standings of step 2 hide C, then A presses Rematch. Within 1 s of tick 0 A's `online.room.players` has C `away`; C shown again drives.

## Slice 2 (watching, the scoreboard of every player)

5. **SC-002**: three pages, first minute: `online.rows` has 3 rows in the order of the cars' distances, the texts follow each player's `race.day.left`, and the rects are clear of `touch.horizonY`, `view.carSweep`, `scoreboard.rect`, `touch.brake` and `ghosts[].marker.rect`, also with C at 844 × 390.
6. **SC-003 in full**: as step 2, and C shows `notice` for 4 s, then `watching` the leader, with `watching.distance` within 1 m of that player's `race.car.distance` at the same tick (correct by speed × Δtick / 60). A tap on next and the right arrow each switch within 0.5 s.
7. **SC-005**: `messages.statusRate` 8 to 12 while racing, the console clean, the storage keys unchanged, and `renderer.programs`, `geometries` and `textures` not growing while watching or on the standings.
