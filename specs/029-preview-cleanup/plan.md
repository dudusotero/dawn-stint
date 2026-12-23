# Implementation Plan: Delete a pull request's preview when it closes

**Branch**: `dudusotero/029-preview-cleanup` | **Date**: 2026-12-23 | **Spec**: [spec.md](./spec.md)

## Summary

One new workflow, `.github/workflows/preview-cleanup.yml`, started by a pull request's `closed` event (branches of this repo only) and by hand (`workflow_dispatch`). It works out the pull request numbers (the closed one, or every closed pull request from GitHub's list) and hands them to one Node script, `scripts/preview-cleanup.ts`, run by Node 26's own type stripping. The script turns each number into `pr-<n>`, checks it against the name rule, runs `wrangler preview delete --name pr-<n> --worker-name dawn-stint -y` for each allowed name one after the other, sorts each outcome into deleted, already gone (Cloudflare's code 10025), refused or failed, logs one line per name and the counts, and always ends with exit code 0. The name rule, the outcome rule and the redaction of the account's id are a small pure module, `scripts/preview-names.ts`, with a Vitest test. FR-002 comes from GitHub's concurrency: the close run joins CI's own group `ci-<ref>` with `cancel-in-progress: false`, so it waits for a CI run of that pull request still in progress and deletes after it. `CLAUDE.md`'s Deploy section says when previews are deleted.

## Technical Context

**Language/Version**: TypeScript (strict) run directly by Node 26 (type stripping, `erasableSyntaxOnly` already on); GitHub Actions YAML and Bash for the workflow.

**Primary Dependencies**: wrangler 4.173.1 (already a dev dependency; `preview delete` is open beta), the `gh` CLI of the GitHub runner. No new dependency.

**Storage**: N/A.

**Testing**: Vitest, `tests/scripts/preview-names.test.ts`: the 2 allowed and 11 refused names of User Story 3 (SC-004), the outcome rule on wrangler's real output shapes and the redaction. The workflow itself is checked once by hand after the merge (quickstart).

**Target Platform**: GitHub Actions `ubuntu-latest`.

**Project Type**: CI tooling of the static web game; no game code, nothing a player sees, no player-facing string.

**Performance Goals**: the backlog run deletes about 130 names one wrangler start at a time (2 to 5 s each, about 10 minutes); the job's `timeout-minutes` is 40, each wrangler call is cut off after 60 s.

**Constraints**: only names `pr-<n>` reach wrangler; never the account's id or the token in the log; the `GITHUB_TOKEN` reads only `contents` and `pull-requests`; a failed cleanup never fails a check.

**Scale/Scope**: about 250 changed lines outside tests and docs; one slice, `Risk: low`.

## Decisions

| Point | Decision | Why, and what was rejected |
|---|---|---|
| D1. Triggers | `pull_request: types: [closed]` and `workflow_dispatch`, one job `delete previews` whose `if` lets through a dispatch or a close of a pull request whose head repo is this repo | FR-001, FR-003, FR-006. `pull_request_target` rejected: it would run with secrets for forks' pull requests, which never had a preview |
| D2. FR-002 | Workflow-level `concurrency`: on a close, `group: ci-refs/pull/<n>/merge` built from the pull request's number (CI's group for that pull request; `github.ref` is the base branch on a merged pull request) with `cancel-in-progress: false`, so the close run queues behind a CI run in progress and replaces a CI run still pending; a dispatch uses its own group `preview-cleanup-backlog`, so a push to `main` (CI's group `ci-refs/heads/main`, which cancels in progress) never cancels the backlog run | Spec review note (research R1). Rejected: a check of the pull request's state inside CI's Preview step (stays racy) and polling |
| D3. Which numbers | Close: `github.event.pull_request.number`. Dispatch: `gh api --paginate "repos/$REPO/pulls?state=closed&per_page=100" --jq '.[].number'`, sorted by number; open pull requests are never in that list | FR-003, Clarification 1 |
| D4. Name rule | `isPreviewName(name)`: `/^pr-[1-9][0-9]*$/` and nothing else; the script builds `pr-<argument>` from the raw text of each argument and checks it before anything else, so a stray argument is refused rather than repaired | FR-004, User Story 3 |
| D5. The command | `node node_modules/wrangler/bin/wrangler.js preview delete --name <name> --worker-name dawn-stint -y`, through `spawnSync` with an argument array (no shell), stdout and stderr captured, 60 s timeout, `WRANGLER_SEND_METRICS=false`; never without `--name` (wrangler would fall back to the git branch) and never without `-y` (it would wait for a prompt) | FR-001, spec review note |
| D6. Already gone | Wrangler prints Cloudflare's errors as `<message> [code: <n>]`; a preview that does not exist answers code 10025, which wrangler itself treats as "Preview not found" elsewhere (`previewNotFoundMessage`, `getPreview`). Exactly `[code: 10025]` in a failed call's output counts as already gone; anything else is failed | FR-003, Clarification 2 (research R2) |
| D7. Log | Per name `pr-<n>: deleted`, `already gone`, `refused` or `failed: <message>`; the message is the wrangler error's first lines with ANSI codes stripped, every `/accounts/<id>/` path and every 32-digit hex string masked and cut at 300 characters; the end gives the four counts, also in the step summary; wrangler's raw output is never printed | FR-003, Clarification 3 |
| D8. Never failing | The script exits 0 whatever each name's outcome, says so and deletes nothing when a secret is empty; the install and cleanup steps are `continue-on-error`; the job's name has no "typecheck" in it (the factory's CI automation matches failing checks by that word) | FR-006, SC-005 |
| D9. Token and secrets | Workflow `permissions: contents: read, pull-requests: read`; checkout with `persist-credentials: false`; the two Cloudflare secrets only in the cleanup step's `env` | FR-006 |
| D10. Install | `pnpm/action-setup`, `actions/setup-node` (Node 26, pnpm cache) and `pnpm install --frozen-lockfile`, as CI; no build (the delete reads `wrangler.jsonc` but not `dist/`) | FR-005 |
| D11. Where the module lives | `scripts/preview-names.ts` (pure) and `scripts/preview-cleanup.ts` (the runner); `tsconfig.json` includes `scripts` and allows `.ts` import extensions (Node needs them; nothing is emitted), ESLint gives `scripts/` Node's globals | Issue's "Done when"; research R3 |
| D12. Docs | `CLAUDE.md` Deploy: a bullet on the cleanup (when it runs, the run by hand, only `pr-<number>`, never failing), and the Preview bullet says a closed pull request has no preview | FR-007 |

## Points the spec review raised (non-blocking), settled here

- **FR-002 through a shared concurrency group** with `cancel-in-progress: false`: D2. To be confirmed on a real pull request after the merge (quickstart, scenario 2).
- **Always `--name` and `-y`**: D5; the script has no path that omits either.
- **Pin the not-found output**: D6, code 10025 from the pinned wrangler's own handling; if the first real run shows another answer for a missing name, those names log as failed (never as deleted), the run still succeeds, and the rule gets a fix.
- **Backlog job timeout**: D5 and Technical Context: 40 minutes for about 130 names, 60 s per call.

## Constitution Check

| Principle | Check | Status |
|---|---|---|
| I. Simplicity | No new dependency, no service; one workflow and one script | Pass |
| II. Original content | No asset | Pass |
| III. Deterministic core | `src/core/` untouched | Pass |
| IV. Factory | From issue #132 with `factory`; production gate kept: no deploy, no deploy trigger, `deploy.yml` unchanged; previews are not production; no repository settings or secrets changed (the workflow only reads existing secrets inside Actions) | Pass |
| V. Proof of Done | Unit test for the name rule; CI green; no `ui` label | Pass |
| VI. Proportionate rigor | One test file for the logic; the workflow checked once after the merge | Pass |
| VII. Desktop and touch | Nothing a player sees | N/A |
| VIII. Living horizon | Nothing drawn | N/A |
| Technical constraints | Public repo: the log masks the account's id; no machine paths | Pass |

Re-checked after the design: no violation, Complexity Tracking empty.

## Project Structure

### Documentation (this feature)

```text
specs/029-preview-cleanup/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/cleanup-run.md
└── tasks.md
```

### Source Code (repository root)

```text
.github/workflows/preview-cleanup.yml   # new: close and by-hand triggers, concurrency, token
scripts/preview-names.ts                # new, pure: name rule, outcome rule, redaction, summary
scripts/preview-cleanup.ts              # new: runs wrangler per name, logs, exit 0
tests/scripts/preview-names.test.ts     # new
tsconfig.json, eslint.config.js         # scripts/ typechecked and linted
CLAUDE.md                               # Deploy section
```

**Structure Decision**: a top-level `scripts/` for repository tooling, outside `src/` (shipped game) and `worker/` (the relay), so nothing in it reaches the build.

## Complexity Tracking

None.
