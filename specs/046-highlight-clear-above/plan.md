# Implementation Plan: A highlighted menu button never touches the row above it

**Branch**: `dudusotero/046-highlight-clear-above` | **Date**: 2026-12-30 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/046-highlight-clear-above/spec.md` (issue #204).

## Summary

The highlight's lift (6 px) and tilt (3°) stay the same numbers, but each button now gets a share of both, from 0 to 1, decided from its own width and the room above it. Two pure functions do it: `roomAbove(layout, id)` in `src/ui/menu-layout.ts` (from the button's resting top up to the lowest laid-out rectangle over any part of its width: the logo, the best line, the panel, the volume or another button) and `highlightShare(width, room)` in `src/ui/menu-anim.ts` (1 where the full movement leaves 2 px, else the share that leaves exactly 2 px, with the tilt's rise taken as its arc so the share never passes the room). `buttonPose` multiplies the lift and the tilt by the share (`ButtonTimes.highlightShare`), the brightening unchanged. `menu-dom.ts` computes each button's share whenever it lays the screen out and passes it on every frame; since it writes a button's transform on every frame whose value changed, a settled highlighted button takes its new share on the frame after a resize or a turn (FR-003). The achievements list becomes the achievements layout's `panel`, so Back keeps clear of the list's frame. Nothing at rest moves (FR-004): the layouts are fingerprinted against `main` at every size. The menu sentence of `docs/game-design.md` section 9 says a wide button with little room lifts and tilts less (FR-005).

## Technical Context

**Language/Version**: TypeScript (strict), as before.

**Primary Dependencies**: none added.

**Storage**: unchanged.

**Testing**: Vitest. `tests/ui/menu-anim.test.ts`: `highlightShare` gives 1 with room (60 and 150 px under 12, 300 under 16, 360 under 24 and under nothing), the same share of lift and tilt with the same brightening for 174 to 360 px under 12 (3.9 px and 1.9° at 360 px), and never past the share while the highlight comes on. `tests/ui/menu-layout.test.ts`, block "a highlighted button (spec 046)": 13 layouts (`first`, `title`, `options`, `result`, `pause`, `giveUp`, `achievements`, `car`, options without touch, options with the full screen, the race of the day's result, the standings, the open room's standings) at 17 window sizes: 320 × 568, 360 × 640, 390 × 664, 393 × 659, 390 × 844, 412 × 732, 740 × 360, 768 × 1024, 844 × 390, 932 × 430, 1024 × 768, 1280 × 720, 1920 × 1080, and the phones held sideways 640 × 280, 667 × 331, 740 × 280, 800 × 280. For each, every button highlighted and settled (SC-001: its rotated, lifted box overlaps no button, panel, volume, logo or best line and leaves 2 px under what is above it), the first screen, the pause and its question at share 1 and every button with room at share 1 (SC-002), and an FNV-1a digest of all 13 resting layouts and the achievements list equal to the one computed on `main` (SC-005). The SC-001 test fails at every size when the share is forced to 1, the build before this feature. Web QA plays SC-003, SC-004 and SC-005's reduced-motion case.

**Target Platform**: current desktop and mobile browsers.

**Project Type**: static web game (the relay is untouched).

**Performance Goals**: no new per-frame work beyond one multiplication per button; the share is computed at layout time.

**Constraints**: presentation only, no change in `src/core/` (constitution III); no text, rule, save or online change (FR-005).

**Scale/Scope**: about 50 lines in `src/`, about 160 in `tests/`. One slice.

## Measured (on the layouts of `main`, 02b8919)

- 816 button cases over SC-001's 13 layouts × 17 sizes; 451 of them get a share below 1. The narrowest share is 0.51, the open room's host switch (520 px) at 768 × 1024; the narrowest room at rest is 11 px ("Race again" at 390 × 664).
- A button needs less movement under a 12 px gap from about 153 px of width ((10 − 6) × 2 ÷ sin 3°), not from the issue's 230 px, which is where it touches. So the title's halves on phones (159 to 174 px), the race of the day's Share and Menu (174 px) and the standings' Rematch and Menu (184 to 222 px) get shares of 0.85 to 0.99, and the tests do not assume a width threshold.
- The pause's buttons (300 px under 16 px) keep 2.15 px at full movement: the share uses the exact geometry with no margin or rounding. The arc stands in for the sine; it matters only where the share is below 1, and there it lowers the share by less than 0.01.
- The standings' host switch is as wide as the panel on an upright screen (up to 520 px), so no test asserts a maximum width of 360 px or a minimum share of 0.65; `menu-anim.test.ts` bounds the share from below (0.6) only for widths up to 360 px.

## Constitution Check

- I. Simplicity: two small pure functions and one optional field in `ButtonTimes`; no new mechanism, no dependency. Pass.
- II. Original content: no asset, no text. Pass.
- III. Deterministic core: `src/core/` untouched; the change is in `src/ui/`, presentation only. Pass.
- IV. Spec-driven factory: spec 046 merged (#205); this plan and tasks ship in the build PR, with the spec amended where the build is more exact (FR-002's arc, SC-001's sizes, SC-003's rectangles). `docs/game-design.md` gets a sentence that refines, not contradicts, the recorded decision (FR-005). Pass.
- V. Proof of done: unit tests for SC-001, SC-002 and SC-005; Web QA for SC-003, SC-004 and the reduced-motion case; label `ui`. Pass.
- VI. Proportionate rigor: 5 FRs, 5 SCs; the tests loop over the sizes the earlier menu specs already check, no repeated or statistical runs. Pass.
- VII. Desktop and touch: the same rule for every input and orientation; a turn takes the new share on the next frame. Pass.
- VIII. Living horizon: the race screen is untouched. Pass.

Re-checked after design: no violation. Complexity Tracking is empty.

## Project Structure

### Documentation (this feature)

```text
specs/046-highlight-clear-above/
├── spec.md
├── plan.md        # this file
├── research.md
├── quickstart.md
├── checklists/
└── tasks.md       # /speckit-tasks
```

No `data-model.md` or `contracts/`: no state, storage or debug API change. The snapshot's `menu.buttons[].rect` is already `getBoundingClientRect()` with the transform, so Web QA reads the highlighted box there.

### Source Code (repository root)

```text
src/ui/menu-anim.ts            # HIGHLIGHT_CLEAR_PX, highlightShare, highlightRise(width, share), buttonPose's share
src/ui/menu-layout.ts          # roomAbove; the achievements list as the achievements layout's panel
src/ui/menu-dom.ts             # each button's share at layout, passed to buttonPose every frame
src/ui/achievements-layout.ts  # comment only
docs/game-design.md            # section 9's menu sentence (FR-005)
CLAUDE.md                      # one clause on the share beside spec 044's highlightRise
tests/ui/menu-anim.test.ts
tests/ui/menu-layout.test.ts
```

## Complexity Tracking

None.
