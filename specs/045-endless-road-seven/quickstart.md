# Quickstart: "Endless road" at 7 days

## Unit tests

```sh
pnpm test -- tests/core/achievements.test.ts tests/save/achievements-store.test.ts
```

Expected: a sunrise completing 6 days does not give `days10`, 7 and 10 do; a saved best of 0, 1, 5, 6, 7 and 10 days gives 0, 1, 2, 2, 3 and 3 of `day1`, `days5`, `days10`; data saved with `days10` reads back as earned.

## Web QA (production build, `pnpm build` then `pnpm preview`)

1. SC-003: empty storage, `?debug=1&day=7&target=1&seed=<a seed that reaches the sunrise unbusted>`, Play, make one overtake, `pause()` and step to the sunrise: the notices `day1`, `days5`, `days10` ("Endless road") show in that order; again in Portuguese ("Estrada sem fim").
2. SC-004: storage with `dawn-stint.best` of 7 days and no `dawn-stint.achievements`, reload: no notice; Achievements shows "Endless road" earned with "Complete 7 days in one race" / "Complete 7 dias em uma corrida", whole in its row, at 360 × 640, 390 × 844, 844 × 390 and 1280 × 720 (and the PR's other sizes).
3. Storage with `dawn-stint.achievements` `["days10"]` and no best: the list shows "Endless road" earned.
