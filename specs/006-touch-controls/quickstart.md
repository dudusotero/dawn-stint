# Quickstart: verifying the touch controls

Prerequisites: `pnpm install`; browsers once with `pnpm exec playwright install chromium webkit`. Field names are those of [contracts/debug-api.md](./contracts/debug-api.md); numbers and rules are in [data-model.md](./data-model.md).

## Unit tests

```powershell
pnpm test
pnpm lint; pnpm typecheck
```

Expected: `tests/ui/touch-layout.test.ts`, `tests/input/touch.test.ts`, `tests/ui/settings.test.ts`, `tests/ui/screens.test.ts`, `tests/ui/menu-layout.test.ts`, `tests/ui/scoreboard-layout.test.ts` and `tests/ui/text.test.ts` pass (research R9).

## Web QA on the production build

```powershell
pnpm build; pnpm preview   # http://localhost:4173
```

Playwright, Chromium. Touch contexts use `hasTouch: true, isMobile: true` at 390 × 844 or 844 × 390; one finger with `page.touchscreen.tap` or CDP `Input.dispatchTouchEvent`, two fingers with CDP `Input.dispatchTouchEvent` (`touchPoints` with two ids). Each scenario once (constitution VI); no console errors in any.

1. **Keyboard unchanged** (SC-001): 1280 × 720, no touch, `/?debug=1&seed=3`: press a key, Play, race 10 s: `touch.on` false, `touch.brake` and `touch.joystick` null at every sample; a mouse press and drag on the right half leaves `race.input.steer` 0; hold Right 20 ticks (paused, stepped): steer ramps 1…15; Down: brake true. Options has no `sides` button.
2. **Touch mode** (SC-001): 390 × 844 touch, tap Start, tap Play; once the handover ends: `touch.on` true and `touch.brake` shown.
3. **Joystick** (SC-002): race paused; touch down at (290, 500): `joystick.centre` within 1 px, `ringRadius` 56; move to dx 0, 8, 20, 44, 56, 80 right and left: `joystick.steer` 0, 0, ±4, ±11, ±15, ±15 and after `step(1)` `race.input.steer` the same; move 60 up / down from the centre: 0; lift: `joystick` null and after `step(1)` steer 0. Touch at (380, 500): ring inside the viewport (centre x ≤ 334); touch at (290, 60): centre y ≥ `horizonY` + 56.
4. **Brake and steer together** (SC-003): 390 × 844 and 844 × 390, running; brake rect 88 × 88 at 16 px from the bottom-left corner; let the speed build 5 s, then finger 1 on the brake, finger 2 down on the joystick's half and moved 56 px right, held 2 s: `race.input` brake true and steer 15 at each sampled frame, `brake.pressed` true, speed falls; slide finger 1 off the button: brake still on; lift it: brake off within a tick and the speed rises again, up to the cap of the surface the car is on (20% of top speed on the barrier).
5. **Sides** (SC-004): 390 × 844, EN and PT: Options shows "Brake: left" / "Freio: esquerda"; press it: label switches; Back, Play: brake at 16 px from the bottom-right; a touch on the left half shows the joystick, a touch on the right half outside the brake shows nothing; reload: `settings.brakeSide` 'right'.
6. **Portrait and landscape** (SC-005): at 390 × 844 and 844 × 390, EN and PT, sides default and swapped: every `menu.buttons` rect of first, title and options inside the viewport, ≥ 48 × 48, no overlap, label not cut; in the race the brake inside the viewport, clear of `view.carSweep` and `scoreboard.rect` and below `horizonY`; `camera.horizonShare` in [0.15, 0.20]. Resize 390 × 844 → 844 × 390 → 390 × 844 while running: the tick keeps advancing, the same checks pass within 1 s.
7. **Joystick over the scoreboard** (research R5, report only): 844 × 390, default sides: record the scoreboard rect, and the ring of a touch landing at (780, 340) (the corner) and at (650, 250) (a natural thumb spot): overlap or not. Over 2 minutes of racing, sample frames where a vehicle is drawn under the board's corner (screenshots of the corner).
8. **Soak** (SC-006): 390 × 844, 60 s of repeated drags and brake presses: no console errors; `renderer` geometries and textures no higher than the highest seen in the first 10 s.
