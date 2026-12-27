# Debug API contract: Controlled radar stretch (spec 036a)

Additions to `window.__dawn.snapshot()` with `?debug=1`; everything earlier stays.

## `race.police`

```ts
stretch: null | {
  roadDay: number;     // the trap's road day
  start: number;       // the stretch's start place (trap place − 100), metres
  top: number;         // highest speedometer reading so far
  over: boolean;       // top > 120
  toLine: number;      // trap place − the car's distance, metres
};
lastPass: null | { tick; roadDay; shown; top: number; reward: 0 | 1 };
lastFine: null | { tick; roadDay; added; shown };  // shown = the stretch's top
```

## `scoreboard.radar`

Gains `metres: number | null`: the metres written in the row ("Radar 120 · {metres} m"), null while hidden. `state` is `over` while the stretch is over or the speedometer reads above 120.

## `police.stretchMark`

```ts
stretchMark: {
  shown: boolean;           // a band is placed in the drawn stretch
  roadDay: number | null;
  place: number | null;     // its place along the road (trap place − 100)
  ahead: number | null;     // place − the drawn car's distance
  rect: CssRect | null;     // its four corners projected, null when off screen or parked
};
```

## `achievements.progress`

Gains `radarNitros: number` (nitros added by clean stretches in the driven race).

## `audio.race`

`events.radarNitro` and `played.radarNitro`: a nitro added by a radar's line, played with `sound.canister`.

## `?nitro=<0-2>`

Unchanged (spec 035): sets the start count of offline races, for the full-tank and empty-tank cases.
