# Research: Close passes in a row, with a sound that rises

Read on `main` at `eb8c39f` (specs 048 to 051 built; the relay's `PROTOCOL_VERSION` is 51, `ACHIEVEMENTS` has 30 entries ending with `bestOfThree`).

## R1. Where the chain lives

- **Decision**: two fields inside `CloseState` (`chain`, `ended`), stepped by a new pure `chainStep` in `src/core/close-chain.ts`, called in `stepRace` right after `chargeClose`.
- **Rationale**: `RaceState.close` already travels whole through `createRace`, `isAwayState`, `awayRace` and every test race; only `isCloseState` needs the new keys. `chargeClose` (spec 039) stays untouched, which makes "the chain gives nothing" true by construction.
- **Alternatives**: a `RaceState.chain` field (more exact-key checks to change, no gain); folding the chain into `chargeClose` (mixes the marks with the chain and risks the nitro count).

## R2. The crash's tick

- **Decision**: `stepRace` keeps a local `crashed` boolean set where `applyCrash` is called (`contact.touched !== null && !isProtected(crash, tick)`), and passes it to `chainStep`, which takes the tick's links first and then ends the chain.
- **Rationale**: clarification 3; the same test as the crash itself (spec 005, outside the 60 ticks of protection). A crash that busts the player returns earlier: the race has ended, so nothing of the chain shows or sounds (FR-006).
- **Alternatives**: reading `crash.last.tick === tick` after the step (equivalent, but the local flag is clearer and costs nothing).

## R3. The sound's recipe left to the plan

- **Decision**: "falls a little faster in its second part": the envelope `sin(π u)^1.4` with `u` = t/0.42 up to the peak (0.21 s) and `u` = 0.5 + 1.15 × (t − 0.21)/0.42 after it, clipped at 1 (so it ends at about 0.393 s, 15 % faster). The band-pass sweep: centre `380r + (1630r − 380r) × (1 − cos(2π t/0.42))/2`, up and back once over the curve. The build listens against sample C (issue #213) and may move the 1.15 and the sweep's shape within the recipe's words; it records any change here.
- **Rationale**: the spec leaves both to the plan, matched to sample C; these are the plainest readings of the recipe's words.
- **Alternatives**: an exponential tail (not a "half sine" any more).

## R4. Sample rate and noise

- **Decision**: 44 100 Hz with `noise(seed)` of `src/audio/synth.ts` (exported unchanged), the five reference seeds 67, 208, 203, 380 and 294 as the starting `CLOSE_SEEDS`, `CLOSE_GAIN` 1, lowered toward 0.9 only if the guard test fails; a seed for step 9 with lower peaks is searched first.
- **Rationale**: the spec's Assumptions measured the guard with that generator at 44.1 kHz (with a gain of 0.9 the reference seeds reach it; step 9 is the tight one). The crystal's fifth partial at step 9 is 9.5 kHz, too close to synth.ts's 24 kHz Nyquist.
- **Alternatives**: rendering at the context's rate (rate-dependent peaks; the guard must hold on the measured buffer).

## R5. Two sounds close together

- **Decision**: one close-pass voice at a time: a new close-pass sound stops the one still playing.
- **Rationale**: the spec's Assumptions name this option; it keeps the guard's single-sound case true in play.
- **Alternatives**: delaying any collect cue within 9 ticks (extends the issue's rule beyond what it says).

## R6. The delayed collect cue

- **Decision**: a pending race tick in `race-audio.ts` (`collectDue`), queued at `after.tick ≥ collectDue` with the race still on; cleared by an ended race, `watch` and a fresh `begin`; kept by `hold`.
- **Rationale**: issue #213 "Details to keep": "starts 0.15 s (9 race ticks) after the link's sound … A pause holds it and the end of the race cancels it." Race ticks give both for free, also with `step(n)`.
- **Alternatives**: scheduling on the audio clock (a pause would not hold it).

## R7. The list of 31 achievements at 1280 × 720

- **Decision**: A third column where the room inside the margins is 1070 px or wider (`THREE_COLUMNS_PX`; the list may grow to 1180 px wide); at 1280 × 720 the 31 entries take 11 rows of 48 px, all in view, also at 1280 × 580, 1366 × 650 and 1180 × 820; phones and narrower screens as on `main`.
- **Rationale**: FR-007 forbids smaller text and scrolling and asks the plan to name the way; the longest condition takes 282 px at 14 px (302 px at 15 px), so a column of 338 px with its trophy keeps every condition on one line, and the rows stand apart.
- **Alternatives**: two columns of 16 rows, dropped after the owner's agent played it: every entry showed, but the list read as one block; shrinking the heading or Back (shared menu sizes).

## R8. Protocol version

- **Decision**: 51 → 52.
- **Rationale**: FR-008; the exact-key `isCloseState` would refuse an older page's away state, so the old page must be told `no-room` and reload.

## R9. Quick addresses

- **Decision**: found by the build with the core alone (seeded races, no key or a short key script), pinned in `tests/core/close-chain.test.ts` and written into `CLAUDE.md` and [quickstart.md](./quickstart.md). With spec 039's addresses (seed 406 a van at tick 423, seed 159 a truck at 383, seed 2 a truck at 1534) chains of 1 are seen at once; the spec's balance numbers say a chain of 3 comes on about 1 day in 5 for the seeker, so a scripted driver or `?day=2` seeds may be needed.
