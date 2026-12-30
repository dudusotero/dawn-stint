# Implementation Plan: The photo of the fine on upright phones

**Branch**: `feat/038-fine-photo-upright` | **Date**: 2026-12-30 | **Spec**: [spec.md](./spec.md)

## Summary

Presentation only, on top of spec 037 (v0.27.0). On an upright phone (portrait, narrower than 600 px) the photo of a fine stands in the sky, in the radar warning's band, as the 166 × 72 print (caption beside the 96 × 64 picture), placed once per fine (and after a resize) clear of the sun's and the moon's discs over its whole 2 s; the warning is not drawn while it shows. Each screen tries its own place first and the other one next; with no room in either, v0.26.0's written notice "{speed} km/h: +{added}" shows in the notice's place for 180 race ticks. The online distance strips keep clear of the photo and of that notice. Nothing in `src/core/`, `src/net/` or `worker/` changes.

## Technical Context

**Language/Version**: TypeScript (strict), as before.

**Primary Dependencies**: Three.js, Vite; Vitest, Playwright (dev). No new dependency, no asset.

**Storage**: none.

**Testing**: Vitest, one test per acceptance scenario in `tests/ui/photo-sky.test.ts` (US1 1 to 3, US2 1, US3 1); the layouts are pure, the discs come from the pure `skyAt` and `backdropLayout` (no Three.js in tests).

**Target Platform**: browsers on desktop and phones, as before.

**Project Type**: static web game.

**Performance Goals**: the sky place is computed once per fine and after a resize: 120 ticks × 2 discs from closed forms, then a 2 px scan along one line; nothing per frame, nothing allocated per frame beyond what spec 037 does.

**Constraints**: core untouched; the sky print wholly above the horizon line by at least 6 px; the place below unchanged (spec 037 FR-006).

**Scale/Scope**: about 200 changed lines outside tests and docs; one slice, Risk: normal, label `ui`.

## Decisions

| Point | Decision | Why, and what was rejected |
|---|---|---|
| D1. Upright phone | `uprightPhone(width, height)` in `src/ui/photo-layout.ts`: `height > width && width < 600` | Spec clarification; one place for the rule |
| D2. The sky place | `skyPhotoLayout({ width, safe, horizonY, discs })` in `photo-layout.ts`: the beside form of the 96 × 64 size (166 × 72, caption 12 px); the band is `[safe.top + 6, horizonY − 6]` and the sides `safe.left + 6` to `safe.right − 6`; null when the band is shorter than 72 or narrower than 166. y is the **top of the band** (`safe.top + 6`), not its centre. x: centred, else the nearest clear x along the line (every x tried, 1 px steps) (`nearDisc`, `DISC_GAP` 4, from `radar-sign-layout.ts`), else the centre | Spec Analyst's note (verified: at 320 × 568 and 375 × 553 a centred print ends at y 86 and 84 and far trucks reach up to y ≈ 83 to 85, about 1 px of overlap with SC-001's "never over a vehicle ahead"; at the top it ends at y 78 on both). FR-001's "vertically centred in that band" is corrected in spec.md to "at the top of that band"; the 6 px margins are unchanged |
| D3. The discs over the 2 s | The stage gets `skyDiscsAt(tick)`: the backdrop layout (`skyAt` of the drawn seconds `(tick + dayOffset) mod DAY_TICKS`, `backdropLayout` at the drawn horizon share and aspect) and the fog amount (`weatherLookAt(plan, tick)`) at a race tick, from closed forms. `main.ts` collects, for every tick from the fine's to `fine.tick + PHOTO_TICKS − 1`, each disc that counts at that tick (`discCounts(visible, fog)`), and gives the whole list to `skyPhotoLayout`, so a place is clear only if it is clear of every disc at every tick of the window | Code Reviewer's fog note: the fog is read per tick of the window from the closed form, and a disc counts if it counts at any moment. Ticks rather than frames: a disc moves well under 1 px per tick, inside the 4 px gap |
| D4. Which place | `photoPlaceFor(upright, sky, below)`: upright → sky, else below; the other one when the first is null; null when both are | FR-005; landscape phones' skies (63 to 68 px) never hold 84 px, so their fallback is the notice only on screens smaller than any phone |
| D5. The warning gives way | `updatePolice()` calls `updatePhoto()` before `updateRadarSign()`; the warning is hidden (and its held place dropped) while the photo shows in the sky | FR-003. Below the horizon line the warning still shows on the line tick as spec 037 allows |
| D6. The written notice | `fineRead` "{speed} km/h: +{added}" returns to `src/ui/text.ts` (both languages, same text); `photoTexts` gives it as `notice`. When a fine's place is null, `main.ts` keeps that fine as `photoNone`; `updatePolice()` writes the notice text (not quiet, `FINE_FONT_PX` 20) while `policeNotice` says `fine` and `photoNone` is that fine, so it shows for the notice's 180 ticks from the fine's tick (`fineTicksLeft`), the newest of the three notices as before | FR-005, v0.26.0's text, place and time |
| D7. A resize that changes the place | The place is laid out again on resize while the photo shows (spec 037's `photoStale`). If it becomes null, the notice shows for the rest of its own 180 ticks from the fine's tick (not the photo's 120); if a later resize gives a place again within the photo's 120 ticks, the photo comes back for the rest of its time and the notice goes | Code Reviewer's open point: one rule, the notice's own time, as `fineTicksLeft` already counts it. It cannot happen at the 16 sizes of SC-001 |
| D8. The online strips | `markerAvoid()` adds the photo's rect while it shows and the notice's rect while it shows the fine's text | FR-006. On upright phones the sky print cannot meet a strip (strips start 8 px under the horizon line, the print ends 6 px above it), so SC-003 and SC-006 really check the place below and the notice, and that the behind strip is still drawn whole (Code Reviewer's note) |
| D9. Debug | `photo.where`: `'sky' \| 'below' \| null`; `fineNotice` reports kind `fine` with the notice's text and rect when it stands in the photo's stead (its existing shape). See [contracts/debug-api.md](./contracts/debug-api.md). In real time the DOM follows the frames, so `radarSign` may still say shown on the frame of the fine: read it one frame later (Spec Analyst). SC-006: the host's `?debug=1&day=2` sets the online race's day (`main.ts`), so a trap is reached | FR-008 |
| D10. Sun and moon under the print | Accepted, not a defect: at small sizes the print has no clear place on some fine times and covers a disc for its 2 s (22 of 36 at 320 × 568, never at 390 × 664 and wider); FR-002's fallback stays | Owner's observation, approved in #165 point 1 |
| D11. Docs | `CLAUDE.md`: the upright sizes 390 × 664, 393 × 659, 360 × 640 and 412 × 732 beside 390 × 844 for every later check, and the photo's place; `README.md`: the photo in the sky on an upright phone; spec.md: the spec 037 reference "FR-003 and FR-004" (Spec Analyst's wording note, rides along) and D2's FR-001 wording | FR-008, RULES |

## Constitution Check

| Principle | Check | Status |
|---|---|---|
| I. Simplicity | No screen, dependency, asset or service; one layout function and wiring | Pass |
| II. Original content | Spec 037's own print, moved | Pass |
| III. Deterministic core | No `src/core` change; the discs and the fog are read from presentation closed forms, nothing written to the race | Pass |
| IV. Spec-driven | Issue #165 (`factory`), spec 038 reviewed PASS (PR #169) | Pass |
| V. Proof of done | CI, Code Reviewer, Web QA at desktop and upright phone sizes (label `ui`) | Pass |
| VI. Proportionate rigor | One test per acceptance scenario (5), no extra tests | Pass |
| VII. Desktop and touch | The upright phone gets the photo clear of the road and the buttons; texts ≥ 12 px; work only once per fine | Pass |
| VIII. Living horizon | The print stands 6 px above the horizon line, never crossing it, as the warning did; the warning is gone while it shows, so they never stack | Pass |

Re-checked after the design: unchanged.

## Project Structure

```text
specs/038-fine-photo-upright/   plan.md, research.md, data-model.md, quickstart.md, contracts/debug-api.md, tasks.md
src/ui/photo-layout.ts          (uprightPhone, skyPhotoLayout, photoPlaceFor; PhotoPlace.where)
src/render/stage.ts             (skyDiscsAt)
src/ui/text.ts, src/ui/format.ts (fineRead, photoTexts.notice)
src/main.ts                     (updatePhoto, updateRadarSign order, notice, markerAvoid)
src/debug/api.ts                (photo.where)
tests/ui/photo-sky.test.ts      (new: one test per acceptance scenario)
CLAUDE.md, README.md
```

## Complexity Tracking

None.

## Analyze (2026-12-30)

Run over spec, plan and tasks; no CRITICAL finding. HIGH, fixed in tasks.md: SC-001 and SC-002 name 12 upright sizes and a fine every 5 s, while T005 tested one size; US1 scenario 1's test now sweeps them (one test, no extra ones). MEDIUM, fixed in spec.md: FR-001's "vertically centred" against D2 (now the top of the band) and the spec 037 reference in "Changes to earlier specs" (FR-003 and FR-004). LOW, kept: SC-003 is tested at 390 × 664 only; on upright phones the sky print cannot meet a strip (D8) and the strips' avoid list is one rule for every size. Re-run after the fixes: no CRITICAL or HIGH. Coverage: every FR and SC maps to a task or to Web QA (tasks.md, Coverage).
