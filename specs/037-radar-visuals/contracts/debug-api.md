# Debug API: The radar seen (spec 037)

With `?debug=1`, `__dawn.snapshot()` gains, on every screen that draws a race (null elsewhere):

```ts
radarBeam: {
  shown: boolean;                 // the beam is drawn this frame
  colour: 'red' | 'green' | null;
  rect: CssRect | null;           // its screen box (projected corners), null when off screen
  steady: boolean;                // Reduce effects: no pulse
  strength: number;               // the opacity drawn
  veil: number;                   // fog's veil at its far side's centre (0 clear, 1 hidden)
  ahead: number | null;           // metres from the car's centre to the trap's place
}
radarSign: {
  shown: boolean;
  state: 'over' | 'within' | null;
  mark: '!' | '✓' | null;
  text: string;                   // the accessible text, "Radar 120 · {n} m"
  metres: number | null;
  form: 'full' | 'compact' | null;
  rect: Rect | null;
  abovePx: number | null;         // horizon line's y minus the rect's bottom (≥ 6)
  overDisc: boolean;              // the rect comes within 4 px of a visible sun or moon disc
  px: { number: number; text: number } | null;
}
photo: {
  shown: boolean;
  ticksLeft: number;
  rect: Rect | null;
  pictureRect: Rect | null;
  text: string;                   // "Fined: 200 km/h, +10"
  speed: string; added: string;   // the caption as drawn
  moving: boolean;                // the wipe is under way (never with Reduce effects)
  taken: number;                  // photos copied since the page loaded
}
view.roadAheadBands: { top: number; height: number; left: number; right: number }[]
```

`scoreboard.radar` is removed (the row is gone). `fineNotice` keeps reporting "Radar: OK" and "You got away!"; a fine is reported by `photo`. Everything else unchanged.
