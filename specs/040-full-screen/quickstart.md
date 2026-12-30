# Quickstart: Full screen on phones (spec 040)

Build and serve: `pnpm build`, `pnpm preview` (http://localhost:4173). Every check reads `__dawn.snapshot().fullScreen` (contracts/debug-api.md).

1. Desktop switch (SC-004, US1 1 and 3): headed Chromium, `viewport: null`, 1280 × 720 window, `?debug=1`. Start, Options: the button reads "Full screen: off". Press Enter on it: `active` true, label "Full screen: on", `saved` true. Run `document.exitFullscreen()` (a synthetic Esc does not leave Chromium full screen): next frame the label is off and `saved` false.
2. From the pause (SC-004, US1 2): `?debug=1&seed=3`, Play, `pause()`, `step(300)`, Esc (pause), Options, turn full screen on, Back, Resume; `race.tick` goes on from 300 with the same distance and count.
3. Restore (SC-004, US3 1): with `saved` true, reload; `restorePending` true; press Enter on the first screen: `active` true and the title opens.
4. Old settings (US3 2): set `dawn-stint.settings` without `fullScreen`, reload: `settings.fullScreen` false, the other fields kept.
5. Phone touch (SC-005): Chromium, touch, 390 × 664: tap Options' button (enters and leaves); in a race hold the brake, run `document.exitFullscreen()`: on the next tick `race.input.brake` is false without a new touch.
6. iPhone (SC-005, US2 1): WebKit, iPhone 13 profile, 390 × 664, both languages: the button reads "Full screen" / "Tela cheia"; a tap shows `line` true with the share icon inside the button rect, `active` stays false. With an init script `Object.defineProperty(navigator, 'standalone', { value: true })`: `offer` is `none`, no button (US2 2).
7. Options fit (FR-007): at 360 × 560, 360 × 640, 390 × 664, 740 × 360, 844 × 390 in both languages, with and without touch, every `menu.buttons` rect is ≥ 48 × 48, inside the viewport, overlapping none.
8. Safe area (SC-006): Chromium with touch and CDP `Emulation.setSafeAreaInsetsOverride` (47 top / 34 bottom at 390 × 844; 47 left and right at 844 × 390): title, Options, race (scoreboard, touch controls, pause button, a notice), pause and result: every text and button rect inside the insets; `touch.horizonY` on screen in the race.
9. Manifest (FR-005): `/manifest.webmanifest` and `/icons/icon-192.png` load from the preview build; a room link `?room=ABCD` and `?debug=1` still open as before.
