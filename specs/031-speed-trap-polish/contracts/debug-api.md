# Contract: `window.__dawn` for the speed trap polish

Installed only with `?debug=1`; frozen and read-only (constitution III). It extends spec 028's contract ([../../028-police-pursuit-polish/contracts/debug-api.md](../../028-police-pursuit-polish/contracts/debug-api.md)), spec 030's and those they extend: every field keeps its meaning unless changed below. No call and no URL flag is added: reach a trap with `?seed`, `?day=2`, `pause()` and `step()`, holding keys between steps. Places are metres along the road (`place`) and across it (`offset`, positive to the left, as `race.car.offset`). `Rect` is CSS px `{ x, y, width, height }`.

## `race` (the race on top)

```ts
race.police: {
  …spec 026's and 028's fields,
  /** Spec 026's last fine, with the speedometer's reading on the fining tick (FR-004). */
  readonly lastFine: null | { readonly tick: number; readonly roadDay: number; readonly added: number; readonly shown: number };
  /** The latest trap passed, fined or not (FR-005). */
  readonly lastPass: null | { readonly tick: number; readonly roadDay: number; readonly shown: number };
  /** The road day of the officer who busted the car, else null (FR-006). */
  readonly officerHit: number | null;
  /** The next trap's officer (FR-003), as the rules place it. */
  readonly nextOfficer: { readonly roadDay: number; readonly place: number; readonly offset: number; readonly along: number; readonly across: number; readonly ahead: number };
};
```

`race.result.reason` stays `busted` after an officer hit; `race.crash.last` is not changed by it.

## `police` (as drawn)

```ts
police: {
  …spec 026's, 028's and 030's fields,
  readonly officer: null | {
    readonly roadDay: number;
    /** The rules' place and footprint (as `race.police.nextOfficer`). */
    readonly place: number;
    readonly offset: number;
    readonly footprint: { readonly along: number; readonly across: number };
    readonly shown: boolean;
    readonly pose: 'standing' | 'leaping' | 'clear';
    /** The drawn officer's offset now (it leaps beyond the barrier). */
    readonly drawnOffset: number;
    /** True if, on any tick of this race, the drawn officer and the drawn car overlapped (must stay false). */
    readonly everOverlapped: boolean;
    readonly heightPx: number;
    readonly rect: Rect | null;
  };
  readonly flash: {
    /** Flashes drawn in this race. */
    readonly count: number;
    readonly ticksLeft: number;
    readonly rect: Rect | null;
    /** The largest share of the screen any frame of the flash covered, 0 to 1. */
    readonly screenShare: number;
  };
  /** Spec 026's sign, now two labels (FR-001). */
  readonly sign: null | {
    readonly ahead: number;
    readonly rect: Rect;
    readonly belowHorizon: boolean;
    readonly limit: { readonly text: '120'; readonly px: number };
    readonly plate: { readonly text: string; readonly px: number };
    readonly contrast: number;
    readonly opacity: number;
  };
  readonly scene: null | {
    …spec 030's fields,
    /** The scene's pursuer: the trap car (`2²⁶ + road day`) after an officer bust with no pursuit under way. */
    readonly pursuerId: number | null;
  };
};
```

## `scoreboard.radar`

```ts
scoreboard.radar: {
  readonly shown: boolean;
  readonly state: 'over' | 'within' | null;
  readonly text: string;
  readonly mark: 'warning' | 'check' | null;
  /** The colour as drawn, `#rrggbb`. */
  readonly colour: string | null;
  readonly px: number;
  readonly rect: Rect | null;
};
```

## `fineNotice` (changed)

```ts
fineNotice: null | {
  /** Which notice holds the place now, the newest of the three. */
  readonly kind: 'fine' | 'ok' | 'getaway';
  /** "168 km/h: +10", "Radar: OK" or spec 028's getaway text. */
  readonly text: string;
  readonly ticksLeft: number;
  readonly px: number;
  readonly rect: Rect;
};
```

`getaway` keeps its own block as spec 028 has it.
