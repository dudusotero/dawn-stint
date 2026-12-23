# Feature Specification: Delete a pull request's preview when it closes

**Feature Branch**: `dudusotero/spec-132-preview-cleanup`

**Created**: 2026-12-23

**Status**: Draft

**Input**: GitHub issue #132, "Delete a pull request's Cloudflare preview when it closes", written by the owner on 2026-12-23. Every pull request gets a Cloudflare Worker Preview, `pr-<n>`, and nothing ever deletes it. Each one holds two Durable Object namespaces of its own (`Room` and `RoomList`), and the account's free plan allows 100 in all, so on 2026-12-23 the preview of PR #131 was refused with "This account has reached the Workers Free limit of 100 Durable Object namespaces per account" (code 10067), and the owner could not play the release candidate. When a pull request of this repo closes, merged or not, GitHub Actions deletes its preview with `wrangler preview delete` and the exact name `pr-<n>`; a CI run of that pull request still in progress must not create the preview again afterwards. The same workflow can be started by hand and then deletes the previews of every closed pull request, to clear those left over from before; it leaves the previews of open pull requests alone, a preview that is already gone is not an error, the first such run after the merge clears the backlog, and the log lists what was deleted without the account's id. It only ever deletes previews named `pr-<number>`: never the `dawn-stint` Worker, its production deployments or its production Durable Objects; any other name is refused before the command runs. It uses the repository's existing Cloudflare secrets, only inside GitHub Actions, with the smallest `GITHUB_TOKEN` permissions it needs, never on pull requests from forks; it deploys nothing and adds no deploy trigger; a failed cleanup never fails CI or blocks a release. `CLAUDE.md` says when previews are deleted. **Done when**: closing a pull request removes its preview, the run by hand removes those of all closed pull requests and keeps those of the open ones, the production game and its online rooms still work, and the rule for the allowed names has a test.

**Context** (read in `main` at `a43c08e` and in the pinned wrangler 4.173.1 on 2026-12-23): `.github/workflows/ci.yml` runs on `pull_request` with the default activity types (opened, synchronize, reopened; not closed) and on pushes to `main`, in the concurrency group `ci-<ref>` with `cancel-in-progress`. Its step "Preview" runs only for pull requests from branches of this repo, is `continue-on-error`, skips when the secrets are missing, and runs `wrangler preview --name "pr-$PR"`, then posts one comment with the preview's address `https://pr-<n>-dawn-stint.<account subdomain>.workers.dev`. `wrangler.jsonc` declares the Worker `dawn-stint` with the Durable Object bindings `ROOMS` (`Room`) and `LIST` (`RoomList`), declared again under `previews`, so each preview gets its own two namespaces while production keeps its own. The pinned wrangler has `wrangler preview delete` (open beta: "Delete a Preview and all its deployments", options `--name`, `--worker-name`, `-y`/`--skip-confirmation`), which deletes the one named preview of the Worker in the config; it has no command that lists previews. This feature is CI tooling only: no game code, nothing a player sees, no player-facing string.

## Clarifications

### Session 2026-12-23

- Q: How does the run by hand find "the previews of every closed pull request" when the pinned wrangler cannot list previews? → A: From GitHub: it asks for every closed pull request of this repo and deletes `pr-<n>` for each one by its exact name; a name with no preview behind it counts as already gone. It never lists or deletes anything on the Cloudflare side by any other name. (auto-answered by agent)
- Q: How does a run tell "already gone" apart from a real failure? → A: The delete of a missing preview fails with Cloudflare's "not found" answer; that answer, and only that one, is logged as "already gone" and counts as success. Any other failure is logged as failed for that name, and the run goes on with the next name. (auto-answered by agent)
- Q: What may the run's log show? → A: Per name, one line with the preview's name and its outcome (deleted, already gone, refused or failed), and at the end the counts of each. Never the account's id, the token or the raw output of a failed command beyond its error message with the account's id removed. (auto-answered by agent)
- Q: Which closed pull requests does the close trigger cover? → A: Only pull requests whose branch is in this repo, the same ones that get a preview; a pull request from a fork never had one and its run gets no secrets. The run by hand covers every closed pull request number, since a missing preview is not an error. (auto-answered by agent)
- Q: What happens to a pull request that is reopened? → A: Its next CI run creates the preview again, as today (reopened is one of CI's activity types), and its next close deletes it again. (auto-answered by agent)
- Q: Who starts the run by hand, and when? → A: Once, right after this feature is merged, by the owner or by the Coordinator; later only when a close's cleanup failed. It only deletes `pr-<number>` previews, which the next push to an open pull request recreates, so it is no production action. (auto-answered by agent; the Coordinator confirms who starts it)
- Q: Does the comment with the preview's address change when the preview is deleted? → A: No. Editing it would need write access to pull requests; the rule in `CLAUDE.md` tells everyone that a closed pull request has no preview. Changing the comment is Later. (auto-answered by agent)
- Q: Should a schedule run the cleanup regularly, as a safety net? → A: No. The close trigger covers every new close and a run by hand covers a failed one; a schedule is Later. (auto-answered by agent)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - A closed pull request's preview is deleted (Priority: P1)

When a pull request of this repo closes, merged or not, its preview `pr-<n>` is deleted shortly after, together with its two Durable Object namespaces, so the account never fills up with previews nobody plays and the next pull request's preview is never refused for lack of room.

**Why this priority**: this is what stops the leak; without it every pull request adds two namespaces for good.

**Independent test**: open a throwaway pull request from a branch of this repo, wait for its preview comment and open the address; close it without merging and open the address again after the cleanup run ends; read that run's log.

**Acceptance Scenarios**:

1. **Given** an open pull request from a branch of this repo whose preview serves the game, **When** the pull request is merged or closed without merging, **Then** a cleanup run deletes the preview with the exact name `pr-<n>`, its log lists `pr-<n>` as deleted, and the preview's address no longer serves the game.
2. **Given** a pull request whose CI run is still in progress when it closes, **When** that run ends, **Then** the preview is gone and stays gone: no later step of that run creates it again.
3. **Given** a pull request from a fork, **When** it closes, **Then** no cleanup runs for it.
4. **Given** a cleanup run that fails (Cloudflare unreachable or the secrets missing), **When** it ends, **Then** no check of the pull request or of `main` shows as failed and the release workflow is untouched; the log says what failed.

---

### User Story 2 - Clearing the backlog by hand (Priority: P1)

Someone with access to the repository's Actions starts the cleanup by hand; it deletes the previews of every closed pull request, keeps those of the open ones, and its log lists what it deleted. The first such run, right after this feature is merged, clears the previews left over from before, freeing room for new ones.

**Why this priority**: the account is full today; until the backlog is cleared, no new preview can be created, whatever the close trigger does.

**Independent test**: after the merge, start the run by hand; read its log; open the address of a closed pull request's preview and of an open one's; then open a new pull request and check that its preview is created.

**Acceptance Scenarios**:

1. **Given** closed pull requests with and without previews and open pull requests with previews, **When** the run by hand ends, **Then** each closed pull request's `pr-<n>` is listed as deleted or already gone, no open pull request's name appears, and every open pull request's preview that served the game before the run still does.
2. **Given** the backlog run has ended, **When** a new pull request's CI run reaches its Preview step, **Then** the preview is created and linked, with no "limit of 100 Durable Object namespaces" error.
3. **Given** the backlog run has ended, **When** the production game is opened and two pages create and join one online room, **Then** the game loads and both pages see each other in the room's lobby, as before the run.

---

### User Story 3 - Only `pr-<number>` can ever be deleted (Priority: P2)

Whatever a run is given, it can delete nothing but a preview named `pr-` followed by a pull request number. Any other name is refused and logged before any delete command runs, so production, its deployments and its online rooms are out of reach.

**Why this priority**: a mistake here could take the production game or its online rooms down; the check costs little and is tested.

**Independent test**: the automated test of the name rule, run by `pnpm test` in CI.

**Acceptance Scenarios**:

1. **Given** the names `pr-1` and `pr-132`, **When** the name rule checks them, **Then** both are allowed.
2. **Given** the names `dawn-stint`, the empty name, `pr-`, `pr-0`, `pr-01`, `pr-1a`, `PR-1`, `pr--1`, ` pr-1`, `pr-1 ` and `pr-1 dawn-stint`, **When** the name rule checks them, **Then** every one is refused, and a run that met one would log it as refused without running any delete command for it.

---

### Edge Cases

- A pull request that never got a preview (the Preview step failed, or a fork's pull request in the run by hand): its name is logged as already gone and the run succeeds.
- A pull request is reopened after its preview was deleted: its next CI run creates the preview again and its next close deletes it again.
- The close cleanup failed: the preview stays until the next run by hand, which deletes it.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: When a pull request from a branch of this repo closes, merged or not, GitHub Actions MUST delete its preview with `wrangler preview delete` and the exact name `pr-<n>`, `<n>` being that pull request's number, for the Worker `dawn-stint` and without a confirmation prompt. A pull request from a fork MUST get no cleanup run.
- **FR-002**: Once the cleanup of a closed pull request has ended, a CI run of that pull request MUST NOT create its preview again: a run still in progress at the close either ends before the delete or creates nothing after it. Only reopening the pull request brings a preview back (its next CI run).
- **FR-003**: The same workflow MUST be startable by hand; it then MUST try `pr-<n>` for every closed pull request of this repo, in order of number, and MUST NOT touch the preview of any open pull request. A preview that is already gone MUST count as success; any other failure for one name MUST be logged and MUST NOT stop the run from trying the next names. Every run, by hand or on a close, MUST log per name the name and its outcome (deleted, already gone, refused or failed) and the counts of each at the end, and MUST NOT print the account's id or the token.
- **FR-004**: Before any delete command runs, the name MUST pass one rule: `pr-` followed by a whole number from 1 with no leading zero, and nothing else (no other prefix, case, sign, space or trailing text). A name that fails MUST be refused and logged, and no delete command may run for it. The rule MUST live in one place used by both triggers and MUST have an automated test that CI runs.
- **FR-005**: The workflow MUST only delete previews: it MUST NOT delete or change the `dawn-stint` Worker, its production deployments, its production Durable Objects or any secret, MUST NOT deploy, and MUST add no deploy trigger; `deploy.yml` and the CI's Preview step keep their triggers.
- **FR-006**: The workflow MUST use the existing secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`, only inside GitHub Actions, and a `GITHUB_TOKEN` with no write permission and no read permission beyond what it uses (the contents and the list of pull requests). A failed cleanup MUST NOT fail a CI check of the pull request or of `main` and MUST NOT block a release; a run without the secrets says so and deletes nothing.
- **FR-007**: The Deploy section of `CLAUDE.md` MUST say that a pull request's preview is deleted when the pull request closes, merged or not, and that the run by hand clears the previews of all closed pull requests, so that nobody counts on the preview of a closed pull request.

### Key Entities

- **Preview name**: `pr-<n>`, one per pull request from a branch of this repo, the only kind of name a run may delete.
- **Run outcome per name**: deleted, already gone, refused or failed, as logged.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: For a pull request closed after the merge (merged or not), its preview's address no longer serves the game within 10 minutes of the close, or of the end of a CI run of that pull request that was still in progress at the close, and the cleanup run's log lists `pr-<n>` as deleted.
- **SC-002**: After the first run by hand: every pull request closed when it started has its `pr-<n>` listed as deleted or already gone, no open pull request's name is in the log, every open pull request that had a preview before the run still has it serving the game, and the log does not contain the account's id.
- **SC-003**: After that run, the next pull request's preview is created with no "limit of 100 Durable Object namespaces" error (code 10067), and the production game at its public address loads and two pages can create and join one online room.
- **SC-004**: The name rule's automated test allows the 2 names and refuses the 11 names of User Story 3, and runs in CI with `pnpm test`.
- **SC-005**: Over the first 5 cleanup runs after the merge, no CI check of a pull request or of `main` shows as failed because of the cleanup, and `deploy.yml` is unchanged by this feature.

## Assumptions

- Deleting a preview frees its two Durable Object namespaces, as the issue states ("Each one holds two Durable Object namespaces of its own"); SC-003 checks it in practice.
- The existing `CLOUDFLARE_API_TOKEN` can delete the previews it creates: `wrangler preview delete` calls the same Workers previews resource of the account as `wrangler preview`, so no wider permission is expected. If the first run shows a permission error, it goes to the owner; no agent widens the token or adds a secret.
- A delete of a preview that does not exist fails with Cloudflare's "not found" answer, which the run can tell apart from other failures by its error code or message; the plan pins which one from the pinned wrangler's output.
- The pinned wrangler 4.173.1 has `wrangler preview delete` with `--name`, `--worker-name` and `-y` and no command that lists previews; the run by hand works from GitHub's list of closed pull requests. `wrangler preview delete` is marked open beta.
- The first run by hand is started once right after the merge, by the owner or by the Coordinator. It is no production action: it deletes only `pr-<number>` previews, which the next push to an open pull request recreates.
- A closed pull request's preview comment keeps its address, which then serves nothing; `CLAUDE.md` says so.
- The cleanup is CI tooling only: no game code, nothing a player sees or hears, no player-facing string, no `ui` label and no Web QA. The rule for allowed names is the only logic that gets a unit test.

## Later

- Marking the preview comment of a closed pull request as removed.
- A scheduled cleanup run as a safety net for failed close runs.
- Listing the account's previews on the Cloudflare side to find any not named `pr-<number>` (the pinned wrangler has no list command).
