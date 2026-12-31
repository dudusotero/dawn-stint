# Debug API contract: Close passes in a row (spec 052)

Changes to `window.__dawn.snapshot()` with `?debug=1`; everything earlier stays unless removed here.

## `race.close`

Gains the chain (FR-001):

```ts
close: null | {
  // marks, open, last, passes, nitros as spec 039
  chain: { length: number; last: number | null };          // length 0 and last null with no chain
  ended: null | { length: number; tick: number; by: 'time' | 'crash' }; // the last chain that ended
};
```

## `closeWord`

Gains two fields (FR-004):

```ts
closeWord: {
  // shown, text, side, passedSide, rect, ticksLeft, opacity as spec 039
  chain: number;   // the chain number the word shows: 1 for "Close!", n for "Close! ×n"; 0 while hidden
  px: number;      // the size drawn: 20, 22, 24, 26 or 28 (stepped down where no place is clear); 20 with Reduce effects
};
```

## `closeTotal` (new)

```ts
closeTotal: {
  shown: boolean;
  text: string;            // "{n} in a row" / "{n} seguidos", '' while hidden
  chain: number;           // n, 0 while hidden
  side: 'left' | 'right' | null;
  rect: CssRect | null;
  px: number;              // 16
  ticksLeft: number;       // 60 down to 1, 0 while hidden
  opacity: number;
};
```

## `audio.race`

- `wind.swell` is removed (the wind no longer swells).
- `closeSound` (new): the last close-pass sound played since the race's first tick, or since the page's first press when that comes later:

```ts
closeSound: {
  last: null | {
    tick: number;     // the race tick of the close pass
    step: number;     // 0, 2, 4, 7 or 9
    chain: number;    // the tick's highest link
    level: number;    // CLOSE_GAIN after the volume ((volume / 100)²) and the mute
  };
  played: number;     // close-pass sounds played
};
```

- `events.closePass` counts ticks with close passes as before; `events.closeNitro` counts on the fifth mark's tick; `played.closeNitro` counts the collect cue when it plays, 9 race ticks later (0 if the race ended or the page started watching in between).

## `achievements.progress`

`close` gains `chain: number` (the chain's length now, for "Thread the needle").

## Unchanged

`?close=<0-4>` (spec 039) still sets the start marks; nothing sets a chain.
