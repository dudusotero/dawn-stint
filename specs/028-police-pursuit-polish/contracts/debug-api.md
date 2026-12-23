# Contract: `window.__dawn` for the police pursuit polish

Installed only with `?debug=1`; frozen and read-only (constitution III). It extends spec 026's contract ([../../026-police-pursuit/contracts/debug-api.md](../../026-police-pursuit/contracts/debug-api.md)) and those it extends: every field there keeps its meaning unless changed below. No call and no URL flag is added: reach a hit with `?seed`, `?day`, `pause()` and `step()`. Places are metres along the road (`place`) and across it (`offset`, positive to the left, as `race.car.offset`).

## `race` (the race on top)

```ts
race.police: {
  …spec 026's fields,
  /** The ids of every vehicle whose crash started a pursuit, in order (FR-001). */
  readonly outOfRace: readonly number[];
};
```

`race.traffic.vehicles` never lists an id of `race.police.outOfRace` (the player's own race); while watching, `race` is the followed player's as today and keeps that car.

## `police` (as drawn)

```ts
police: {
  readonly pursuer: {
    readonly shown: boolean;
    /** The hit vehicle's id, or null when not shown. */
    readonly id: number | null;
    /** 'start' | 'chase' | 'leaving' | 'arrest', or null when not shown. */
    readonly stage: 'start' | 'chase' | 'leaving' | 'arrest' | null;
    /** At the drawn race tick (the last whole tick; `step(1)` reads one per tick). */
    readonly place: number;
    readonly offset: number;
    /** m/s. */
    readonly speed: number;
    /** Degrees, positive toward its left. */
    readonly lean: number;
    /** The car's centre minus the pursuer's, metres (spec 026's `gap`). */
    readonly gap: number;
    readonly rect: Rect | null;
  };
  /** Ids of the drawn vehicles whose light bar flashes now: the pursuer's own id (no longer −1). */
  readonly flashing: readonly number[];
  …spec 026's trapCar and sign,
  /** The arrest scene, or null when none runs or ran on this race. */
  readonly scene: {
    /** 0 to 180, loop ticks after the busting tick. */
    readonly tick: number;
    readonly bustTick: number;
    readonly skipped: boolean;
    /** True once tick 180 was reached or the scene was skipped. */
    readonly over: boolean;
    /** The car as drawn. */
    readonly car: { readonly place: number; readonly offset: number; readonly speed: number };
    /** The camera's aim point along the road, metres. */
    readonly aim: number;
    readonly caption: { readonly text: string; readonly rect: Rect | null; readonly opacity: number; readonly px: number };
  } | null;
};
```

`trapCar.shown` is false once its trap car started a pursuit (it is drawn as the pursuer).

## `getaway` (the notice, every screen that draws a race)

```ts
getaway: { readonly text: string; readonly rect: Rect; readonly ticksLeft: number } | null;
```

Shown for 180 race ticks from a clean `pursuit.end`, in the fine notice's place; null while watching, when a newer fine holds the place, or outside the 180 ticks.

## `audio.race`

`siren.level` follows the new share (1/60 at the hit tick, full from the hit + 59, falling to 0 by scene tick 90); `engine`, `wind` and `tyres` levels fall to 0 by scene tick 120.

## Online

During the busted player's scene `police.scene` is not null and `online.watching` and `online.notice` are null; after it, today's fields.
