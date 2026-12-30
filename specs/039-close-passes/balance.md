# Balance: close passes (SC-004)

Measured with `tests/balance/close-balance.test.ts` (`CLOSE_BALANCE=1`, research R7) on the core of this build: the rules the page runs, fed one command per tick as a page does (deterministic, so the browser gives the same numbers). Each day is driven from its sunrise with day 1's target set to 1, so a missed target never ends the day early. Both drivers press a nitro whenever one is kept and nothing is close ahead, so a tank is rarely full and almost every close pass lights a mark.

- **late**: spec 033's balance driver, which never looks for close passes, changing lanes only once the vehicle ahead is within 30 m.
- **seeker**: the same driver, which, settled in its lane with clear road, steers to pass a slower vehicle in the next lane about 0.3 m from its side.

## 2 roads (seeds 1 and 2), as SC-004 asks

| Driver | Day | Close passes | Nitros from close passes | Close passes with 2 kept | Overtakes | Crashes | Busted |
|---|---|---|---|---|---|---|---|
| late | 1 | 7.0 | 1.0 | 0.0 | 86.5 | 2.0 | 0 |
| late | 2 | 14.5 | 2.5 | 0.0 | 76.5 | 1.5 | 0 |
| seeker | 1 | 17.0 | 3.0 | 0.0 | 75.0 | 7.0 | 0 |
| seeker | 2 | 20.0 | 3.5 | 0.0 | 73.5 | 5.0 | 0 |

## 20 roads (seeds 1 to 20), for a steadier mean

| Driver | Day | Close passes | Nitros from close passes | Close passes with 2 kept | Overtakes | Crashes | Busted |
|---|---|---|---|---|---|---|---|
| late | 1 | 10.1 | 1.6 | 0.0 | 84.8 | 1.9 | 1 |
| late | 2 | 12.7 | 2.0 | 0.0 | 77.7 | 2.8 | 0 |
| seeker | 1 | 17.1 | 3.0 | 0.0 | 77.3 | 4.5 | 1 |
| seeker | 2 | 18.9 | 3.4 | 0.0 | 77.5 | 4.6 | 0 |

"Busted" is the number of roads on which the day ended in a bust; every other column is a mean per road.

## Against the issue and SC-004's limits

- The issue's study: 15 and 44 close passes and 98 and 95 overtakes a day. Here the late driver makes 7 to 14.5 close passes a day (10 to 13 over 20 roads), close to the issue's 15; the seeker makes 17 to 20, well under the issue's 44, because it only seeks with clear road ahead and in its own lane's neighbour. Overtakes are 74 to 87 a day for both, under the issue's 95 to 98 since these drivers brake behind traffic.
- First limit: the late driver makes at least 5 close passes a day on every road set (7.0 and 14.5 on the 2 roads). Met.
- Second limit: the two drivers' overtakes a day differ by 13.3 % on day 1 and 3.9 % on day 2 on the 2 roads (8.8 % and 0.3 % over 20 roads), within 15 %. Met.
- So the build does not go to the owner on the constants: `CLOSE_GAP` 0.5 m and `CLOSE_PER_NITRO` 5 stand. The seeker crashes about twice as often as the late driver (4.5 to 7 a day against 1.5 to 2.8): driving close costs crashes, which is the trade the feature asks for.
