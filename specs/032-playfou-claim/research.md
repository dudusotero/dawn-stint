# Research: Playfou ownership line in the page head

## R1: Which page the FR-004 check reads

- Decision: the unit test reads the root `index.html`.
- Rationale: CI runs the tests before the build, so `dist/` does not exist then; Vite copies unknown meta tags of the head unchanged, and the PR author checks `dist/index.html` once after the build (SC-001).
- Alternatives considered: reading `dist/index.html` in a test (needs a build first, breaks `pnpm test` alone); a CI grep step (a second place for the same check).

## R2: How the check finds the head

- Decision: split the file at `<head>` and `</head>`, count the exact line in the whole file (1) and inside the head (1).
- Rationale: the page has one head; a plain string count is exact byte for byte and needs no HTML parser dependency.
- Alternatives considered: an HTML parser (a new dev dependency for one tag).

## R3: Who runs SC-003

- Decision: the build PR's author runs the smoke once with the web-qa-kit library (`openGame`, `trackProblems`) on `pnpm preview` and pastes the command and its output in the PR's Proof of Done.
- Rationale: without a `ui` label no Web QA agent runs (review note on PR #145).
