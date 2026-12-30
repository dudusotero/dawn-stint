# SC-004: days completed before and after the carry-over

Spec 033's standard driver (smart nitro) on whole races from day 1 at the real targets, seeds 1 to 12, measured with `CARRYOVER_BALANCE=1 pnpm exec vitest run tests/balance/carryover-balance.test.ts`. "Before" is `main` at `c27c72c` (the rules before this change); "after" is this branch. The issue's 3, 4, 2, 2 / 6, 6, 4, 6 came from another, more careful driver and are context, not a target.

| Road (seed) | Days before | Days after | Carried into days 2, 3, … (after) |
|---|---|---|---|
| 1 | 1 | 1 | 3 |
| 2 | 1 | 2 | 25, 13 |
| 3 | 1 | 2 | 23, 10 |
| 4 | 1 | 2 | 24, 3 |
| 5 | 1 | 2 | 19, 9 |
| 6 | 1 | 2 | 17, 19 |
| 7 | 1 | 2 | 11, 4 |
| 8 | 1 | 2 | 9, 7 |
| 9 | 1 | 2 | 22, 8 |
| 10 | 1 | 1 | 1 |
| 11 | 1 | 1 | 17 |
| 12 | 1 | 3 | 18, 24, 2 |

Every road completes 1 day before and 1 to 3 after; no road completes fewer days after (the gate holds). Every race ends at a sunrise (no bust). "Head start" (20 or more carried) is reached on 5 of 12 roads; "On a roll" (3 sunrises in a row carrying) on 1 of 12: road 12, whose third sunrise (tick 32 400) carries 2 into day 4.
