# dawn-stint Constitution

## Core Principles

### I. Simplicity

The game opens on a title screen and starts a race within a few taps or key presses, with no login, accounts, ads, purchases, analytics, tracking, or menus that do not serve playing. Every new feature MUST justify its existence in the spec; when in doubt, leave it out (YAGNI). New dependencies MUST be justified in the plan. The game is a static site; the only server-side component allowed is a minimal relay for online rooms that forwards each player's race status, car choice and quick-message numbers between browsers and lists the rooms open to everyone, introduced by its own spec, with no game rules and no stored personal data.

**Rationale**: a race should start in seconds on any device; every extra screen, service or dependency is a cost the factory pays again on every later feature.

### II. Original Content Only

Dawn Stint belongs to the endurance racing genre (a race counted in days, a daily quota of overtakes, a day and night cycle and weather that change what the driver sees and how the car answers), and genre conventions are fine, but everything in it MUST be original: name, screens and their layout, numbers, text, art and sound. Nothing MAY be copied or closely imitated from an existing game, including its name, images, sounds, colours, screen layouts or number tables. Third-party assets (models, sounds, fonts) MAY be used only under a license compatible with this public repository, checked on the asset's own page on the day it is added and recorded in `CREDITS.md`. Entities refer to visual and sound keys in an asset manifest, so a model or a sound can be replaced without changing game code.

**Rationale**: the game is public and its own; borrowing content from other games is both a legal risk and against the point of the project.

### III. Deterministic, Testable Game Logic

Game rules (steering, speed, the road and its curves, traffic, collisions, overtakes, the day's quota, the day clock, weather stretches, results) MUST live in pure TypeScript modules under `src/core/` with no access to rendering, input devices, the clock, randomness, storage or the network, and MUST be covered by unit tests. The simulation advances in fixed ticks, driven only by a seed and each player's per-tick input commands, so the same seed and inputs MUST produce the same state on every supported browser: only deterministic arithmetic, never engine-dependent math functions (enforced by lint). The road, the traffic, the weather and the day clock MUST depend only on the seed and the race time, never on what a player does, so every player of an online room races on the same road with the same traffic. A player's own race MAY take a traffic vehicle out of that player's contacts and overtake count by a rule of that race (the police car that chases the player after a hit); the traffic itself, and what every other player sees and touches, stays a function of the seed and the race time. The core keeps its state as plain serializable data. No rule MAY depend on screen size, orientation or frame rate. Rendering (Three.js), input (keyboard, touch), audio, storage and networking MUST be thin adapters without game rules; the curved ground, the sky and the light are presentation and never change a rule, a distance or a collision. A debug and test mode (`?debug=1`, with `?seed=<n>` for a fixed seed) MUST expose a read-only view of the game state and controls to pause and step the simulation, so agents can verify races.

**Rationale**: racing games are hard to verify by watching; deterministic, engine-free rules give agents objective proof of correctness, make every race reproducible from its seed, and let online players compare races that are truly the same.

### IV. Spec-Driven Autonomous Factory

Except for the maintenance lane below and constitution amendments (see Governance), all work MUST originate from a GitHub issue labeled `factory` (applied by the owner, or by an agent only when the owner asks) and follow the Spec Kit flow spec → plan → tasks → implement. The factory is autonomous up to `main`.

`docs/game-design.md` is the product design the owner approved. Feature specs are cut from it; a spec MAY add detail and MUST NOT contradict a decision recorded there. When play shows that a decision should change, the agent escalates to the owner, and the change to the document goes in the PR that carries the owner's new decision.

Maintenance lane: a PR that changes only documentation, agent guides (`CLAUDE.md`, agent instructions), Spec Kit templates and skills, CI workflows, or dev-only dependencies — never game code, build configuration that changes the shipped game (`vite.config.ts`, `index.html`, `public/`), dependencies shipped in the game, player-facing strings, the decisions in `docs/game-design.md`, or this constitution — MAY skip the issue and the Spec Kit flow when it is labeled `maintenance`. The label is applied by the owner, or by an agent only when the owner asks. A new dev dependency is justified in the PR description. The PR still needs the full Proof of Done (principle V) and is merged by the Coordinator. If a reviewer finds any change outside this scope, the verdict is BLOCK and it goes through the normal flow.

In both flows:

- specs are approved by the Code Reviewer agent with a `Verdict: PASS` on the PR's current head commit, not by a human;
- PRs are merged into `main` by the Coordinator agent once the Proof of Done (principle V) is met; preview builds and local browser testing are also the factory's responsibility;
- the ONLY mandatory human gates are:
  - production: publishing the game to its public site, production releases, deploying or changing the online relay, and anything that spends money;
  - governance: any PR that changes `.specify/memory/constitution.md` is merged only with the owner's approval, by the owner or by the Coordinator right after the owner approves that PR's head commit (Governance), so agents can never amend their own rules or remove a gate;
- agents escalate to the owner only for product decisions not covered by the spec, `docs/game-design.md` or this constitution, or after exhausting their retry limits.

Bots and agents MUST NOT push directly to `main` (only squash-merge PRs that meet principle V), force-push, delete branches they do not own or branches with open PRs, merge constitution changes without the owner's approval of that PR's head commit (Governance), trigger production releases, or change repository settings or secrets.

**Rationale**: the owner must not be the bottleneck; autonomy in everything reversible, human control over what reaches players.

### V. Proof of Done

A PR is done only when, on its current head commit: the latest Code Reviewer verdict is `Verdict: PASS` and names that head SHA; CI is green (lint, typecheck, test and build); tests cover the changed logic; and, for anything a player can see or play (label `ui`), the PR contains evidence from the Web QA agent playing the production build in a browser at desktop and phone sizes (screenshots and console output) and its verdict `Web QA: PASS` naming that head SHA. "Works on my machine" without evidence does not count.

**Rationale**: trust in the factory comes from verifiable evidence, not agent claims.

### VI. Proportionate Rigor

While the game is early-stage, the factory's time goes to features a player notices. Rigor MUST be proportionate to what happens in normal play on a desktop or a phone:

- Specs: at most about 8 functional requirements and 6 success criteria per feature. An edge case enters a spec only if it occurs in normal play; anything else is listed under a "Later" heading in the spec and is neither built nor tested. A feature that needs more is split into smaller issues.
- Spec amendments: only for an owner product decision or a requirement shown wrong in play. Wording fixes go into the next PR that touches the file, never into an amendment of their own.
- Tests: unit tests for the core game logic (principle III) and one test per acceptance scenario. No tests for hypothetical timing or ordering that cannot happen in normal play, and no PR whose only purpose is adding tests for merged behavior unless it fixes a reported bug.
- Review: a finding is BLOCKING only when it is (a) a bug reachable in normal play, (b) a crash or data loss, (c) a privacy, security or permission problem, (d) an acceptance criterion not met, or (e) a violation of this constitution. Everything else is non-blocking; documentation wording never blocks; non-blocking findings never get follow-up PRs of their own.
- QA: a smoke check plus each acceptance scenario once; no repeated or statistical runs.
- Fix rounds: at most 2 per PR. What remains after that is either escalated to the owner (if BLOCKING under the rule above) or moved to the backlog.
- Backlog: an issue labeled `later` holds deferred work; the factory does not pick it up until the owner adds `factory`.

**Rationale**: the factory's time is best spent on features a player notices, not on cases no player meets; the owner raises the bar again by amending this principle when the game matures.

### VII. Works on Desktop and Touch

Every playable feature MUST work on desktop with the keyboard (arrow keys or A and D to steer, the down arrow or S to brake) and on phones by touch, in portrait and in landscape. On touch the steering joystick appears under the thumb on the right half of the screen and the brake is its own button under the left thumb, so braking and steering work together; an option swaps the sides. Touch controls never show on desktop. Touch targets MUST be large enough for a thumb and text MUST stay readable on a phone. The page MUST be playable within a few seconds on a phone on an ordinary mobile connection, and the game MUST keep a steady frame rate on a mid-range phone with the amount of traffic and scenery the spec sets; work per frame MUST NOT grow without bound. A Reduce effects option MAY simplify what is drawn and MUST NOT change any rule or result.

A playable feature MAY merge before touch controls exist when it follows the roadmap of `docs/game-design.md`, which puts touch in its own slice (slice 6); this is not a deviation to justify in the plan. Before that slice is merged, a version MAY be published to production when the owner approves it, and its release notes MUST say that the game cannot yet be driven by touch.

**Rationale**: the game is played on whatever is at hand, by a link; a feature that works only with a keyboard, only in one orientation or only on a fast device is not done.

### VIII. The Living Horizon

During a race the horizon MUST stay on screen, at the top, and the day MUST pass on it without cuts: the sun rises, crosses the sky, sets and rises again, the colour of the sky and the light and shadows of the whole scene follow it, and the race day turns at sunrise. Only fog may hide the horizon. No feature MAY remove the horizon from the race screen, cover it with interface, or replace the continuous passage of the day with a jump. The view is from above with a tilted camera of fixed orientation, and the ground curves away from the player so that the horizon shows at that angle.

**Rationale**: the passing day on the horizon is the heart of the game and the reason the owner wanted it made; it is the first thing to protect when a feature competes for the screen or for frame time.

## Technical Constraints

- TypeScript in `strict` mode, Vite, Three.js for rendering, Vitest for unit tests, Playwright (dev only) for Web QA; exact versions are in `package.json`.
- Supported browsers: current Chrome, Edge, Firefox and Safari on desktop; Chrome on Android and Safari on iOS.
- The build is a static site (`pnpm build`) that works at a domain root or under a sub-path.
- No accounts, analytics, ads or tracking. Saved data (best result, achievements, the best try of the race of the day with its ghost until the next day's race, language, settings, nickname) stays in the browser's local storage and nothing personal is sent anywhere; the online relay, when it exists, only forwards race status, nicknames, car choices and quick-message numbers within a room and lists the rooms open to everyone, and stores nothing.
- The game speaks English and Portuguese. Every player-facing string MUST exist in both languages and be centralized (`src/ui/text.ts`); a feature is not done while a string it adds is missing in one of them.
- The repository is public: no secrets, tokens, personal data or machine-specific paths in code, docs, logs, screenshots or GitHub text.
- All code, comments, documentation, specs, commit messages, and GitHub text MUST be in English.

## Factory Workflow

- One branch (and worktree) per task; small, focused PRs.
- Commits follow Conventional Commits (`feat:`, `fix:`, `docs:`, `test:`, `chore:`).
- The orchestration coordinator integrates workers' output and resolves conflicts; workers do not merge into each other.
- Review by the Code Reviewer agent is mandatory before merge; it posts a verdict line `Verdict: PASS` or `Verdict: BLOCK` on every PR, naming the head SHA it reviewed; a new push invalidates earlier verdicts.
- Each agent hands off to the next one directly through Orca when it finishes; GitHub events are a fallback.
- Package manager: pnpm (shared store keeps many worktrees cheap on disk); `package.json` MUST declare `packageManager` and `pnpm-lock.yaml` MUST be committed.
- Worktrees and local branches that are no longer needed are cleaned up by the Janitor agent; it never removes uncommitted or unpushed work.
- A CI failure on an open PR is handled by the agent that owns the branch.

## Governance

This constitution supersedes all other project practices. Amendments MUST be made via a PR that includes a Sync Impact Report (in the PR description) and is merged only with the owner's approval: by the owner, or by the Coordinator right after the owner approves the PR's head commit on its Needs-you item (in Orca or by Telegram). An approval covers only that commit; a later push needs a new approval, and no agent may approve on the owner's behalf or merge by default. Semantic versioning: MAJOR for incompatible removal or redefinition of principles; MINOR for a new or materially expanded principle or section; PATCH for clarifications. Every plan (`/speckit-plan`) MUST pass the Constitution Check, and every PR review MUST verify compliance, sized by principle VI; extra complexity MUST be justified in the plan's Complexity Tracking section.

**Version**: 1.4.0 | **Ratified**: 2026-12-16 | **Last Amended**: 2026-12-30
