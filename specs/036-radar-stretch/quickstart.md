# Quickstart: Controlled radar stretch and the radar's nitro

## Checks

```sh
pnpm install
pnpm lint && pnpm typecheck && pnpm test && pnpm build
TRAP_BALANCE=1 pnpm exec vitest run tests/balance/trap-balance.test.ts   # SC-006, writes trap-balance.md
```

## Quick addresses (`pnpm preview`, then Play; `pause()` and `step(n)` to reach a tick)

The brake script is spec 031's: from the sign, hold the brake while above 110 km/h and release under 100. The ticks are pinned by `tests/core/radar-stretch.test.ts`; see the PR for the addresses found again on the build.

| Case | Address | Drive | Expect |
|---|---|---|---|
| By day, over | `?debug=1&day=2&seed=9` | no key | fined at the line, `lastFine.shown` the top (200) |
| By day, clean | `?debug=1&day=3&seed=9` | brake script | clean, `lastPass.reward` 1, "Radar: OK", a tank fills, `played.radarNitro` 1 |
| Full tanks | add `&nitro=2` | brake script | clean, `reward` 0, nothing fills, no cue |
| At night | add `&tod=0.8` to either | as above | the band seen at 40 m with the light floor |
| In fog | `?debug=1&day=3&seed=19` (over) or `&seed=23` (clean) | no key / brake script | the band seen where the lane lines are |
| Rear-ended in the stretch | `?debug=1&day=2&seed=1` | brake script | line reading 102, top 164, fined |

Read `race.police.stretch`, `scoreboard.radar` (`text`, `metres`, `state`), `police.stretchMark`, `race.nitro.count` and `achievements.progress.radarNitros` while stepping ([contracts/debug-api.md](./contracts/debug-api.md)).
