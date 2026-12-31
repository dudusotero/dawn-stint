# Debug API: The end of a race says why

Additions to `window.__dawn.snapshot()` with `?debug=1`. Rects are CSS px `{ x, y, width, height }` as drawn. The DOM follows the frames: after a `step(n)` wait one animation frame before reading these blocks.

## `pursuitNotice` (on a race screen; null when nothing shows)

```ts
pursuitNotice: null | {
  kind: 'pursuit' | 'getaway';
  text: string;            // "Police! Don't crash: 15" / "You got away!" as drawn
  seconds: number | null;  // {s} for 'pursuit', null for 'getaway'
  ticksLeft: number;       // to the pursuit's end, or of the getaway's 180
  rect: Rect;
  px: number;
  opacity: number;         // computed opacity (under 1 during the 200 ms fade)
  entering: boolean;       // the fade-in class is on (never with Reduce effects)
  second: null | { kind: 'fine' | 'ok'; text: string; rect: Rect };
  secondWaits: boolean;    // a fine notice is due but has no clear second place
}
```

Spec 026's `fineNotice` and spec 028's `getaway` stay as they were (they describe the one place outside a pursuit; during a pursuit `fineNotice` gives the second place's notice).

## `result` (on the offline result screen) gains

```ts
reason: null | { kind: 'pursuit' | 'officer' | 'target'; text: string; rect: Rect };
tip: { id: 'pursuit' | 'trap' | 'crashes' | 'nitro' | 'close' | null; text: string; rect: Rect | null; leftOut: boolean };
form: 'stacked' | 'side';
crashesLastDay: number;
```

`newBest` and `newBestText` are unchanged; `newBest` is now false for the first result on a device.

## `online.notice` gains

```ts
reason: string;       // '' for stopped driving
tip: string;          // '' when none applies or left out
tipLeftOut: boolean;  // a tip applies but had no room (the four lowest sizes)
lengthMs: 4000 | 8000;
```

`msLeft` (present) counts down from `lengthMs`.

## `missingLine` gains

```ts
lines: 1 | 2;
waitsForScene: boolean;  // true while the arrest scene plays on this page (the line is not drawn)
```

## `tips` (spec 049) — unchanged shape

During a pursuit `tips.shown` is never `nitro` or `quick`.
