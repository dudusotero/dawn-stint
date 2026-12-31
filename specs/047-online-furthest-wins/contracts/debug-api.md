# Contract: debug API additions (spec 047)

`window.__dawn.snapshot()` with `?debug=1`. Everything not named here is unchanged. As with every DOM block, after a race tick wait one animation frame before reading what is drawn.

## `race.idle` (the race the page drives or watches)

```ts
idle: null | {
  count: number;          // 0 to 1 799 while racing (1 800 on the ending tick), idle ticks in a row
  ever: boolean;          // a command since the start
  driven: boolean;        // ever && count < 600
  mark: { day: number; distance: number };
  warnAt: 1200;
  outAt: 1800;
}
```

Null in a race alone, the race of the day, the title drive and `?race=1` (their `RaceState` has no `idle`). While watching, the followed player's from their status or their away car. `race.result.reason` may be `'stopped'`. `race.input.held` (spec 033's `race.input` block) reports the last command's held flag as the adapters gave it.

## `stillThere` (the player's own page, online)

```ts
stillThere: null | {
  shown: boolean;
  n: number;              // 10 down to 1
  text: string;           // "Still there? 10" / "Ainda está aí? 10"
  rect: Rect;
  px: number;             // ≥ 24
  opacity: number;        // 1 once faded in; 1 at once with Reduce effects
}
```

Null outside an online race the page drives and while watching.

## `missingLine` (online, from the tick the race comes down to one player behind the best mark)

```ts
missingLine: null | {
  shown: boolean;
  kind: 'pass' | 'needs' | 'stopped';
  whose: number;          // the last one racing
  own: boolean;           // drawn on that player's own page
  tenths: number | null;  // the best's shown km × 10 minus the player's (from the car's place on its own page), at least 1, for pass and needs
  seconds: number | null; // for stopped
  text: string;           // "0.5 km more to win", "Ana needs 0.5 km more to win", "Ana stopped driving: 17"
  best: { n: number; day: number; distance: number };
  rect: Rect;
  px: number;             // ≥ 14
  opacity: number;
}
```

## `online.race.entries[]` (the table)

- `status`: `'racing' | 'eliminated' | 'busted' | 'stopped' | 'left' | 'winner'`.
- `endKind`: adds `'stopped'`.
- `day`: the mark's day (also for the winner now); `days`: `day − 1`; `distance`: the mark's; `overtakes`: always a number once ended.
- `phase: 'closing'` gains `best: { n, day, distance } | null` beside it (`online.race.best`).

## `online.standings`

- `form`: `'below' | 'beside' | 'two-line'`.
- Each row: `days`, `distance`, `overtakes` ("1 overtake", "12 ultrapassagens"), `reason` (the drawn text: "Winner", "Winner · Busted", "Target missed", "Stopped driving", "Left", in the page's language), `kinds` (`('winner' | 'busted' | 'missed' | 'stopped' | 'left')[]`), `twoLine` (the overtakes and reason under the name), `cut` (true if any cell's text is wider than its box), `rect`. `winner` and `mark` stay for spec 014's and 026's scenarios (`mark` `'winner' | 'busted' | 'stopped' | 'left' | ''`).

## `online.rows[]`

- `text`: "48 left" / "faltam 48" for a racing player; "Out · day 1", "Busted · day 1", "Stopped · day 1", "Left · day 1" for an ended one.

## `online.notice`

- `text` may read "Stopped driving on day 1" / "Parou de dirigir no dia 1".

## `achievements`

- The `onlineWin` row's name is "Furthest of all" / "Mais longe de todos"; its id is unchanged.
