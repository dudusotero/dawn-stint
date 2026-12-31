# Quickstart: validating spec 047

## Unit (SC-001 to SC-003)

```powershell
pnpm test -- tests/core/idle.test.ts tests/core/places-race.test.ts tests/net tests/input tests/ui/format.test.ts tests/ui/online-layout.test.ts
pnpm lint; pnpm typecheck; pnpm build
```

Expected: every case of SC-001 (one winner, one order, the same from every player's table), SC-002 (mark stop and catch-up, 1 799 racing and 1 800 out, the 1 800th tick's command, a key held through a crash, a finger in the dead zone, an away car stopping on the same ticks as its own page, a lost seat out "Stopped driving" 30 s after the loss, a race alone and the race of the day unchanged) and SC-003 (texts in both languages; the standings and the two lines at the nine sizes with 0 overlaps) pass; `tests/core/places-race.test.ts` passes unchanged.

## Web QA (SC-004 to SC-006)

Serve with the local relay (Worker emulator only, never a deploy):

```powershell
pnpm preview:online   # http://127.0.0.1:8788
```

Chromium (`--use-angle=d3d11` or headed for frame rate), separate contexts per page, empty storage. Hide a page by overriding `document.visibilityState` and firing `visibilitychange`; drive touch with CDP `Input.dispatchTouchEvent`. Every scenario once; between them every size (1280 × 720 keyboard, 390 × 664 and 360 × 640 touch) and both page counts (two and three) are used at least once, as the spec's Assumptions read the issue's list. Read ticks from `snapshot().online.raceTick`; the scripts below are race ticks.

1. **The issue's case** (SC-004, US1 scenario 1; two pages at 1280 × 720, keyboard): A (host, "Ana", `?debug=1&seed=26`) creates a room; B ("Bia", `?debug=1&room=CODE`) joins; Start. A: no key until tick 928, then ArrowDown held from 929 → busted at 1 155 with 390 m (0.5 km). B: no key at all. On B's page from tick 1 200: "Still there? 10" counting down; on A's watching page from 1 155: "Bia stopped driving: {s}". At 1 800 B goes out ("Stopped driving on day 1"); both pages show identical standings: 1. Ana "Winner · Busted" 0 days 0.5 km; 2. Bia "Stopped driving" 0 days 0.0 km. A's page announces "Furthest of all" (and "In good company"); B's announces nothing. Rematch.
2. **The last one passes the best mark** (SC-004, US1 scenario 2, US3 scenarios 1 and 2; two pages, A at 1280 × 720 keyboard, B at 390 × 664 touch): same seed and A's script. B holds the brake button from tick 0 to about 600, then drives by the joystick, staying behind 390 m at tick 1 155. Both pages show the line from A's bust: B "0.x km more to win", A "Bia needs 0.x km more to win", the same tenths for the same status tick, falling a tenth at a time. B passes A's mark → B's race ends on that tick, B wins, Ana second ("Busted"). Rematch.
3. **The last one goes out before it** (SC-004, US1 scenario 3; two pages at 390 × 664 touch): as 2, but B, still behind, opens Menu → Leave race. A wins ("Winner · Busted"), B "Left" below. Rematch.
4. **Hidden and back in time** (SC-005, US2 scenario 7; three pages: A 1280 × 720 keyboard, B and C 360 × 640 touch, `?debug=1&seed=3`): everyone drives; C stops touching, hides its page about 10 s later and shows it again 12 to 18 s after hiding (22 to 28 s after its last touch); on showing, "Still there? n" is read (idle 1 320 to 1 680), a joystick touch cancels it, C still races in its own car and its mark catches up (`race.idle.mark`). Rematch.
5. **Hidden too long** (SC-005, US2 scenario 8; the same three pages): C hides and stays hidden 35 s after its last command. Every page, C's included once shown, has C out "Stopped driving" on the same race tick with the same mark (`online.race.entries[]`: `endKind`, `tick`, `day`, `distance` equal on the three pages); C watches. Rematch.
6. **Presentation** (SC-006): the warning and the line in both forms with Reduce effects on (appearing and going at once, `opacity` 1 on the first frame); the rows' "{n} left" / "faltam {n}"; the standings in English and in Portuguese with every reason that occurred, screenshots at 1280 × 720, 800 × 280, 667 × 331 and 360 × 640 (`online.standings.form`, every row's `cut` false); "Furthest of all" announced to the busted winner of run 1 and to nobody who stopped driving; 0 console errors on every page.

Not run (unit only): the 40 s release of an away seat nobody carries; two busts on one tick; a dropped page's 30 s release (SC-002's unit test).
