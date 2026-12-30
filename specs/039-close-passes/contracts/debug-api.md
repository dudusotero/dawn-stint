# Debug API contract: Close passes charge the nitro (spec 039)

Additions to `window.__dawn.snapshot()` with `?debug=1`; everything earlier stays.

## `race.close`

```ts
close: null | {
  marks: number;                                   // 0 to 4
  open: { id: number; gap: number; touched: boolean }[];
  last: null | { tick: number; vehicleId: number; side: 'left' | 'right'; lit: number };
  passes: number;                                  // close passes in the race
  nitros: number;                                  // nitros they added
};
```

## `race.traffic.vehicles[]`

Each gains `sideGap: number`: the distance across between the car's and the vehicle's facing sides (negative while they overlap across).

## `scoreboard.marks`

```ts
marks: null | {          // null while the nitro row is hidden or while watching
  shown: boolean;        // the marks stand in the slot (fewer than 2 kept, or the emptying under way)
  lit: number;           // marks drawn lit
  pop: number;           // index of the mark popping, −1 for none
  emptying: number;      // 0 to 1 while the fifth's marks empty
  rect: CssRect;         // the marks as drawn
  slot: CssRect;         // the slot shared with "FULL"
};
```

`scoreboard.nitro` (the accessible text) adds ", {m} of 5 close passes" while fewer than 2 are kept.

## `closeWord`

```ts
closeWord: {
  shown: boolean;
  text: string;           // "Close!" / "Fino!", '' while hidden
  side: 'left' | 'right' | null;   // the side it stands on
  passedSide: 'left' | 'right' | null;
  rect: CssRect | null;
  px: number;             // text size
  ticksLeft: number;      // 0 while hidden
  opacity: number;
};
```

## `closeStreak`

```ts
closeStreak: { shown: boolean; opacity: number; rect: CssRect | null };
```

## `audio.race`

`wind.swell`: the added wind level now (0 to 0.5 before the volume). `events.closePass`, `events.closeNitro` and `played.closeNitro` (the collect cue, `sound.canister`).

## `achievements.progress`

Gains `close: { weave: number[]; closeDay: number; steady: boolean }`.

## `?close=<0-4>`

With `?debug=1`: every offline race of the page starts with that many marks lit.
