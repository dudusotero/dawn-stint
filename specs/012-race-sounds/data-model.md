# Data model: Sounds and the ambience of each hour

Nothing here is in `src/core/` or in `RaceState`; everything is presentation, computed from the rules' state.

## RaceMix (pure, `src/audio/race-mix.ts`)

The sounds of one race tick at volume 100%, before the master gain.

| Field | Type | Rule |
|---|---|---|
| `engine.pitch` | number | `1 + v / 40`, v the car's speed clamped to 0 to 40 |
| `engine.level` | number | `0.25 + 0.25 × v / 40` |
| `wind` | number | `0` for v ≤ 1, else `0.35 × ((v − 1) / 39)²` |
| `tyres.kind` | `'asphalt' \| 'shoulder' \| 'snow' \| 'none'` | snow (weather snow at the tick, v > 0), else shoulder (surface shoulder, v > 0), else asphalt (brake with control, v > 8), else none |
| `tyres.level` | number | `0.3 × v / 40` (shoulder `0.35 × v / 40`), 0 for none |
| `scrape` | number | `0.4 × (0.4 + 0.6 × v / 40)` while the surface is `barrier` and v > 0, else 0 |
| `ambience.inForce` | `DayPhase` | `timeOfDay(tick, dayOffset).phase` |
| `ambience.levels` | per phase | 0.2 for the phase in force; inside the 360 ticks before the next phase start the incoming rises linearly to 0.2 and the outgoing falls by as much |

An ended race (`result !== null`) has every level 0.

## RaceEvents (pure)

`raceEvents(before, after)` → `{ crash, barrier, target, dayTurn, end }`, booleans, as research R2. Counts are kept by the adapter per race and reset when a race begins.

## RaceSoundView (adapter state, snapshot `audio.race`)

The mix times `masterGainFor(volume, muted)`, the `playing` flags (context running, sounds on, level > 0), the event counts, the cues played, the last event and the 13 sources ([contract](./contracts/debug-api.md)).

## Sound keys (manifest)

13 `SoundSource`s with `url: null` (owner's decision: generated in code). Kinds: looping (engine, wind, three tyres, barrier, four ambiences) and one-shot (crash, target, dayTurn).
