# Balance: close passes in a row (spec 052 SC-006)

Measured on the build of this branch with spec 039's two drivers (`tests/balance/close-balance.test.ts`, `CLOSE_BALANCE=1 CLOSE_SEEDS=20`): the careful ("late") driver changes lanes only once the vehicle ahead is near and never looks for close passes; the seeker steers to pass about 0.3 m from the vehicle it overtakes, only with 40 m of clear road. 20 roads (seeds 1 to 20), days 1 and 2, each day a race of its own from that day's sunrise. A chain links close passes at most `CHAIN_TICKS` (240) ticks apart; the longest chain of a day is the highest length the chain reached on a tick of it.

The careful driver reaches a chain of 6 on none of its 40 days (its longest is 3, once), so by SC-006 the build goes to the owner with `CHAIN_TICKS` and `NEEDLE_NEEDED` unchanged, as the spec's Assumptions foresaw: the bots are crude (the seeker makes about 15 close passes a day against the 44 of the owner's own study in issue #166), so "never" for them is not "never" for a player who looks for close passes.

| Driver | Day | Close passes | Nitros from close passes | Close passes with 2 kept | Overtakes | Crashes | Busted |
|---|---|---|---|---|---|---|---|
| late | 1 | 3.8 | 0.3 | 0.0 | 88.8 | 1.7 | 0 |
| late | 2 | 5.0 | 0.6 | 0.0 | 77.8 | 3.0 | 1 |
| seeker | 1 | 16.6 | 3.0 | 0.0 | 82.2 | 4.5 | 1 |
| seeker | 2 | 14.3 | 2.5 | 0.0 | 79.1 | 3.7 | 0 |

| Driver | Days | Close passes a day | Longest chain (min to max) | Days with 3 | Days with 6 | Days with 10 |
|---|---|---|---|---|---|---|
| late | 40 | 4.4 | 1 to 3 | 1 | 0 | 0 |
| seeker | 40 | 15.4 | 1 to 4 | 15 | 0 | 0 |

| Driver | Road | Day | Close passes | Longest chain |
|---|---|---|---|---|
| late | 1 | 1 | 6 | 1 |
| late | 2 | 1 | 7 | 1 |
| late | 3 | 1 | 3 | 1 |
| late | 4 | 1 | 1 | 1 |
| late | 5 | 1 | 6 | 2 |
| late | 6 | 1 | 7 | 2 |
| late | 7 | 1 | 3 | 1 |
| late | 8 | 1 | 5 | 1 |
| late | 9 | 1 | 2 | 1 |
| late | 10 | 1 | 1 | 1 |
| late | 11 | 1 | 2 | 1 |
| late | 12 | 1 | 4 | 1 |
| late | 13 | 1 | 4 | 1 |
| late | 14 | 1 | 2 | 1 |
| late | 15 | 1 | 6 | 1 |
| late | 16 | 1 | 2 | 1 |
| late | 17 | 1 | 4 | 1 |
| late | 18 | 1 | 2 | 1 |
| late | 19 | 1 | 3 | 1 |
| late | 20 | 1 | 5 | 1 |
| late | 1 | 2 | 5 | 1 |
| late | 2 | 2 | 8 | 1 |
| late | 3 | 2 | 3 | 1 |
| late | 4 | 2 | 5 | 1 |
| late | 5 | 2 | 3 | 1 |
| late | 6 | 2 | 3 | 1 |
| late | 7 | 2 | 7 | 2 |
| late | 8 | 2 | 4 | 1 |
| late | 9 | 2 | 4 | 1 |
| late | 10 | 2 | 4 | 1 |
| late | 11 | 2 | 3 | 2 |
| late | 12 | 2 | 7 | 1 |
| late | 13 | 2 | 8 | 2 |
| late | 14 | 2 | 2 | 1 |
| late | 15 | 2 | 2 | 1 |
| late | 16 | 2 | 7 | 1 |
| late | 17 | 2 | 7 | 1 |
| late | 18 | 2 | 11 | 3 |
| late | 19 | 2 | 5 | 1 |
| late | 20 | 2 | 3 | 1 |
| seeker | 1 | 1 | 21 | 3 |
| seeker | 2 | 1 | 10 | 2 |
| seeker | 3 | 1 | 16 | 3 |
| seeker | 4 | 1 | 15 | 2 |
| seeker | 5 | 1 | 13 | 2 |
| seeker | 6 | 1 | 24 | 4 |
| seeker | 7 | 1 | 13 | 3 |
| seeker | 8 | 1 | 22 | 2 |
| seeker | 9 | 1 | 16 | 3 |
| seeker | 10 | 1 | 15 | 2 |
| seeker | 11 | 1 | 17 | 2 |
| seeker | 12 | 1 | 20 | 3 |
| seeker | 13 | 1 | 14 | 1 |
| seeker | 14 | 1 | 18 | 3 |
| seeker | 15 | 1 | 16 | 2 |
| seeker | 16 | 1 | 20 | 2 |
| seeker | 17 | 1 | 15 | 3 |
| seeker | 18 | 1 | 16 | 4 |
| seeker | 19 | 1 | 17 | 3 |
| seeker | 20 | 1 | 14 | 2 |
| seeker | 1 | 2 | 16 | 2 |
| seeker | 2 | 2 | 15 | 2 |
| seeker | 3 | 2 | 16 | 2 |
| seeker | 4 | 2 | 7 | 2 |
| seeker | 5 | 2 | 13 | 3 |
| seeker | 6 | 2 | 16 | 2 |
| seeker | 7 | 2 | 18 | 2 |
| seeker | 8 | 2 | 16 | 3 |
| seeker | 9 | 2 | 18 | 4 |
| seeker | 10 | 2 | 11 | 2 |
| seeker | 11 | 2 | 9 | 2 |
| seeker | 12 | 2 | 15 | 2 |
| seeker | 13 | 2 | 10 | 2 |
| seeker | 14 | 2 | 17 | 2 |
| seeker | 15 | 2 | 17 | 3 |
| seeker | 16 | 2 | 12 | 2 |
| seeker | 17 | 2 | 16 | 2 |
| seeker | 18 | 2 | 19 | 3 |
| seeker | 19 | 2 | 15 | 2 |
| seeker | 20 | 2 | 10 | 2 |
