# Research: Delete a pull request's preview when it closes

## R1. Keeping a CI run in progress from recreating the preview (FR-002)

- **Decision**: the close run takes CI's concurrency group of that pull request, `ci-refs/pull/<n>/merge` built from its number, with `cancel-in-progress: false`; a run by hand takes `preview-cleanup-backlog`.
- **Rationale**: concurrency groups are shared by every workflow of a repository. CI's run of a pull request has `github.ref` `refs/pull/<n>/merge`, but the `closed` event of a merged pull request has the base branch (`refs/heads/main`) there, which would put the cleanup in CI's `main` group, whose push run cancels it; so the group is built from the number. A run that joins a group with `cancel-in-progress: false` waits while another run of the group is in progress and replaces a run of the group that is still pending, so the delete always comes after the Preview step of the last CI run of that pull request, and a pending CI run of a closed pull request is dropped. A closed pull request gets no new CI run until it is reopened (`synchronize` does not fire on a closed pull request), and a reopen is meant to bring the preview back. The run by hand must not share `ci-refs/heads/main`: CI's runs on `main` cancel in progress and would cut the backlog run off. A `closed` event runs the workflow as it stands in that pull request's merge ref, so a pull request opened before this feature may get no close run; the run by hand catches it.
- **Alternatives considered**: a state check in CI's Preview step (the close can land between the check and the upload); polling CI runs from the cleanup (more code, still racy); `cancel-in-progress: true` on the cleanup (it would cancel the CI run, failing the pull request's check).

## R2. Telling "already gone" from a failure

- **Decision**: a failed `wrangler preview delete` whose output has `[code: 10025]` is already gone; every other failure is failed.
- **Rationale**: in wrangler 4.173.1 `deletePreview` sends `DELETE /accounts/<id>/workers/workers/<worker>/previews/<name>` and does not catch errors; `throwFetchError` prints each Cloudflare error as `<message> [code: <n>]` under `A request to the Cloudflare API (<path>) failed.`. Wrangler's own code reads code 10025 as "Preview not found" (`previewNotFoundMessage` for the preview's deployments and secrets, `getPreview` before an upload). The path in that header holds the account's id, so the message is redacted before it is logged.
- **Alternatives considered**: matching the HTTP status 404 (wrangler does not print it); matching the word "not found" (would also match a missing Worker, code 10007, which must count as failed). Not checkable without the account; the first real run confirms it (quickstart).

## R3. Running a TypeScript script in Actions

- **Decision**: `node scripts/preview-cleanup.ts` on Node 26, which strips types without a flag; the runner imports `./preview-names.ts` with its extension; `tsconfig.json` gets `allowImportingTsExtensions` (allowed with `noEmit`) and includes `scripts`.
- **Rationale**: no `tsx` or build step, no new dependency; `erasableSyntaxOnly` already keeps the code strippable; the pure module is imported by Vitest like any other.
- **Alternatives considered**: a Bash loop in the workflow (the name rule would not be unit-testable, as the issue asks); a `.mjs` script (no typecheck).

## R4. Listing the closed pull requests

- **Decision**: `gh api --paginate "repos/$REPO/pulls?state=closed&per_page=100" --jq '.[].number' | sort -n` in the workflow, with `pull-requests: read`.
- **Rationale**: the pinned wrangler has no command that lists previews (Clarification 1); GitHub's list holds every closed pull request, forks' included (their names count as already gone). About 130 today, two pages.
