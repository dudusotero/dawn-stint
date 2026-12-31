# Debug API changes: spec 048

Only `snapshot().race.weather.handling` changes:

| Field | Before | Spec 048 |
|---|---|---|
| `steerShare` | 1 − 0.5 × cover | unchanged |
| `release` | `at-once` at cover 0, else `turn` | always `turn` |
| `turnDegPerSecond` | 16 ÷ cover, null at cover 0 | the release's rate: 45 at cover 0, min(45, 16 ÷ cover) in snow |
| `sliding` | a snow release turn under way | a release turn under way, dry or snow |

Unchanged meaning: `race.input.steer` (the command's integer steering: 6, 9, 12, 15 for a held key), `race.car.angleToRoadDeg`, `race.car.surface`, `race.car.speed`.
