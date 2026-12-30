# Debug API: The photo of the fine on upright phones (spec 038)

Changes to spec 037's `photo` block and spec 026's `fineNotice` block of `__dawn.snapshot()` with `?debug=1`:

```ts
photo: {
  // ...spec 037's fields, unchanged
  where: 'sky' | 'below' | null;   // where the print stands; null while not shown
}
fineNotice: null | {
  kind: 'fine' | 'ok' | 'getaway'; // 'fine' now also when the written notice stands in the photo's stead
  text: string;                    // "200 km/h: +3" for that notice
  rect: Rect;
  ticksLeft: number;               // 180 from the fine's tick
  px: number;                      // 20
}
```

While the photo shows, `fineNotice` is null for the fine (as in spec 037); it reports the fine only when the photo has no place.

The DOM follows the frames, not `step()`: after a `step(n)`, or on the frame of a fine in real time, wait one animation frame before reading `photo`, `radarSign` or `fineNotice`. While the photo is in the sky, `radarSign.shown` is false.
