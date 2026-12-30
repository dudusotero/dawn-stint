# Research: Overtakes beyond the day's target carry over

No `NEEDS CLARIFICATION` was left in the Technical Context; the spec's clarifications (auto-answered) and the owner's layout decision on issue #167 settle the product questions. The plan's Decisions table holds each decision with its reason; this file records the measurements behind them.

## R1. The board's box on `main`

- Decision: keep the board's shrink-to-fit box and add the new number row with `contain: inline-size`.
- Rationale: on `main` at `34755de` (review of #182, Playwright Chromium, all seven sizes, touch on and off) the board is 171.5 × 147 px under 10 km, 181 × 147 from 10 km and 190.5 × 147 from 100 km, set by the speed and distance row plus 28 px of padding; the number is 36 px at every size. Containment removes the new row's width from that sum, so the box follows the same rows as before.
- Alternatives: a fixed width (fails, since `main` has none); an absolutely placed side text (off-centre, overflows on day 1).

## R2. Text widths in the board's font

- Barlow Condensed, number 800 italic 36 px tabular: "+107" 69.8 px, "150" 54.5 px. Words 600 upright 14 px: "tomorrow" 48.2 px, "amanhã" 39.8 px. Discount 600 upright 20 px: "− 107" 41.3 px. With a 6 px gap: "+107 for tomorrow" 124 px, "+107 para amanhã" 116 px, "150 − 107" 102 px; all inside the 143.5 px day-1 inside width.

## R3. The notice on the upright phones

- With `awardLayout`'s rule (board bottom + 6, 40 px, ≤ safe bottom − 6) the notice does not fit under the board at 390 × 664, 393 × 659 and 360 × 640 (it overlaps the board by 13, 14 and 18 px on `main`), and fits at 412 × 732 (ends at 725 ≤ 726) and 390 × 844. The sky band between 6 px margins is 100 to 136 px there; the full radar warning is 110 × 86 and the sky photo 166 × 72, so neither stacks with a 40 px notice at 360 × 640. Decision: the notice waits for both (plan D10).

## R4. SC-004 before the change

- Spec 033's standard driver (smart nitro) on whole races at the real targets, seeds 1 to 12, on `main` at `c27c72c`: 1 day completed on every road. The review of #180 measured 1 to 3 days after the rule with the same driver on a patched copy.
