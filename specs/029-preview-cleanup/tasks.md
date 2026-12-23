---

description: "Task list for the preview cleanup"
---

# Tasks: Delete a pull request's preview when it closes

**Input**: Design documents from `specs/029-preview-cleanup/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/cleanup-run.md, quickstart.md

**Tests**: the spec asks for one automated test of the name rule (FR-004, SC-004); it also covers the outcome rule and the redaction. The workflow is checked once after the merge (quickstart.md).

## Format: `[ID] [P?] [Story] Description`

## Phase 1: Setup

- [x] T001 [P] Add `scripts` to `include` and `allowImportingTsExtensions: true` in tsconfig.json (plan D11)
- [x] T002 [P] Give `scripts/**/*.ts` Node's globals in eslint.config.js (plan D11)

## Phase 2: Foundational (the pure module both triggers use)

- [x] T003 Create scripts/preview-names.ts with `isPreviewName` (data-model.md `Preview name`), `previewNameFor`, `outcomeOf` (data-model.md `Outcome`, code 10025 per research R2), `redact` and `errorMessage` (data-model.md `Redaction`) and `summaryLine` (data-model.md `Summary`), per contracts/cleanup-run.md
- [x] T004 [P] [US3] Write tests/scripts/preview-names.test.ts: the 2 allowed and 11 refused names of spec User Story 3, `previewNameFor` with a stray argument, `outcomeOf` on exit 0, on wrangler's `[code: 10025]` output and on another code (10007) and a timeout, `redact` on an `/accounts/<32 hex>/` path, `errorMessage` length and ANSI stripping, `summaryLine`

## Phase 3: User Story 1 - A closed pull request's preview is deleted (P1)

**Goal**: closing a pull request of this repo deletes `pr-<n>`, after any CI run of it still in progress.

**Independent test**: quickstart.md, scenario 2.

- [x] T005 [US1] Create scripts/preview-cleanup.ts: read the arguments, stop with `Cloudflare secrets are not set: nothing deleted.` when a secret is empty, refuse names failing `isPreviewName` without running anything, run `node node_modules/wrangler/bin/wrangler.js preview delete --name <name> --worker-name dawn-stint -y` per allowed name with `spawnSync` (argument array, 60 s timeout, output captured, `WRANGLER_SEND_METRICS=false`), log one line per name and the summary (also to `GITHUB_STEP_SUMMARY` when set), exit 0 (plan D5 to D8)
- [x] T006 [US1] Create .github/workflows/preview-cleanup.yml: `pull_request` `closed` and `workflow_dispatch`; permissions `contents: read`, `pull-requests: read`; workflow concurrency `ci-${{ github.ref }}` on a close and `preview-cleanup-backlog` on a dispatch, `cancel-in-progress: false`; one job `delete previews` (`if`: a dispatch, or the head repo is this repo), `timeout-minutes: 40`; checkout without credentials, pnpm, Node 26, `pnpm install --frozen-lockfile` and the cleanup step `continue-on-error`; the cleanup step gets the two secrets and passes the closed pull request's number to the script (plan D1, D2, D8 to D10)

## Phase 4: User Story 2 - Clearing the backlog by hand (P1)

**Goal**: a run by hand tries `pr-<n>` for every closed pull request and never an open one.

**Independent test**: quickstart.md, scenario 1.

- [x] T007 [US2] In .github/workflows/preview-cleanup.yml, on `workflow_dispatch` list the closed pull requests with `gh api --paginate "repos/$REPO/pulls?state=closed&per_page=100" --jq '.[].number' | sort -n` and pass them to the script; a failed listing is logged and deletes nothing (plan D3, research R4)

## Phase 5: User Story 3 - Only `pr-<number>` can ever be deleted (P2)

**Goal**: the rule refuses every other name before any command; covered by T003 and T004 (the test is the story's independent test).

## Phase 6: Polish

- [x] T008 Update the Deploy section of CLAUDE.md: the preview of a pull request is deleted when it closes, merged or not; the run by hand ("Preview cleanup") clears every closed pull request's preview; only `pr-<number>` names; it never fails a check (FR-007, plan D12)
- [x] T009 Run `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build`; all pass

## Dependencies

- T001, T002 → T003 → T004, T005 → T006 → T007; T008 any time; T009 last.
- User stories: US3's rule (T003) comes first, since US1 and US2 both run through it; US2 extends US1's workflow.

## Parallel example

- T001 and T002 together; T004 and T005 together once T003 is done.

## Implementation strategy

One slice, `Risk: low`: everything above in one PR. MVP is US1 plus the rule; US2 is a few lines more in the same workflow and is needed at once to clear today's backlog.
