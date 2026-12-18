# Quickstart: verifying online rooms and ghosts (spec 013)

## Where to play

- **PR preview (first choice)**: the PR's comment links `https://pr-<n>-dawn-stint.<subdomain>.workers.dev`, which carries the relay (research R3). If CI's Preview step failed (it never fails CI), use the local relay below and say so in the QA report.
- **Local relay (fallback)**: `pnpm preview` serves no relay. Instead:

```sh
pnpm install
pnpm preview:online        # vite build, then wrangler dev on http://127.0.0.1:8788 (dist + the Room object)
```

`wrangler dev` runs the local Worker emulator only: no login, nothing uploaded. Stop it with Ctrl+C. Open `http://127.0.0.1:8788/?debug=1` in two separate browser contexts.

## Unit tests

```sh
pnpm test   # tests/net/*.test.ts (nickname, room, protocol, ghost, markers), tests/core/online-determinism.test.ts, tests/ui/text.test.ts
```

## Web QA scenarios (spec SC-002 to SC-006)

Page A: 1280 × 720, keyboard. Page B: 390 × 844, touch. Separate browser contexts. Read `__dawn.snapshot().online` (contracts/debug-api.md).

1. **SC-002**: A presses Play together, types `Ana`, reload: the field shows `Ana`. A creates a room: `online.room.code`, `link`. B opens the link: `scene === 'online'`, no first screen. B types a nickname with a listed word, joins: A's `players[1].nickname === 'Driver 2'`, B's is its own. `startOffered` false on A while alone, true with B. A presses Start: both show `countdown` 3, 2, 1; both `race.tick` start together; same `seed`; same `race.traffic` at the same tick. A third context with `locale: 'pt-BR'` opening the link after Start: lobby, message of the next race, `Piloto 2`. Fresh lobby of three: the host leaves, the second player becomes host on both remaining pages.
2. **SC-003**: read A's ghost of B (`distance`, `offset`) and B's `race.car` at nearly the same time; correct by `speed × Δtick / 60`. Drive A through B's ghost: no crash, count unchanged. Host `?debug=1&seed=7&tod=0.8`: at 153 s the ghost is `drawn`, `opacity ≥ 0.4`. B 116 m+ ahead: A's `marker.text` like `B +130 m`, rect below `touch.horizonY`/`view.horizonShare`, off `scoreboard.rect` and the brake. `renderer.programs/geometries/textures` constant after the first ghost.
3. **SC-004**: `__dawn.pause()` on A: both ticks advance. Hide B (`Object.defineProperty(document,'visibilityState',{value:'hidden',configurable:true}); document.dispatchEvent(new Event('visibilitychange'))`), then close its socket by Playwright's WebSocket routing: A shows B `away: true`, distance rising for 10 s. Show B (restore the property, fire the event, let the socket reconnect): within 2 s B's `race.tick` within 6 of A's and B's car within 1 m of A's ghost of B. Close B's socket while visible: B reconnects to number 2. Reload B mid-race: B back on its car, tick within 6 of A's.
4. **SC-005**: host `?debug=1&target=1`: A overtakes one vehicle, B holds Brake: at tick 10 800 B's result screen shows `Back to the room`; A on day 2 has no ghost of B. Host `?target=150`: both end at the first sunrise; back to the lobby; A offered Start; the new race's seed differs.
5. **SC-006**: during the runs `messages.statusRate` 8 to 12 and `maxStatusBytes ≤ 100`; console clean; `localStorage` keys `dawn-stint.settings` (with `nickname`) and `dawn-stint.best` only.
