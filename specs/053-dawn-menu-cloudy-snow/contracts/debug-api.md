# Debug API contract: The menu stays at dawn, and the sky closes before the snow (spec 053)

Changes to `window.__dawn.snapshot()` with `?debug=1` (FR-008); everything earlier stays unless changed here.

## `day`

Gains the menu time:

```ts
day: {
  // share, seconds, phase, day, offsetShare as spec 004; on the menu they read the held menu time
  menuSeconds: number | null; // the menu time drawn, 0 to 12 (offset excluded), on the title screen and every screen over its drive; null elsewhere
};
```

`__dawn.setTimeOfDay(share)` on the menu computes its offset against the held menu tick, so the drawn day lands at `share` at any time after the opening.

## `sky`

The last frame drawn, with the closed sky applied (the colours, the lights and the shadows are the drawn ones):

```ts
sky: {
  // sun, moon, stars, colors, light, shadows as spec 004 (now after closeSky)
  closed: number;                       // the closed share as drawn, 0 to 1 (0 on the menu and with no weather)
  sun: { /* as spec 004 */ strength: number; covered: number }; // disc opacity (1 open, 0.4 at full cover) and the far layer's cover of the disc, 0 to 1
  front: {
    phase: 'none' | 'closing' | 'closed' | 'opening';
    shown: boolean;                     // the three strips drawn this frame
    drift: boolean;                     // false with Reduce effects
    layers: readonly {
      name: 'far' | 'middle' | 'near';
      top: number;                      // outline mean, sky's band units (0 horizon line, 1 top of the screen)
      offset: number;                   // sideways, band heights, never above 0
      opacity: number;
      color: RgbSnapshot;
    }[];
    firstTop: number;                   // the highest point of any layer's outline now, band units
    ridgeTop: number;                   // the highest point of the mountains and drawn outlines now, band units
  };
};
```

## `race.weather`

Gains the day's four moments (FR-003):

```ts
race.weather: {
  // now, cover, snow, fog, next, handling as specs 009 and 018
  sky: {
    share: number;                                   // the rules' tick's closed share (equals sky.closed after a frame)
    closeStart: { seconds: number; tick: number };   // seconds of the day; tick = the race tick of that moment on the current race day
    closed: { seconds: number; tick: number };
    openStart: { seconds: number; tick: number };
    open: { seconds: number; tick: number };
  };
};
```

## `snow`

`snow.flakes` and `effects.flakes` (the same number, spec 009) are 0 at every tick with Reduce effects on (FR-006).

## `menu` (car screen)

`menu.note` on `scene: 'car'`: `{ text: string; rect: Rect; px: number }`, the line as drawn (FR-007); null on other screens.
