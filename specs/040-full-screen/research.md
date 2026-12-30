# Research: Full screen on phones (spec 040)

Findings behind plan.md's decisions. The review of PR #177 measured several of them with the repo's Playwright 1.65.2; those are marked (review).

## R1. When a browser grants full screen

- Decision: ask only inside a `keydown` (not Esc) or `pointerup`/`touchend` handler, synchronously (plan D3, D6).
- Rationale: `requestFullscreen()` needs transient user activation. Chromium counts `keydown`, `pointerup` and `touchend`; Safari counts the lift; Esc is never an activation. `requestFullscreen()` from a `pointerup` works in headless and headed Chromium (review).
- Alternatives: acting in the screen machine's delayed action (100 ms later, from the menu clock): rejected, outside the event.

## R2. Telling the home screen from API full screen

- Decision: home screen = `navigator.standalone === true` or `(display-mode: standalone)` or (`(display-mode: fullscreen)` and no `document.fullscreenElement`).
- Rationale: `(display-mode: fullscreen)` matches during API full screen in Chromium (review), so it alone would hide the switch right after it was pressed.
- Alternatives: user agent sniffing: rejected by FR-001.

## R3. The order of `visibilitychange` and `fullscreenchange`

- Decision: "left because hidden" = hidden at any moment since the page entered full screen (plan D5).
- Rationale: `fullscreenchange` is fired from the rendering steps, which do not run while the page is hidden; an exit caused by an app switch may be reported only once the page is visible again (review). Not reproducible in Playwright; the owner's device check covers it.

## R4. Held touches across the change

- Decision: release every finger on `fullscreenchange` itself (plan D7).
- Rationale: `relayoutTouch` keeps the brake on a rotation and an emulated viewport keeps its size in full screen, so no `resize` comes (review); whether Android sends `pointercancel` is unverified.

## R5. The iPhone in Web QA

- Decision: WebKit with the iPhone 13 profile; the installed WebKit already lacks `requestFullscreen`, `webkitRequestFullscreen` and `document.fullscreenEnabled`, so nothing has to be removed; a test of the home-screen case sets `navigator.standalone = true` with an init script (review).

## R6. The safe area in Web QA

- Decision: Chromium's CDP `Emulation.setSafeAreaInsetsOverride` gives `env(safe-area-inset-*)` (review). Values: 47 px top and 34 px bottom at 390 × 844; 47 px left and right and 21 px bottom at 844 × 390 and 740 × 360.

## R7. The options' widths

- Decision: `SECOND_COLUMN_EM` for 21 characters; the second column may widen past 360 px to it; one-column font capped by the same width; split 3 + rest (plan D8).
- Rationale: at 740 × 360 the second column was capped at 290 px against about 306 needed for "Tela cheia: desligada" at 20 px by the 0.68 em rule; at 1280 × 720 one column of 360 px needs about 367 at 24 px (review). With `ceil(rows / 2)` and the sides button, the effects would stay in column 1.

## R8. Icons

- Decision: PNGs rendered once from an SVG of the game's own dawn (sky, sun, mountains, road and the car from behind) with Playwright Chromium (`scripts/make-icons.ts`), committed.
- Rationale: no image dependency; PNG is what Safari's `apple-touch-icon` and Android's manifest want.
- Alternatives: the favicon's sun and road clipped to the centre circle on a flat square: tried first and dropped, since at icon size it read as a black bowl.

## R9. Manifest URL resolution

- Decision: `manifest.webmanifest` at `public/`'s root, `start_url` and `scope` `./`.
- Rationale: both resolve against the manifest's URL, so `https://example.com/manifest.webmanifest` gives `https://example.com/` and a preview's root its own root (review: Vite copies `public/` to `dist/`, Workers serve it).
