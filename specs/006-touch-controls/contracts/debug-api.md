# Contract: `window.__dawn` for the touch controls

Installed only with `?debug=1`; frozen and read-only (constitution III). This contract extends [spec 005's contract](../../005-traffic-overtakes/contracts/debug-api.md) and, through it, specs 001 to 004's: every field there keeps its meaning. No call is added: Web QA drives the controls with real touch input. CSS px from the viewport's top left.

## Snapshot additions

```ts
interface DebugSnapshot {
  // every field of spec 005: as before
  readonly settings?: SettingsSnapshot & {
    /** The brake's side; 'left' unless swapped in Options. */
    readonly brakeSide: 'left' | 'right';
  };
  readonly viewport?: ViewportSnapshot & {
    /** 'landscape' when width ≥ height, else 'portrait'. */
    readonly orientation: 'portrait' | 'landscape';
  };
  /** On every screen except no-webgl. */
  readonly touch?: TouchSnapshot;
}

interface TouchSnapshot {
  /** The page has had its first finger touch (FR-001). */
  readonly on: boolean;
  /** Same as settings.brakeSide. */
  readonly side: 'left' | 'right';
  /** The device's safe-area insets; all 0 where the browser reports none. */
  readonly safeArea: { readonly top: number; readonly right: number; readonly bottom: number; readonly left: number };
  /** The brake button as drawn while the race is on top with touch on; null otherwise. */
  readonly brake: null | {
    readonly rect: { readonly x: number; readonly y: number; readonly width: number; readonly height: number };
    readonly label: string;
    readonly pressed: boolean;
  };
  /** The joystick as drawn while a finger holds it on the race; null otherwise. */
  readonly joystick: null | {
    readonly centre: { readonly x: number; readonly y: number };
    readonly knob: { readonly x: number; readonly y: number };
    readonly ringRadius: number;
    readonly knobRadius: number;
    /** The whole steering it gives now, −15 to 15. */
    readonly steer: number;
  };
  /** The horizon line used to keep the ring below it (camera.horizonShare × height). */
  readonly horizonY: number;
}
```

`menu.buttons[].id` may also be `'sides'` (the options screen with touch on). `race.input` (spec 002) keeps its meaning: the last command the race consumed, whatever gave it.
