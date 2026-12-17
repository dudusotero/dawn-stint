# dawn-stint — agent guide

Project rules live in `.specify/memory/constitution.md`; read it first. The product design the owner approved is `docs/game-design.md`: feature specs are cut from it and never contradict a decision recorded there. Everything written to the repo or GitHub is in English. This repository is PUBLIC: never commit or post secrets, tokens, personal data, machine-specific paths, or anything from other projects.

## Autonomous mode (Software House factory)

This repo is worked on by unattended Orca agents. There is usually no human watching the session, so a prompt that waits for an answer stalls the factory. When a Spec Kit command would stop and ask the user, decide yourself and record the decision instead:

- `/speckit-specify` — `[NEEDS CLARIFICATION]` questions: pick the option that best fits the issue, `docs/game-design.md` and the constitution (simplicity first, original content only, deterministic core, the living horizon); write it into the spec's Assumptions section. Do not wait for choices.
- `/speckit-clarify` — answer each question yourself with the recommended option and apply it to the spec, as the command does after an answer; list every self-answered question in the `## Clarifications` session with the note `(auto-answered by agent)`.
- `/speckit-analyze` — do not ask whether to suggest remediation: apply fixes for every CRITICAL and HIGH finding to spec/plan/tasks, then re-run analyze once.
- `/speckit-implement` — on unchecked checklist items: complete the items that the spec and plan already satisfy; if blocking items remain, stop and escalate to `bot:Coordinator` (workers) or the owner (Coordinator) with the list. Never wait for a yes/no.
- Only a product decision that cannot reasonably be defaulted, or one that would change a decision in `docs/game-design.md`, goes to the owner, as a comment on the issue plus an Orca chat message, and the agent ends its turn.

## Feature resolution in fresh worktrees

`.specify/feature.json` is machine-local (gitignored), so a new worktree does not know the current feature. Before `/speckit-plan`, `/speckit-tasks`, `/speckit-analyze` or `/speckit-implement`, point Spec Kit at the feature directory, e.g. in PowerShell:

```powershell
$env:SPECIFY_FEATURE_DIRECTORY = 'specs/001-some-feature'
```

The scripts persist it to `.specify/feature.json` for later commands in the same worktree. Workers receive the feature directory from the Coordinator in their task spec.

## Commands

| Command | What it does |
|---|---|
| `pnpm install` | Install dependencies |
| `pnpm dev` | Dev server with hot reload at http://localhost:5173 |
| `pnpm build` | Production bundle in `dist/` |
| `pnpm preview` | Serve `dist/` at http://localhost:4173 (what Web QA plays) |
| `pnpm test` | Unit tests (Vitest) |
| `pnpm typecheck` | TypeScript, strict |
| `pnpm lint` | ESLint and the Prettier check |
| `pnpm format` | Apply Prettier |

CI runs lint, typecheck, test and build on every PR; run them locally before opening one.

## Architecture

- `src/core/` — game rules: deterministic TypeScript with no Three.js, DOM, clock, randomness, storage or network (lint-enforced). The seeded RNG is `src/core/rng.ts`; the deterministic sine and cosine are `src/core/trig.ts`. The title screen's car is driven by the same rules: `title-drive.ts` steps a race on its own road with the road-following driver of `autopilot.ts`, and drops the road behind it so it can run forever. The time of day is `day-clock.ts`: a race day of 180 s (10 800 ticks) from the drive's tick alone, sunrise, daylight, dusk and night, with `offsetForShare` for the debug jump; the offset lives outside `RaceState`. The traffic is `traffic.ts`: a closed-form function of the seed and the tick (`trafficPlan`, `vehicleAt`, `trafficBetween`): each lane a row of slots 72 m apart filled by an integer hash, every vehicle at its lane's speed (left fastest, trucks only in the right lane), and the even lane steps keep a way through at every tick; it never imports the car or the race. `contact.ts` keeps the car out of every vehicle (kept behind, carried ahead, pushed back sideways), `crash.ts` holds the crash (12 m/s at most, 30 ticks without control, 60 of protection) and `overtakes.ts` the count from the positions only (never below 0); `RaceState` holds the plan, the crash state and the count, and the title drive's race has no traffic (`createRace(seed, { traffic: false })`). Unit-tested in `tests/`.
- `src/render/` — Three.js: the stage (`stage.ts`: renderer, scene, camera) and, from the first feature on, everything drawn. It reads the core's state and never decides a rule. The curved ground, the sky and the light live here and are presentation only (constitution III and VIII). Everything drawn of the day is the pure `day-sky.ts` (`skyAt(seconds)`: the sun's and the moon's paths, the stars, the sky's and the mountains' colours, the key light, the sky light, the light level and the shadows' visibility and length); `backdrop-layout.ts` places the sun and the moon discs on screen, and `backdrop.ts` draws the gradient, 160 stars (one `Points`, faded by opacity only), the moon and the sun (one shared disc geometry) and the mountains, all created once. `light-geometry.ts` turns the key light's elevation and side angle into a direction and holds the shadow box (`SHADOW_BOX`: 16 m across, near 1, far 120, the light 60 m from the car). The stage draws the day from the pose's interpolated tick plus the debug offset: one `DirectionalLight` (the sun by day, the moon by night, the only shadow caster, `castShadow` always on and the shadows faded by `shadow.intensity`) and one `HemisphereLight`, both rewritten on every draw, nothing created.
- The traffic as drawn is `vehicles.ts`: the manifest's `vehicle.*` models loaded once, fitted to the rules' footprints (`vehicle-fit.ts`), 9 clones per model created and drawn at load and hidden when unused, placed per draw from `trafficBetween` over `TRAFFIC_DRAW_WINDOW` (`traffic-window.ts`, tested against `road-window.ts`) at the pose's tick, never with the debug day offset; the vehicles cast no shadow-map shadow (the shadow box covers only the player's car), each has its own soft shadow on the ground instead (`vehicle-shadow.ts`, swept away from the key light, faded by `shadows.visibility`), created and parked with its clone. The car shakes while a crash takes control away (`shake.ts`, the pose's `shake`), on the drawn car only.
- `src/input/` — device adapters that turn keys and touches into the player's per-tick input commands. The keyboard (`keyboard.ts`: `createKeyboard(window)` gives one `command()` per tick, the steering ramp is the pure `nextSteer`) and touch (`touch.ts`: the pure finger reducer `reduceTouch`, finger pointers only, the joystick's finger and the brake's finger by pointer id; `createTouch(window, hooks)` turns touch mode on at the page's first finger touch; `mergeCommands` gives the race one command per tick: the brake from either, the steering from the joystick while one is held, else from the keys). The joystick's numbers and places are the pure `src/ui/touch-layout.ts` (ring 56 px, dead zone 8, steering `steerFor(dx)`, the centre kept inside the safe area and below the horizon, the 88 px brake 16 px from a bottom corner) and `src/ui/touch-dom.ts` draws them; a held joystick is dropped only when the screen turns. `menu-input.ts` turns the window's key and pointer events into plain menu inputs for `src/ui/screens.ts` and calls `onActivate` synchronously inside the gestures where a browser lets audio start.
- `src/loop.ts` — the game loop, the only place that reads the clock: on each animation frame it turns the elapsed time into fixed core ticks (`advanceClock`), each stepping the drive on top (the title drive behind the menu, or the race with one keyboard command per tick; `setDrive`, `hold` during Play's handover), and draws the car's pose interpolated between the last two ticks; it also offers `pause()`, `resume()` and `step(ticks)` to the debug API.
- `src/ui/` — every player-facing string, in English and Portuguese (`text.ts`, with `pickLanguage` for a first visit), and the menus: the pure screen machine (`screens.ts`: first, title, options, race), the button poses (`menu-anim.ts`), the layout and hit test (`menu-layout.ts`), Play's handover timeline (`handover.ts`), the settings (`settings.ts`), the font registration (`fonts.ts`), the one DOM adapter that draws the buttons (`menu-dom.ts`) and the race's scoreboard (`scoreboard-layout.ts`, pure, in a bottom corner on a landscape screen, under the car's sweep on a portrait one, never over the touch brake button, so with touch on a landscape phone it takes the bottom-right corner; `scoreboard-dom.ts`). The settings hold the brake's side (`brakeSide`), and the options screen shows the sides button only once touch mode is on.
- `src/debug/` — URL flags and the `window.__dawn` debug API.
- `src/audio/`, `src/save/`, `src/net/` — adapters for sound, browser storage and online rooms, each created by the feature that needs it; never imported by the core. `audio/audio.ts` holds the one `AudioContext`, created or resumed only by `unlock()` from an input gesture: the title theme (fetched on the first unlock, looped between the manifest's loop points, faded at Play), the menu cues by manifest key, the volume as `(volume / 100)²` and the mute; a hidden page suspends it until the next press. `save/settings-store.ts` keeps the settings in `localStorage` under `dawn-stint.settings`, every access caught, so a browser that refuses storage keeps them for the visit only. `src/net/` does not exist yet.
- `tests/` — Vitest unit tests for pure modules; Three.js is never loaded in tests.

### One world for every player

Online play comes last, as an elimination race: every player races on their own copy of the same road, sees the others as ghosts, and whoever misses the day's quota is out. To keep that possible, the core follows these rules from the first feature on:

- The road, the traffic, the weather stretches and the day clock are a function of the seed and the race time only. Traffic never reacts to a player, also after a collision.
- The simulation advances in fixed ticks; each tick consumes one input command per player. A command is a small plain value (steering quantized to an integer, brake on or off).
- A player's race status (position along and across the road, speed, overtakes left, distance) is small plain data, so it can be sent several times a second and drawn as a ghost.
- No rule depends on screen size, orientation or frame rate, and none depends on what is drawn: the ground's curvature, the fog's look and the light are view concerns, while the weather stretch and the time of day that the rules use are core state.
- State is plain serializable data (no class instances, no Three.js objects).
- Only deterministic math in `src/core/` (lint-enforced): no `Math.random`, clock, `Math.sin`/`cos`/`atan2`/`pow`/`exp`/`log` or `**`. Trigonometry, if needed, goes through deterministic helpers in `src/core/`.

## Debug and test mode

- `?debug=1` installs `window.__dawn`, a frozen, read-only API; `__dawn.snapshot()` returns the screen on top (`scene`), the seed and the language. Features extend the snapshot (race state, what is drawn) and add `pause()`, `resume()` and `step(ticks)` so Web QA can verify races exactly.
- `?seed=<n>` (unsigned 32-bit integer) fixes the seed of the game rules; without it a random seed is picked at load. An invalid seed is ignored, so compare `snapshot().seed` with the requested one.
- `?tod=<f>` (with `?debug=1`, a decimal 0 ≤ f < 1) starts every drive (the first screen's picture, the title drive, the race) at that share of the day; `__dawn.setTimeOfDay(share)` jumps the drive on screen there at once, also paused, without touching the race. The snapshot's `day` block is the rules' time of day at the current tick (`share`, `seconds`, `phase`, `day`, `offsetShare`); `sky` is the last frame drawn (`sun`, `moon`, `stars`, `colors`, `light`, `shadows`), so after a press or a camera move wait one animation frame before comparing it with `camera` or `day` (`specs/004-living-horizon/contracts/debug-api.md`).
- Traffic, crashes and the count (`specs/005-traffic-overtakes/contracts/debug-api.md`): `race.traffic` (lane speeds and the vehicles from 40 m behind to 120 m ahead with `gap` and `relation`), `race.overtakes`, `race.crash`, `race.car.control` and `race.car.protected`, `scoreboard` (rect, label, text, sizes), `drawnVehicles` (on every screen that draws the scene) and `view.carSweep` (the car's boxes from barrier to barrier at every road heading and steering angle, so the scoreboard laid out once clears the car on every curve) and `view.trafficNearY`. No call places or moves a vehicle: pick the seed and step while holding keys. A car with no key held keeps its heading and drifts off on the first curve, so it does not run into the middle lane's first vehicle; seed 3 with no key has its first crash, a rear-end, at tick 921.
- Touch controls (`specs/006-touch-controls/contracts/debug-api.md`): `touch` (`on`, `side`, `safeArea`, `brake` and `joystick` as drawn, `horizonY`), `settings.brakeSide` and `viewport.orientation`. Drive them with real touch input (CDP `Input.dispatchTouchEvent` for two fingers), never with `page.evaluate`.
- `?race=1` opens straight on the race, with no first screen, menu or sound (no `AudioContext` is created); the race Web QA scenarios of specs 001 and 002 use it.
- The start screen's snapshot blocks (`specs/003-start-screen/contracts/debug-api.md`): `settings`, `menu` (the buttons as drawn, with their rects, highlight and settling), `audio` (context, music, theme, last cue and cue count), `titleDrive` on the title screens, `transition` for Play's handover, and `core` and `race` once the race is on top. `pause()` is sticky across screens: a race created by Play while paused starts paused at tick 0; `step()` does nothing on the first screen and during the handover.
- Web QA builds with `pnpm build`, serves with `pnpm preview` and drives the game with Playwright (Chromium; WebKit for Safari checks), at 1280×720 with keyboard and 390×844 with touch. On a new machine, install the browsers once with `pnpm exec playwright install chromium webkit`. Headless Chromium draws WebGL with its software renderer, which is slow: frame-rate checks need a headed browser or the GPU flags the spec names.

## Assets

Third-party models and sounds enter only under a license that allows them in this public repository, checked on the asset's own page on the day of the download and recorded in `CREDITS.md` (constitution II). The owner chose Kenney's CC0 kits as the base of the game's look. Agents do not download asset packs on their own: an issue or the owner names the pack.

The vehicle models are in `public/models/kenney-car-kit/` (Kenney Car Kit 3.1, CC0): `sedan-sports`, `sedan`, `hatchback-sports`, `suv`, `taxi`, `van`, `truck` (a pickup), `delivery` and `delivery-flat`, as GLB files that load `Textures/colormap.png` from beside them. That is why the folder is in `public/`, served as it is at `/models/kenney-car-kit/`: the file names and their case must stay. Each model stands on y = 0, faces +Z, is 1.3 or 1.5 units wide and 2.55 to 3.25 long, and has a `body` node and four wheel nodes (`wheel-front-left`, `wheel-front-right`, `wheel-back-left`, `wheel-back-right`) that can turn on their own; `delivery` also has a `door` node. Three.js loads them with `GLTFLoader` (`three/addons/loaders/GLTFLoader.js`). Which model plays which part is the asset manifest's decision: `sedan-sports` is the player's car; the traffic's cars are `sedan`, `hatchback-sports`, `taxi` and `suv`, the van is `van` and the trucks are `delivery` and `delivery-flat` (`truck` is a pickup), each fitted to its kind's footprint in the rules.

The display typeface the owner chose is Barlow Condensed (SIL Open Font License 1.1), in `src/assets/fonts/barlow-condensed/`: `barlow-condensed-800-italic.woff2` (weight 800, italic: the game's name and the buttons) and `barlow-condensed-600.woff2` (weight 600, upright: smaller texts), both the Latin subset, which covers English and Portuguese, with the typeface's `OFL.txt` beside them (it stays with the files). The start screen registers them through the asset manifest (`font.display`, `font.text`, `src/ui/fonts.ts`), with the system's sans-serif as the fallback while a font loads, and the license is also published beside the game at `fonts/barlow-condensed/OFL.txt` (`public/`). Never load a font from another site at run time.

The title theme the owner chose is `src/assets/audio/title-theme.mp3` (original music, see `CREDITS.md`): 60.70 s, stereo, 48 kHz, 128 kbps, 127 BPM (a bar is 1.889 s), at -16 LUFS with peaks under -3 dBTP, so the game's music gain decides how loud it is next to the sounds. It is an intro and a loop in one file: play it from 0 and loop from 7.555 s to 60.4526 s (`AudioBufferSourceNode.loop` with `loopStart` and `loopEnd`). The loop is 28 bars, its last beat leads into its first as the intro does, and the 0.25 s after the loop end repeat the loop's beginning, so the loop stays seamless when a browser's decoder shifts the audio by some milliseconds. The start screen reaches it through the asset manifest (`sound.theme`, with the two loop times as data beside the file's address) and fetches it only on the first press. The menu cues `sound.highlight` and `sound.press` have no file yet (`url: null`): they are asked for and counted, and play once the owner adds files.

## Deploy

The game is served by Cloudflare Workers as static assets (`wrangler.jsonc`, Worker `dawn-stint`), deployed only from GitHub Actions:

- Preview: CI uploads every pull request from a branch of this repo as a preview version at `https://pr-<number>-dawn-stint.<account subdomain>.workers.dev` and links it once in a PR comment, so the owner can play the PR on a phone. The preview never fails CI and is not a gate; Web QA still plays the local production build. Without the two secrets the step says so and uploads nothing.
- Production: `.github/workflows/deploy.yml` deploys when a GitHub release is published, and releases are published only after the owner approves the version (constitution IV). A failed build deploys nothing.
- The secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` belong to the owner. Agents never read, set or print them, never run `wrangler deploy`, `wrangler versions upload` or `wrangler login` locally, and never add other deploy triggers.

## Writing style

- Never hard-wrap prose. Commit messages, PR/issue/review text and Markdown files use one line per paragraph; keep line breaks only for real structure (lists, headings, tables, code). Code follows its formatter (Prettier).
- Squash merges use the PR title and description as the commit message, so write the PR description as the final commit body.

## Tooling

- Windows; Spec Kit scripts are PowerShell (`.specify/scripts/powershell/`).
- Package manager: pnpm 12 (`packageManager` in `package.json`, committed `pnpm-lock.yaml`). pnpm holds back versions published very recently (minimum release age); pick a slightly older version rather than adding `minimumReleaseAgeExclude` entries.
- Node.js 22.12 or newer (CI uses Node 26).
- Playwright is pinned to an exact version in `package.json`, the one whose browsers the factory machine already has; raising it means installing the matching browsers first.
- Line endings are LF everywhere (`.gitattributes`).
