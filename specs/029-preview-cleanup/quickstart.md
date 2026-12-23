# Quickstart: Delete a pull request's preview when it closes

## Locally (before the PR)

- `pnpm test` runs `tests/scripts/preview-names.test.ts`: `pr-1` and `pr-132` allowed; `dawn-stint`, ``, `pr-`, `pr-0`, `pr-01`, `pr-1a`, `PR-1`, `pr--1`, ` pr-1`, `pr-1 ` and `pr-1 dawn-stint` refused (SC-004).
- `pnpm lint`, `pnpm typecheck`, `pnpm build`.
- Never run the script or wrangler against the account from a machine.

## After the merge (owner or Coordinator, once)

1. **Backlog (User Story 2)**: Actions, "Preview cleanup", Run workflow on `main`. The log lists `pr-<n>` for every closed pull request as deleted or already gone, no open pull request's number, the four counts, and no account id. If missing names show as `failed` with a code other than 10025, the not-found rule needs a fix (research R2); the run is still green.
2. **Close (User Story 1)**: open a throwaway pull request from a branch of this repo, wait for its preview comment and open the address; push once more and close the pull request while that CI run is still in progress. The cleanup run waits for CI (same concurrency group), then logs `pr-<n>: deleted`; the address no longer serves the game.
3. **New preview and production (SC-003)**: the next pull request's Preview step creates its preview with no code 10067; the production game loads and two pages meet in one online room.
