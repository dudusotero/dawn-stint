# Tasks: The photo of the fine on upright phones

**Input**: [spec.md](./spec.md), [plan.md](./plan.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/debug-api.md](./contracts/debug-api.md). One slice, one branch.

## Phase 1: Foundation (blocks every story)

- [ ] T001 Add `uprightPhone`, `skyPhotoLayout` (top of the band, centred else nearest clear x, else centre; plan D2), `photoPlaceFor` (plan D4) and `PhotoPlace.where` to `src/ui/photo-layout.ts`
- [ ] T002 Add `skyDiscsAt(tick)` (backdrop layout and fog at a race tick, plan D3) to `src/render/stage.ts`

## Phase 2: User Story 1 — the photo in the sky (P1)

- [ ] T003 [US1] In `src/main.ts`: collect the discs that count over the fine's 120 ticks, lay out both places in `updatePhoto()` and pick with `photoPlaceFor`, once per fine and after a resize (plan D3, D4)
- [ ] T004 [US1] In `src/main.ts`: call `updatePhoto()` before `updateRadarSign()` and hide the warning while the photo shows in the sky (plan D5)
- [ ] T005 [US1] Tests in `tests/ui/photo-sky.test.ts`: US1 scenario 1 (the sky at the 12 upright sizes of SC-001, for a fine at every 5 s of the day: at least 6 px above the horizon line and inside the safe area, 4 px clear of every counting disc over the 2 s whenever a clear place exists on the line; SC-001, SC-002), scenario 2 (360 × 640 at 72 s, the print at least 4 px clear of the sun over the 2 s, left of the centre), scenario 3 (844 × 390, 740 × 360, 768 × 1024, 1280 × 720 keep spec 037's place below: `photoPlaceFor` returns `photoLayout`'s own result, unchanged from `main`)

## Phase 3: User Story 2 — never a silent fine (P2)

- [ ] T006 [US2] Restore `fineRead` "{speed} km/h: +{added}" in `src/ui/text.ts` (both languages) and add `notice` to `photoTexts` in `src/ui/format.ts`
- [ ] T007 [US2] In `src/main.ts`: keep `photoNone` when both places are null and write the notice (20 px, 180 ticks from the fine's tick) in `updatePolice()` (plan D6, D7)
- [ ] T008 [US2] Test in `tests/ui/photo-sky.test.ts`: US2 scenario 1 (a screen with no room in either place gives null; the notice reads "200 km/h: +3" in English and Portuguese and shows for 180 ticks)

## Phase 4: User Story 3 — the strips keep clear (P3)

- [ ] T009 [US3] In `src/main.ts`: `markerAvoid()` adds the photo's rect and the notice's rect while the fine's notice shows (plan D8)
- [ ] T010 [US3] Test in `tests/ui/photo-sky.test.ts`: US3 scenario 1 (390 × 664, `layoutMarkers` with the photo's box in its avoid list: the behind strip drawn and clear of it)

## Phase 5: Debug and docs

- [ ] T011 Add `photo.where` to the snapshot (`src/debug/api.ts`, `photoSnapshot` in `src/main.ts`); `fineNotice` already reports kind `fine` with its text (contract)
- [ ] T012 [P] Update `CLAUDE.md` (the upright sizes 390 × 664, 393 × 659, 360 × 640, 412 × 732 beside 390 × 844; the photo's place; the debug lines) and `README.md` (the photo in the sky on an upright phone)
- [ ] T013 Run `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`

## Dependencies

T001, T002 before T003; T003 before T004, T007, T009; T006 before T007; tests after their story's code. T012 any time.

## Coverage

FR-001 T001, T003, T005; FR-002 T001, T002, T003, T005; FR-003 T004; FR-004 T001, T005; FR-005 T006 to T008; FR-006 T009, T010; FR-007 nothing changes (existing tests); FR-008 T011, T012. SC-001 to SC-004 by T005, T008, T010; SC-005, SC-006 by Web QA (quickstart).
