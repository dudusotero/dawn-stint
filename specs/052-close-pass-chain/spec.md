# Feature Specification: Close passes in a row, with a sound that rises

**Feature Branch**: `dudusotero/spec-052-close-pass-chain`

**Created**: 2026-12-31

**Status**: Draft

**Input**: GitHub issue #213, "Close passes in a row: a rising sound and a ×2, ×3 chain" (depends on #209, spec 048, built on `main`). Its "What the owner approved (2026-12-30)", "The sound", "Details to keep", "Acceptance" and "Release" sections are the owner's decisions and are carried here as written, not reopened: (1) every close pass has its own code-made sound, a rush of air with a small crystal bell (the owner's sample C), in place of today's 0.3 s swell of the wind; (2) close passes within 4 s of each other form a chain whose sound rises 0, 2, 4, 7 and 9 semitones and whose word reads "Close! ×2", "Close! ×3" / "Fino! ×2", "Fino! ×3", a little larger at each link up to the fifth; (3) a crash or 4 s without a close pass ends the chain, and from ×3 the end shows "5 in a row" / "5 seguidos" once, small, for 1 s, while a crash shows nothing; (4) the chain gives no extra nitro; (5) one achievement, "Thread the needle" / "Buraco da agulha", for a chain of 6.

**Context** (read in the code of `main` at `215db89`): a close pass (spec 039) is an overtake whose side-by-side stretch kept at most `CLOSE_GAP` 0.5 m between the facing sides with no touch (`src/core/close-passes.ts:14`); `chargeClose` takes a tick's close passes in vehicle-id order, lights a mark while fewer than 2 nitros are kept and the `CLOSE_PER_NITRO`th (5, `src/core/close-passes.ts:16`) adds a nitro; `RaceState.close` holds `marks`, `open`, `last` (`tick`, `vehicleId`, `side`, `lit`), `passes` and `nitros`. A close pass plays no sound of its own: `raceEvents` reports `closePass` with no cue (`src/audio/race-audio.ts:513`) and the wind swells by `SWELL_LEVEL` 0.5 falling to 0 over `SWELL_TICKS` 18 (0.3 s) (`src/audio/race-mix.ts:54`, `:56`); the fifth mark plays the collect cue `sound.canister` at `COLLECT_LEVEL` 0.45 (`src/audio/race-mix.ts:38`, `closeNitro`); the siren sounds at `SIREN_LEVEL` 0.2 (`src/audio/race-mix.ts:69`). The word "Close!" / "Fino!" (`src/ui/text.ts:386`, `:554`) is 20 px (`WORD_PX`, `src/ui/close-word-layout.ts:13`), shows for `WORD_TICKS` 42 race ticks and fades over the last `WORD_FADE_TICKS` 18 (`src/render/close-look.ts:10`, `:12`). A crash is spec 005's crash, outside the 60 ticks of protection (`src/core/race.ts:301`). The achievements are 29 on `main` (`ACHIEVEMENTS`, `src/core/achievements.ts:27`, ending with `thirdTimeLucky`); spec 051 (merged, not yet built) adds "Best of three" as the 30th. At 1280 × 720 the list has two columns and 533 px for its rows; rows go down to `TIGHT_ITEM_PX` 35.2 px (16 px names, 14 px conditions, `src/ui/achievements-layout.ts:10`, `:11`, `:19`) so that 15 rows fit, and a 16th row would make the list scroll today. The away state's close part is checked with exact keys by `isCloseState` (`src/net/protocol.ts:367`). The game runs at 60 ticks a second (`src/core/car.ts:13`): 4 s is 240 ticks, 1 s is 60.

## Clarifications

### Session 2026-12-31

- Q: Is a close pass exactly 4 s after the one before still a link? → A: Yes: a close pass at most `CHAIN_TICKS` (240) ticks after the chain's last link adds to it; one 241 ticks after starts a new chain at 1, and the old chain ends by time on that 241st tick (FR-001). (auto-answered by agent)
- Q: Two close passes on one tick? → A: Both are links, taken in vehicle-id order as spec 039 already takes them, so the chain grows by 2; the tick plays one sound, at the step of the higher link (FR-001, FR-003). (auto-answered by agent)
- Q: A crash and a close pass on the same tick? → A: The tick's close passes are taken first (they light marks, sound and grow the chain as usual), then the crash ends the chain; the chain is 0 after that tick and no total shows (FR-001). (auto-answered by agent)
- Q: How large is the word at each link, and with Reduce effects? → A: 20 px at a single close pass as today, then 2 px more per link up to 28 px at ×5 and after; with Reduce effects always 20 px (FR-004). (auto-answered by agent)
- Q: How is "never over the siren" measured? → A: While the siren sounds, the close-pass sound's level is lowered so that over the 0.25 s from its tick it is no louder than the siren at that moment; with no siren it plays at its own level (FR-003). (auto-answered by agent)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - A close pass sounds, and several in a row climb (Priority: P1)

A player edges past a van with a hand's breadth to spare: "Close!" flashes beside the car with a rush of air and a small crystal ping. Two seconds later they thread past a truck: "Close! ×2", a little larger, and the ping one step higher. A third, a fourth, each higher, until the traffic thins; four seconds after the last, "4 in a row" shows small for a second and the chain is over.

**Why this priority**: it is the owner's whole point: passing close should feel satisfying, and five in a row should feel different from five spread over a day.

**Independent Test**: seeded core tests of the chain (SC-001), audio tests of the sound (SC-002) and, in the browser, a chain played in real time with the sound recorded (SC-005).

**Acceptance Scenarios**:

1. **Given** a race with no chain, **When** the player makes a close pass, **Then** the chain is 1, the sound plays at step 0 and the word reads "Close!" / "Fino!" at 20 px.
2. **Given** a chain of 2 whose last link was 240 ticks ago, **When** a close pass counts, **Then** the chain is 3, the sound plays at step 4 and the word reads "Close! ×3" at 24 px.
3. **Given** a chain of 3 whose last link was 241 ticks ago with no close pass since, **Then** the chain has ended on that tick and "3 in a row" / "3 seguidos" shows for 60 race ticks at 16 px.
4. **Given** a chain of 4, **When** the car crashes, **Then** the chain is 0 and no total shows.
5. **Given** a chain of 4, **When** the fifth close pass also fills the fifth mark, **Then** the link's sound and the collect cue play together, the cue at its level of today, and exactly one nitro is added, as with five close passes spread over the day.

---

### User Story 2 - Thread the needle (Priority: P2)

A player chains six close passes and earns "Thread the needle" / "Buraco da agulha", the step above "Weaving through". The list of achievements still shows every entry at once on a 1280 × 720 screen.

**Why this priority**: it gives the chain a goal; the chain is worth having without it.

**Independent Test**: unit tests at the limit and one short (SC-003) and a layout test of the list at 1280 × 720.

**Acceptance Scenarios**:

1. **Given** a chain of 5, **When** a sixth close pass links to it, **Then** "Thread the needle" is earned on that tick with its notice.
2. **Given** a chain of 5 that ends, **Then** nothing is earned.

---

### User Story 3 - Online and coming back (Priority: P3)

In an online race each player has their own chain and hears only their own; a page hidden mid-chain and shown again within the race comes back with the same chain.

**Why this priority**: online play must not lose or share the chain; it is a small part of the feature.

**Independent Test**: a JSON round trip of the away state in a unit test, and one online race with two pages (SC-005).

**Acceptance Scenarios**:

1. **Given** an online race where a page is hidden with a chain of 3, **When** it is shown again 1 s later and makes a close pass within 240 ticks of its last link, **Then** its chain is 4, and the relay and the other page accepted its away state.
2. **Given** a player watching another, or another player's ghost making a close pass, **Then** nothing of this feature sounds or shows on the watcher's page.

### Edge Cases

- A sunrise or a change of place inside a chain: the chain goes on.
- Close passes with both tanks full (spec 039: no mark lit): they are links, sound and show the word as any other.
- The player's pause inside a chain: race ticks stop, so the chain, the word and the total freeze and go on at the resume.
- A race that ends (sunrise missed, bust, Leave race, give-up) inside a chain: the word and the total go at once and nothing more sounds.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001 (the chain, in the rules; owner's points 2 to 4)**: The chain MUST live in `src/core/` beside the marks, as plain JSON-safe data in `RaceState`, with deterministic arithmetic only, so the same seed and commands give the same chain. Each close pass of spec 039, unchanged (at most 0.5 m, no touch), is a link: it adds 1 to the chain when it comes at most `CHAIN_TICKS` (240) ticks after the chain's last link, else it starts a new chain at 1. Several close passes on one tick are links in vehicle-id order. The chain ends by time on the first tick more than 240 ticks after its last link, and by a crash (spec 005's, outside protection) on the crash's tick, after that tick's close passes are taken; it is then 0. The state MUST tell the chain now (its length and its last link's tick) and the last chain that ended (its length, its end tick and whether by time or by a crash). It goes on through a sunrise and a change of place, starts empty in every race, and a race with no target (the title drive) has none. The chain gives nothing: the marks and nitros of spec 039 FR-002 are unchanged, in a chain or not. `CHAIN_TICKS`, the steps (`CHAIN_STEPS` 0, 2, 4, 7, 9) and the achievement's 6 are one constant each.
- **FR-002 (the sound's recipe; owner's "The sound")**: The sound MUST be made in code, with no file, at each of the five steps, with `r` = 2^(step / 12): **air**, 0.42 s: white noise through a resonant state-variable band-pass (damping 0.55) whose centre goes from 380·r Hz up to 1,630·r Hz and back, then two one-pole low-passes at 3,200·r Hz; its envelope a half sine to the power 1.4 that falls a little faster in its second part; under it, at 0.15 of its level, a soft-clipped sine (`tanh(1.8 · x)`) falling from 260·r Hz by 32 %; **crystal**, 0.7 s: three sines at 1,046.5·r Hz times 1, 2.76 and 5.4, at levels 1, 0.42 and 0.18, fading as e^(−7t), e^(−13t) and e^(−26t), with a 2 ms attack; the air at 0.46 and the crystal at 0.24. In the race both parts start together on the tick the close pass counts, the air from the point 0.14 s into its curve (where the sample's bell starts). It has an asset manifest key like the race's other code-made sounds (no file), its noise deterministic, and it is rendered at most once per page. Nothing in `src/core/` reads it.
- **FR-003 (playing it; owner's points 1 and 2, "Details to keep")**: On each tick of the player's own race with one or more close passes, the sound MUST play once, at the step of the tick's highest link: link 1 at step 0, 2 at 2, 3 at 4, 4 at 7, 5 and every later link at 9. At step 0 it MUST be 4 to 6 dB louder than the engine and the wind together at top speed (40 m/s, dry road, no nitro), measured as loudness over the 0.25 s starting on its tick at the same volume; the plan may set one gain for the whole sound to meet this, keeping the air at 0.46 and the crystal at 0.24 of it. It MUST replace spec 039 FR-005's swell of the wind: the wind no longer swells on a close pass (a stated change to spec 039 FR-005 and SC-001's 1.5 dB check, which SC-002 replaces). The fifth mark's collect cue MUST still play on its tick at its level of today (0.45, `closeNitro`), together with the link's sound. While the siren sounds the sound MUST be no louder than the siren over the same 0.25 s, else it plays at its own level. It MUST follow the volume and the mute as the race's other sounds do and MUST be silent while watching another player, for ghosts and on an ended race.
- **FR-004 (the word with the chain; owner's point 2, "Transitions")**: The word of spec 039 FR-004 MUST read "Close!" / "Fino!" for a chain of 1 and "Close! ×{n}" / "Fino! ×{n}" from 2 (in `src/ui/text.ts`), at 20 px for 1, 22 for 2, 24 for 3, 26 for 4 and 28 px for 5 and after; with Reduce effects it is always 20 px and nothing moves (spec 039's Reduce effects rules stand). A new link restarts the word in its place with its new text and size, never a second word over the first. Its timing (42 race ticks, the fade over the last 18) and its placing rule are spec 039's; where no clear place exists at its size on either side, it takes the largest size from its own down to 20 px that has one, passed side first, so it shows wherever today's word does. "Close! ×12" / "Fino! ×12" MUST never cover the road ahead of the car's nose (`stage.roadAheadBands()`), the scoreboard, a touch button or the photo of a fine, nor stand above the horizon line, at 1280 × 720, 844 × 390, 800 × 280, 667 × 331, 390 × 664, 393 × 659, 360 × 640, 412 × 732 and 390 × 844, in both languages, with touch on and off.
- **FR-005 (the total; owner's point 3)**: When a chain of 3 or more ends by time, "{n} in a row" / "{n} seguidos" (in `src/ui/text.ts`) MUST show once in the word's place (the same placing rule, on the last link's side), at 16 px, for 60 race ticks, fading over its last 18 (at once with Reduce effects), under the same clearances as FR-004. A chain ended by a crash, or shorter than 3, shows nothing. The total replaces the word, never stands beside it, and a new close pass while it shows removes it and shows the word.
- **FR-006 (lifecycle)**: The chain's word and total MUST be timed in race ticks, so the player's pause freezes them and they go on at the resume. A bust, the end of the race or the result MUST remove them at once. While watching another player nothing of this feature shows or sounds; ghosts and the status sent to other pages get nothing new. No tip and no tutorial are added.
- **FR-007 (the achievement; owner's point 5)**: "Thread the needle" / "Buraco da agulha", with the condition "Make 6 close passes in a row" / "Tire 6 finos seguidos" (in `src/ui/text.ts`), MUST be added at the end of the list, earned with its notice on the tick a chain reaches 6 (also when two links on one tick take it from 5 to 7), only from the race's states on the ticks the player drives, as spec 039's achievements are. The list becomes one longer than it is when the build starts: 31 once spec 051's "Best of three" is built, as the issue counts (30 if this builds first). At 1280 × 720 every entry MUST show at once, with no scrolling and no text smaller than today (names 16 px, conditions 14 px); "Weaving through" (4 close passes within 6 s) is unchanged.
- **FR-008 (online, debug and the build PR's duties)**: Online each player has their own chain. The away state a page sends when hidden and gets back MUST carry the chain state of FR-001, checked with exact keys and bounds in the shared check (`isCloseState`, `src/net/protocol.ts`) and kept by the rebuild (`awayRace`) within `AWAY_LIMIT`; every page and the relay accept it; statuses are unchanged; the plan says whether `PROTOCOL_VERSION` moves (spec 039 changed the away state without moving it). With `?debug=1`, `window.__dawn.snapshot()` MUST report: the chain in the race (length, last link's tick, the last ended chain with its length, end tick and how it ended); the word as drawn with its chain number and px; the total (shown, text, rect, px, ticks left, opacity); the last close-pass sound played (its tick, step, chain number and level after the volume and the mute, and a count of those played since the race's first tick) with the collect cue's count as today; the achievement's progress; `audio.race.wind.swell` is removed. The plan fixes the names in a debug contract. The build PR MUST update `docs/game-design.md` (FR-007's close passes with their chain and total, FR-074's race sounds with the close pass's own, and FR-037's count of achievements, citing this spec), the README and the agent guide (`CLAUDE.md`), give quick addresses to see a chain, and report SC-006's table.

### Key Entities

- **Chain**: the run of close passes in a player's own race, each at most 240 ticks after the one before: its length now, its last link's tick, and the last chain that ended (length, end tick, by time or by a crash). Kept in `RaceState` beside the marks as plain data (the plan places the fields).
- **Close-pass sound**: one code-made sound at five steps, played once per tick with close passes at the step of the tick's highest link.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001** (FR-001; seeded unit tests): a link at 240 ticks extends the chain and at 241 starts a new one; two close passes on one tick add 2; a crash inside a chain of 4 leaves 0 with the ended chain recorded as ended by a crash; chains of 5, 6 and 12 reach those lengths; a chain goes on through a sunrise; the marks and nitros after five close passes are the same in a chain and spread out; the same seed and commands give the same state, also after a JSON round trip mid-chain, and a chain carried through the away state (a reload online) goes on from its length.
- **SC-002** (FR-002, FR-003; audio unit tests with the stand-in for Web Audio): each link 1 to 12 plays its step (0, 2, 4, 7, 9, then 9), the crystal's fundamental within 1 % of 1,046.5·r Hz; at step 0 the sound is 4 to 6 dB louder than the engine and the wind together at top speed over the 0.25 s from its tick; the wind's level is the same with and without a close pass; on a fifth mark the collect cue's level is 0.45; with the siren sounding the sound is no louder than the siren over that 0.25 s; muted it is silent, and at volume 50 its level follows `(volume / 100)²` as the other sounds do; while watching nothing plays.
- **SC-003** (FR-007; unit and layout tests): a chain of 6 earns "Thread the needle" and a chain of 5 does not; 5 to 7 on one tick earns it; the list has one entry more than before the build; at 1280 × 720 every entry shows at once, names at 16 px or more and conditions at 14 px or more.
- **SC-004** (FR-004, FR-005; layout tests): at the nine sizes of FR-004, in English and Portuguese, with touch on and off, on both sides of the car, "Close! ×12" / "Fino! ×12" and "12 in a row" / "12 seguidos" never overlap the road ahead bands, the scoreboard, a touch button or the photo's box, stay below the horizon line, and show at 20 px or more (the total at 16 px) wherever spec 039's word shows today.
- **SC-005** (FR-003 to FR-006, FR-008; Web QA, each once): in real time, not only with `step()`, with the sound recorded (the snapshot's last close-pass sound and the output level), at 1280 × 720 with the keyboard and at 390 × 664 and 360 × 640 by touch, by day, at night and in fog: a chain of at least 3 shows "×2" and "×3" growing, the sound's step rises in the snapshot, the total shows after 4 s; the pause freezes the word; with Reduce effects the word keeps 20 px and nothing moves while the sound stays; screenshots and console output of each; and one online race with two pages, one hidden mid-chain and shown again, keeping its chain, with the other page's ghost of it silent.
- **SC-006** (balance; reported in the build PR): on at least 6 roads, days 1 and 2 at least, with spec 039's careful ("late") driver and its seeker (`tests/balance/close-balance.test.ts`): close passes per day, the longest chain of each day, and how many days have a chain of 3, 6 and 10. If the careful driver reaches a chain of 6 on more than half of its days, the build goes to the owner with the constants unchanged.

## Assumptions

- The owner's decisions of 2026-12-30 in issue #213 (the sound's recipe and levels, the steps, 4 s, the word and its sizes growing to the fifth, the total from ×3 for 1 s, no extra nitro, the achievement of 6 and its names, the nine sizes, the transitions, Reduce effects, online, the release) are taken as written and not reopened.
- The chain's 4 s and 6 stand. The issue lets the spec move them if the achievement comes on most days or never. Measured on `main` at `215db89` with spec 039's two balance drivers (20 roads, days 1 to 5, a local copy of `tests/balance/close-balance.test.ts` counting chains at 240 ticks, not committed): the careful driver makes 3.8 to 6.3 close passes a day with a longest chain of 2 or 3 (a chain of 3 on 2 of 100 days, never 6); the seeker makes 8.8 to 16.6 with a longest chain of 3 or 4 (a chain of 3 on 19 of 100 days, never 6). The seeker is a crude bot that seeks only with 40 m of clear road (17 close passes a day against the 44 of the owner's own study in issue #166), so "never" for the bots is not "never" for a player looking for close passes; the achievement is meant to be the step above "Weaving through". So nothing moves now; SC-006 reports again on the build and sends it to the owner only if it proves too easy. (auto-answered by agent)
- "Within 4 s of the one before" includes exactly 4 s (240 ticks); a chain ends by time on the 241st tick, so the total shows about 4 s after the last link. (auto-answered by agent)
- Two close passes on one tick are two links and one sound, at the higher link's step, so the same tick never plays two bells on top of each other. (auto-answered by agent)
- When a crash and a close pass share a tick, the close passes are taken first, then the crash ends the chain (no total), matching the order of "a crash ends the chain". (auto-answered by agent)
- "A little larger at each link up to the fifth" is 2 px a link from today's 20 px, so 28 px at ×5; Reduce effects keeps the 20 px of a single close pass. Where a larger word has no clear place, it steps down toward 20 px rather than vanish, so the chain never hides a word today's game shows. (auto-answered by agent)
- "Small and for 1 s": 16 px (spec 039's floor for the word) for 60 race ticks, fading like the word over its last 18. (auto-answered by agent)
- "In the race both start together, the air from that point of its curve" is read as: the air starts 0.14 s into its 0.42 s curve on the close pass's tick, together with the bell, so 0.28 s of air is heard. "Falls a little faster in its second part" and the curve of the band-pass's sweep are left to the plan, matched to sample C. (auto-answered by agent)
- "About 5 dB above the engine and the wind together" is checked as 4 to 6 dB at step 0, over the 0.25 s from the close pass's tick, against the engine and the wind at top speed on a dry road with no nitro; the other steps follow from the same recipe and levels. "Plays under the siren, never over it" is checked as no louder than the siren over the same 0.25 s while the siren sounds. (auto-answered by agent)
- The achievement's condition uses the words of the total ("in a row" / "seguidos") and spec 039's "Tire … finos"; it goes at the end of the list, as every achievement added since spec 027 has. (auto-answered by agent)
- The sound replaces the swell completely: `SWELL_LEVEL`, `SWELL_TICKS` and the snapshot's `audio.race.wind.swell` go, and spec 039's streak, marks and word timing stay. (auto-answered by agent)
- The documentation updates are duties of the build PR (FR-008), not of this spec PR; until then `docs/game-design.md` FR-037 counts twenty-nine achievements and says nothing of a chain, which this spec only adds detail to.
- Release: a version of its own; nothing waits for it to be published.

### Changes to earlier specs

- Spec 039 FR-005 and SC-001 (the wind's swell and its 1.5 dB check): replaced by FR-003 and SC-002; a close pass now has a sound of its own, which spec 039 had listed under "Later".
- Spec 039 FR-004: the word carries the chain's "×{n}" and grows to 28 px; its clearances add 800 × 280 and 667 × 331.
- Spec 021 / 039 / 043 / 051 and `docs/game-design.md` FR-037: one achievement more.

## Later

- Keeping the word and the total clear of "Radar: OK", "You got away!", an achievement's notice and the first race's tips (as spec 039 left it).
- A chain shown on the scoreboard or in the result, or a best chain saved.
- Moving `CHAIN_TICKS` or the 6 after play.
