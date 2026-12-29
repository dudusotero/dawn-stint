# Tasks: The radar seen: beam on the road, large warning, photo of the fine

**Input**: [spec.md](./spec.md), [plan.md](./plan.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/debug-api.md](./contracts/debug-api.md). One slice, one branch.

## Phase 1: Foundation (blocks every story)

- [x] T001 Create `src/render/radar-look.ts` (pure): `radarLook` (moved from `src/ui/radar.ts`'s `radarWarning`, plus the line tick from `lastPass`, plan D1, D2), `radarBeamLook`, `photoLook`, `PHOTO_TICKS`, `PHOTO_IN_TICKS`, `PHOTO_OUT_TICKS`, the beam's numbers; delete `src/ui/radar.ts`
- [x] T002 Move `tests/ui/radar.test.ts` into `tests/render/radar-look.test.ts` and add SC-001's per-tick cases on a pinned over pass (`day=2&seed=9`, no key) and a pinned clean pass (`day=3&seed=9`, brake script), the line tick, the photo's timing and Reduce effects
- [x] T003 Write `pose.radar` in `poseBetween` (`src/loop.ts`) and add it to `CarPose` (`src/render/stage.ts`), shown only for a driven race with traffic (plan D3)

## Phase 2: User Story 1 — the beam and the warning (P1)

- [x] T004 [US1] Create `src/render/radar-beam-mesh.ts` (fan geometry, plan D4); its numbers tested in `tests/render/radar-look.test.ts` (no Three.js in tests)
- [x] T005 [US1] Draw the beam in `stage.ts`'s `placeTrap` with the canister beam's material type and fog reach, colour and opacity per draw, its rect, veil and look in `police()` (plan D5)
- [x] T006 [US1] Add `stage.skyDiscs()` (the backdrop layout's sun and moon) in `stage.ts`
- [x] T007 [P] [US1] Create `src/ui/radar-sign-layout.ts` (plan D6) and `tests/ui/radar-sign-layout.test.ts` (three sizes, every second of the day, full and compact forms, 6 px and 4 px margins, 30 % width)
- [x] T008 [US1] Create `src/ui/radar-sign-dom.ts` and its styles in `src/style.css` (plan D7)
- [x] T009 [US1] Remove the scoreboard's radar row from `src/ui/scoreboard-dom.ts`, `src/ui/format.ts`, their styles and tests (plan D8)

## Phase 3: User Story 2 — the photo (P1)

- [x] T010 [US2] Add `setPhotoTarget` and the copy after `renderer.render` in `stage.ts` (plan D9), and `roadAheadBands()` computed on resize (plan D11)
- [x] T011 [P] [US2] Create `src/ui/photo-layout.ts` and `tests/ui/photo-layout.test.ts` (three sizes, touch on and off, brake both sides, both languages' caption widths)
- [x] T012 [US2] Create `src/ui/photo-dom.ts` and its styles; strings `photoAria`, `photoSpeed`, `photoAdded` in both languages in `src/ui/text.ts` (plan D10)
- [x] T013 [US2] Wire in `src/main.ts`: the warning and the photo per frame, the fine notice for OK and getaway only (avoiding the photo), the award notice waiting while the photo shows (plan D11, D12)

## Phase 4: User Story 3 — online (P2)

- [x] T014 [US3] Gate it so that watching and ghosts show nothing new: `pose.radar.shown` false while watching, the photo and warning gated on `watch === null` (plan D3, D7)

## Phase 5: Polish

- [x] T015 Debug snapshot fields `radarBeam`, `radarSign`, `photo`, `view.roadAheadBands`; remove `scoreboard.radar` (`src/debug/`, `src/main.ts`; plan D14)
- [x] T016 Docs: `docs/game-design.md` trap row, `CLAUDE.md` trap and debug lines (rounding up, new blocks, addresses), `README.md` (how to play, radar, roadmap Done) (plan D15)
- [x] T017 `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build` green
- [x] T018 Playwright screenshots (online with two pages left to Web QA, SC-006) on the production build: day, night, snow, fog at 1280 × 720, 390 × 844, 844 × 390; Reduce effects; `renderer.programs` unchanged through a fine (SC-003 to SC-005)

## Dependencies

T001 → T002, T003 → T005; T004 → T005; T006 → T008; T007 → T008; T010, T011 → T013; T012 → T013; everything → T015 to T018.
