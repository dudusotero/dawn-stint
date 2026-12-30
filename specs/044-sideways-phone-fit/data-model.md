# Data Model: Every screen fits a phone held sideways

No state is added: nothing in `RaceState`, the settings, the storage or the debug API changes shape. The feature is pure layout functions of the window.

## Window (input)

- `width`, `height` in CSS px; landscape when `width ≥ height`.
- `safe` (`left`, `top`, `right`, `bottom`), `horizonY` (the race's horizon line on screen), the language (label widths), `touch` (touch mode on, so the brake's sides button shows on the options).

## Touch column (input, new in `main.ts`)

- `touchColumn()`: `{ left, top, right }`, the union of the brake (with the nitro above it, `brakeBox()`) and the pause button (or the online Menu button); undefined with touch off or `?race=1`.

## Layout outputs (existing types, new cases)

| Layout | Type | New case (when) |
|---|---|---|
| `scoreboardLayout` | `ScoreboardLayout` (`left`, `top`, `width`, `height`, sizes, `place`) | the low corner: no clear place at or below the sweep's top; the first clear place at the minimum sizes |
| `menuLayout('pause' \| 'giveUp')` | `MenuLayout` | two rows: landscape and three rows do not fit under the horizon line |
| `menuLayout('options')` | `MenuLayout` (`logo: Rect \| null`) | `logo: null` when the logo's room, less the highlight's rise, is under 32 px |
| `menuLayout('result', …, daily)` | `MenuLayout` (`panel`, `buttons`, `fontPx`) | one row: landscape and the two-row panel is under its lines at 16 px; `panelPad` (new field, the panel's vertical padding: 12 px, or 10 px in that case), written by `result-dom.ts` |
| `tipLayout(viewport, horizonY, safe, buttons, board?)` | `TipLayout` (`left`, `top`, `width`, `fontPx`) | beside the column when it reaches the tip's first line; clear of the board (T006) |

## Invariants (tested)

- Every rect inside the window and the safe area; every button ≥ 48 px high with its label whole in English and Portuguese.
- The question's buttons never cover the pause's Give up rect.
- The logo, when drawn, ≥ 32 px high and clear of every button at its highlighted pose.
- At 1280 × 720, 844 × 390, 740 × 360, 390 × 664, 360 × 640 and 320 × 568 every output equals today's.
