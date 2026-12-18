# Contract: debug API additions (spec 014)

`snapshot().online` (spec 013's contract) gains the fields below. Slice 1 delivers `race` and `standings`, slice 2 `rows`, `watching` and `notice`.

```ts
online: {
  // … spec 013's fields …
  race: null | {                    // the room's current or last race, from the table received
    id: number; phase: 'open' | 'closing' | 'finished'; raced: boolean;   // raced: this page took part
    entries: {
      number: number; nickname: string; color: string;
      status: 'racing' | 'eliminated' | 'winner';   // 'winner' once finished
      day: number | null;           // the day they went out; null while racing and for the winner
      days: number | null; distance: number | null; overtakes: number | null;  // null while racing
      own: boolean | null;          // told by that player's own page
    }[];
  };
  standings: null | {               // null when not shown
    heading: string;
    rows: { place: number; number: number; nickname: string; color: string; days: string; distance: string;
            winner: string /* 'Winner' or '' */; own: boolean; rect: Rect }[];
    best: string; newBest: string; trophy: string; message: string;   // '' when not shown; `trophy` was removed by spec 021 (achievements)
    rematchOffered: boolean; rect: Rect; textPx: number;
  };
  rows: { place: number; number: number; nickname: string; color: string; text: string /* '12' or 'Out · day 1' */;
          own: boolean; racing: boolean; distance: number; tick: number; rect: Rect; textPx: number }[];  // [] when not shown
  watching: null | {
    number: number; nickname: string; text: string /* 'Watching Ana' */; color: string;
    tick: number; distance: number; offset: number;   // as drawn, at this race tick
    label: Rect; previous: Rect; next: Rect; menu: Rect;
  };
  notice: null | { text: string; days: string; distance: string; newBest: string; msLeft: number; rect: Rect };
}
```

- In slice 1 an eliminated player's page waiting for the end has `scene` `result` with spec 007's `result` block and `menu.buttons` with `menu` only.
- On the standings `scene` is `result`, the `result` block is absent, and `menu.buttons` has `rematch` (only when offered) and `menu`.
- While watching, `scene` is `race` and `race` describes the watched race: `status: 'running'`, the followed player's `car.distance`, `car.speed` and `day`. `ghosts` includes the followed player with `gap` 0, and `touch.brake` is null.
- `pause()` and `step()` still do nothing during an online race, watching included. `startOffered` is the lobby's Start, as before. `Rect` is `RectSnapshot` of `src/debug/api.ts`.
