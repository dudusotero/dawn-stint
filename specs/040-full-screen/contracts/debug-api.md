# Debug API: Full screen on phones (spec 040)

New block of `__dawn.snapshot()` with `?debug=1`, on every screen:

```ts
fullScreen: {
  offer: 'switch' | 'addToHome' | 'none'; // FR-001's case, read now
  active: boolean;                         // document.fullscreenElement is set
  saved: boolean;                          // settings.fullScreen
  restorePending: boolean;                 // the next press asks for full screen again
  hiddenSinceEntry: boolean;               // the page was hidden since it entered full screen
  button: null | {                         // the options screen's button as drawn, else null
    label: string;                         // "Full screen: off", "Full screen", or the line's text
    rect: Rect;                            // getBoundingClientRect()
    line: boolean;                         // the share icon and the line show
    linePx: number;                        // the line's font size (12 to 14)
  };
}
```

`settings.fullScreen` is reported with the other settings. The button also appears in `menu.buttons` with id `fullScreen`. The label follows the state on the next animation frame after a change: wait one frame after a press or `document.exitFullscreen()` before reading it.
