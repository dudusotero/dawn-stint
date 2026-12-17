# Research: Sounds and the ambience of each hour

## R1. Where the sounds come from

- **Decision**: every sound is synthesized by the game's code (`src/audio/synth.ts`) into mono sample arrays once per page, copied into `AudioBuffer`s at 24 kHz and played by looping or one-shot `AudioBufferSourceNode`s. The 13 race keys of the manifest have `url: null`; a key given a file later is fetched and decoded and replaces the generated buffer from the next race.
- **Rationale**: the owner decided it on issue #11 (generated in code, no audio files, `CREDITS.md` unchanged). Buffers make every sound the same kind of node, so a file can replace any of them, and the engine's pitch is the source's `playbackRate`. Rendering in plain code (integer-hash noise, sine partials, one-pole filters) needs no `OfflineAudioContext` and no dependency.
- **Alternatives considered**: live oscillator and filter graphs per sound (more nodes, no single path for a file to replace them); Kenney audio packs (not named by the owner; the owner chose code).

## R2. Reading events from consecutive states

- **Decision**: `raceEvents(before, after)` compares two consecutive `RaceState`s: crash (`after.crash.last?.tick === after.tick`), barrier (surface becomes `barrier`), target (`met` turns true within a day, or the day number rises), turn of the day (day number rises), end (result appears). `raceDrive` calls a hook after every `stepRace` with both states, so every tick is seen, also in `step(n)` and slow frames; cues found since the last frame are kept in a set and each plays once.
- **Rationale**: FR-004 asks that events come from the rules, every tick counts, and a cue repeated in one frame plays once. A contact while protected creates no crash record, so it plays nothing. A sunrise that ends the race keeps the day number, so no turn-of-day cue.
- **Alternatives considered**: counters in `RaceState` (changes the core for presentation; rejected by constitution III); detecting once per frame (misses events when several ticks run).

## R3. Levels and pitch

- **Decision**: at volume 100%: engine pitch `1 + v / 40` (v clamped to 0 to 40), level `0.25 + 0.25 × v / 40`; wind `0` for v ≤ 1 else `0.35 × ((v − 1) / 39)²`; tyres by kind (snow if the race's weather is snow and v > 0; shoulder if the surface is the shoulder and v > 0; asphalt if the brake holds with control and v > 8), level `0.3 × v / 40` (shoulder 0.35); scrape `0.4 × (0.4 + 0.6 × v / 40)` while at the barrier and v > 0; ambience 0.2 at full. Reported levels are these times `masterGainFor(volume, muted)` (`(volume / 100)²`, 0 when muted).
- **Rationale**: SC-001 asks pitch 1.0, 1.5, 2.0 at 0, 20, 40 m/s and levels that never fall as the speed rises; the wind's dead zone makes the first ticks after rest silent too (review note on PR #61). The engine stays louder than the wind, the ambience under both.
- **Alternatives considered**: exponential pitch curves (the spec fixes linear).

## R4. The ambience of each hour

- **Decision**: the day tick `d = (tick + dayOffset) mod 10 800` and the next phase start `N` among 1 080, 5 400, 7 020, 10 800 (the following sunrise). Outside the last 360 ticks before `N` only the current phase's ambience is at full level; inside, the incoming rises linearly to full at `N` and the outgoing falls by the same amount. Four generated loops: birds (sunrise), a light breeze with distant birds (daylight), a soft evening bed with a few low calls (dusk), crickets (night).
- **Rationale**: FR-005 and the clarification: the change happens over the 6 s before each phase and the new phase is alone at full level from its first tick, matching the sky.
- **Alternatives considered**: equal-power crossfades (both levels still monotonic, but the linear one is simpler to test).

## R5. Lifetime of nodes

- **Decision**: the race part of `audio.ts` is created with the context; its 13 gain nodes and buffers are created on the first race start and kept. Each race start creates the 10 looping sources (stopping the previous race's first); the end of a race or a screen without a race fades the gains to 0 and stops the sources 1 s later with `stop(when)`, disconnecting them on `ended`. One-shot cues disconnect on `ended`. Gains are written with `setTargetAtTime` once per frame and only when their value changed.
- **Rationale**: FR-007: nothing created per frame, no sound outliving its race; FR-001: the race's sounds fade within 1 s at the end and the title and result screens play none.
- **Alternatives considered**: keeping the sources running at gain 0 on the menus (costs CPU on the title screen for nothing).

## R6. Checking the output

- **Decision**: one `AnalyserNode` (fftSize 2 048) between the master gain and the destination, created with the context; `state()` reads its time-domain data into one preallocated array and reports the RMS as `audio.output.rms`.
- **Rationale**: the Coordinator asked that Web QA can check the output signal, not only the reported state; the analyser is a pass-through, costs nothing until read and needs no recorder.
- **Alternatives considered**: `MediaStreamDestination` recording (heavier, needs a recorder and timing).
