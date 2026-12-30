# Quickstart: A highlighted menu button never touches the row above it

## Unit tests

```sh
pnpm test -- tests/ui/menu-anim.test.ts tests/ui/menu-layout.test.ts
```

The block "a highlighted button (spec 046)" covers SC-001, SC-002 and SC-005 at the 17 window sizes of the plan.

## Web QA

1. `pnpm build`, `pnpm preview`, open `http://localhost:4173/?debug=1`.
2. At 1280 × 720 (keys), 390 × 844, 844 × 390, 360 × 640 and 800 × 280 (touch): on the title, car, options (from the title and from the pause), pause, question, result, race of the day's result and achievements screens, move the highlight over every button and wait for `menu.buttons[].settled` to be true. Check that no two `menu.buttons[].rect` overlap and none overlaps `menu.logo`, `menu.plate`, `menu.best` or `result.rect` where drawn, that Back is clear of the achievements list's rect, and on the screenshot that the panels' lines, the list's frame and the arrows are uncovered (SC-003). The standings need `pnpm preview:online` or the PR preview.
3. With "Race of the day" highlighted, then with the options' sound button highlighted, turn 390 × 844 to 844 × 390 and back: the button stays highlighted and step 2's check passes at both (SC-004).
4. With reduced motion emulated, a highlighted button's rect equals its resting one (SC-005).
