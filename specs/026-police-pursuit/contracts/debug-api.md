# Contract: `window.__dawn` for the police pursuit and the speed traps

Installed only with `?debug=1`; frozen and read-only (constitution III). It extends the contracts of specs 005, 007, 008, 012, 014, 021 and 025: every field there keeps its meaning. No call and no URL flag is added: reach a pursuit or a trap with `?seed`, `?day`, `pause()` and `step()`.

## `race` (the race on top, as today)

```ts
interface PursuitSnapshot {
  /** The hit police car's id (a trap car's id is 2²⁶ + its road day). */
  readonly vehicleId: number;
  readonly start: number;
  /** start + 900. */
  readonly end: number;
  /** Ticks left while under way, else 0. */
  readonly ticksLeft: number;
  /** start ≤ tick < end and the race not busted by it. */
  readonly underWay: boolean;
}

interface TrapSnapshot {
  readonly roadDay: number;
  /** Metres along the road of the trap car's centre and of the sign. */
  readonly place: number;
  readonly signPlace: number;
  /** place − the car's distance. */
  readonly ahead: number;
  readonly limit: 120;
}

race.police: {
  /** The latest pursuit, kept after its end, or null. */
  readonly pursuit: PursuitSnapshot | null;
  /** The next trap ahead of the car's centre (null on a race with no traffic). */
  readonly nextTrap: TrapSnapshot | null;
  readonly fines: number;
  readonly lastFine: { readonly tick: number; readonly roadDay: number; readonly added: number } | null;
};
race.result: { …spec 007's fields, readonly reason: 'sunrise' | 'busted' } | null;
```

## `police` (as drawn, every screen that draws a race)

```ts
interface Rect { readonly x: number; readonly y: number; readonly width: number; readonly height: number; }

police: {
  readonly pursuer: { readonly shown: boolean; readonly gap: number; readonly rect: Rect | null };
  /** Ids of the drawn vehicles whose light bar flashes now (the pursuer is -1). */
  readonly flashing: readonly number[];
  readonly trapCar: { readonly shown: boolean; readonly rect: Rect | null };
  readonly sign: {
    readonly shown: boolean;
    readonly rect: Rect | null;
    /** "Radar 120". */
    readonly text: string;
    /** CSS px of the text as drawn. */
    readonly textPx: number;
    /** The label's opacity: 1, less in fog, never below 0.5. */
    readonly opacity: number;
  };
} | null;
```

Each entry of `drawnVehicles` gains `lightBar: 'red' | 'blue' | 'dark' | null` (null for a vehicle with no light bar).

## `fineNotice`

```ts
fineNotice: { readonly text: string; readonly rect: Rect; readonly ticksLeft: number } | null;
```

## `audio.race` (spec 012's block)

- `siren`: `{ playing: boolean; level: number }`, `level` after the volume and the mute, like every sound.
- `events.fine` and `played.fine`: the fine's event and play counts.

## Online (spec 014's blocks)

- `online.race.players[].status` may be `'busted'`; `online.race.players[].endKind`: `'out' | 'busted' | 'won' | 'released' | null`.
- `online.standings.rows[].mark`: `'winner' | 'busted' | ''`.
- `online.notice.text` reads "Busted on day {n}" for a bust.
