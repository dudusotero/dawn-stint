# Debug view: four more achievements

Additions to `__dawn.snapshot()` with `?debug=1` (FR-006). Every other field keeps its meaning; spec 021's `achievements` block now lists fifteen identifiers.

| Field | Value |
|---|---|
| `achievements.progress` | While the player drives a race (single-player or their own online race), else null: `{ traps, roles, signals, crashFree }` |
| `achievements.progress.traps` | The traps counted toward `byTheBook` in this race (0 to any) |
| `achievements.progress.roles` | The roles overtaken today toward `emergencyConvoy`: a subset of `['ambulance', 'fireTruck', 'police']` in that order, emptied at each sunrise after its tick's passes |
| `achievements.progress.signals` | The overtakes of a signalling car or van in this race toward `signalReader` |
| `achievements.progress.crashFree` | No crash yet in this race as the rules have seen it; once false, `signalReader` cannot be earned in this race |
| `race.traffic.vehicles[].role` | `'ambulance'`, `'fireTruck'`, `'police'` or null, by FR-003's rule |
| `achievements.list.count` | "2 of 15" / "2 de 15" |

`cleanGetaway` needs nothing here beyond spec 026's `race.police.pursuit`. Nothing here gives or takes an achievement.
