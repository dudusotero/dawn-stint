# Changelog

## v0.1.0

The first release of Dawn Stint: a first look at the game's world. **It is not playable yet.** Nothing moves and there are no controls; this version is for judging the camera and the horizon on a computer and on a phone.

### What you see

- A still scene at sunrise, seen from the game's high, tilted camera (#1; PRs #17, #18, #19).
- Your car, a red one, standing on the middle lane of a three-lane road with lane markings, shoulders and low barriers. The road is straight and crosses the screen on a slight diagonal.
- Trees and rocks beside the road, placed differently from one visit to the next.
- The ground curving away like a small planet, so the road goes down behind the horizon. Above it are the sunrise sky, a low sun and a line of mountains. The tops of some trees, rocks and barriers can show above the horizon line.
- The same picture fitted to desktop, phone portrait and phone landscape, also after resizing the window or turning the phone, with no reload.
- No title or text over the scene. On a browser without 3D graphics (WebGL 2) a short message says so, in Portuguese for a Portuguese browser and in English otherwise.

### Not there yet

Driving, curves, traffic, the passing day, scores, a title screen, a language selector, touch controls, night, weather, sound and online play. The car casts a long, dark shadow because the sunrise sun is low.

### Not verified

- No real phone was used: smoothness, the graphics chip, the browser bar showing and hiding and physically turning the device are untested.
- No real GPU and no frame-rate measurement: the browser tests ran headless, and Web QA used software WebGL.
- Web QA played the game in Chromium only. While preparing this release, the scene also loaded with no console errors in Playwright's headless WebKit on Windows, which is not Safari on a Mac or an iPhone. Firefox, Edge and real Safari were not tried.
- Screen shapes wider than a phone in landscape or narrower than a phone in portrait are outside what the scene was specified for. Losing the 3D context mid-session and the car model failing to load are not handled.
- Moving the window to a screen with a different pixel density, without changing its size, can leave the picture blurry until the next resize.

### Under the hood

- The road, the car's place and the scenery are plain, unit-tested data in a deterministic core, kept apart from the drawing; `?debug=1` adds a read-only view of the scene for automated checks, and `?seed=<n>` fixes the scenery (#18, #19).
- Nine vehicle models from Kenney's Car Kit 3.1 (CC0), one of which is on screen (#15; see `CREDITS.md`).
- A Cloudflare preview per pull request and a production deploy when a GitHub release is published (#14). Both need repository secrets that were not set when this release was prepared, so no preview was ever played.
- Spec Kit upgraded to 1.5.1 (#16).
- Project setup: Vite, Three.js, TypeScript, tests, CI and the factory's review and Web QA gates.
