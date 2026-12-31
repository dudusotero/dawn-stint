# Contract: debug API changes (spec 049)

`window.__dawn.snapshot()` with `?debug=1`. Everything not named here is unchanged. The DOM blocks follow the frames, not `step()`: after a `step(n)` wait one animation frame before reading `count` or `tips`.

## `count` (on `race`, the player's own race; null otherwise)

```ts
count: null | {
  mark: '3' | '2' | '1' | 'go' | null; // what shows at the drawn tick
  text: string | null;                 // "3", "2", "1", "Go!" / "Já!"
  rect: Rect | null;
  px: number | null;                   // the number's size (class minimums: 120 / 52 / 40)
  opacity: number;                     // 0 to 1; 1 at once with Reduce effects
  ticksLeft: number;                   // ticks until "Go!" goes (240 − tick), 0 after
  goal: null | {
    text: string;                      // "Day 1: overtake 40" / "Dia 1: ultrapasse 40"
    phase: 'shown' | 'shrinking';
    share: number;                     // 0 to 1 over ticks 180 to 209
    rect: Rect;
    px: number;                        // class minimums: 48 / 28 / 24
    opacity: number;
  };
  sizeClass: 'computer' | 'upright' | 'sideways';
  tipWaits: boolean;                   // no place for the steer tip beside the count (FR-003)
}
```

Null on the title drive, a `?day` start, while watching and once the count and the goal are gone (tick 240 and later).

## `tips` (on `race`; replaces spec 007's `tip`)

```ts
tips: {
  due: boolean;                        // the race was created with no saved best
  shown: null | {
    id: 'steer' | 'brake' | 'nitro' | 'quick';
    form: 'keys' | 'touch';
    text: string;                      // e.g. "Steer", "Drag to steer", "Nitro on a clear road"
    keys: string[];                    // the keycaps drawn (keys form), e.g. ["←", "→", "A", "D"]
    control: null | 'joystick' | 'nitro' | 'brake' | 'quick'; // the drawing (touch form)
    side: 'left' | 'right' | null;     // the drawing's side (touch form)
    rect: Rect;
    px: number;                        // text size (class minimums: 24 / 18 / 18)
    capPx: number;                     // keycap or drawing height (≥ 28)
    check: boolean;                    // the 30-tick check after it is done
    hiddenBy: null | 'crash' | 'notice';
  };
  stepped: null | 'nitro' | 'quick';   // stepped back for the brake tip
  quickTicks: number;                  // ticks the quick tip has been on screen (it goes at 480)
  done: string[];                      // the page's done list, in order; never saved
}
```

No flag forces the tips: start from empty storage (no `dawn-stint.best`).

## Other changes

- `race.idle.count` stays 0 on ticks 1 to 180 of an online race; with no command the race ends `stopped` on tick 1 980 (seed 1).
- `online.countdown` is removed (no wall-clock countdown); `online.room.phase` is `lobby` or `race`.
- `transition.raceMayTick` is removed: the race ticks from Play's press; `transition.phase` and `cameraT` stay. `step()` works during the handover; `pause()` stays sticky.
- `race.day.target` follows the new table (40, 60, 80, 100, 120, 135, 150, then 150).
- `daily.saved` is null for a stored record of format 1.
