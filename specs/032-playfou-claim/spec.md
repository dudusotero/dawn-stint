# Feature Specification: Playfou ownership line in the page head

**Feature Branch**: `dudusotero/dawn-stint-143-spec`

**Created**: 2026-12-23

**Status**: Draft

**Input**: GitHub issue #143, "Playfou ownership line in the page head", promoted to the factory by the owner from the owner-approved feature queue. The site playfou.com lists this game in its catalogue, by embedding the production address, as "not yet claimed". The owner decided on 2026-12-23 to claim it, which that site verifies with one line in the head of the production page. The change: add one line, exactly as written in the issue, inside the `<head>` of `index.html`. The value is a public verification code, not a secret: it is meant to be read by anyone in the page's source. Nothing else changes: no script, no request to that site, no text on screen. Release: the owner approves the version as always; after the deploy the owner confirms the claim on that site; the factory does nothing there. The line can be removed later, in a change of its own. Done when: the production build's `index.html` has the line in its head, once, with the exact value, and the game plays as before.

**Context** (read on `main` at `a001b3d`): `index.html` at the repository root has a `<head>` with, in order, `meta charset`, `meta viewport`, `meta theme-color`, a `meta name="description"` written over several lines, `link rel="icon"` and `<title>Dawn Stint</title>`. The build copies it into `dist/index.html` and keeps meta tags it does not know as written, so the production page carries the line with no build configuration change. Prettier checks `index.html` (`pnpm lint`); the file's tags use the self-closing ` />` form. Production is published only by the release workflow after the owner approves a version.

The line, byte for byte (the value is a public verification code, meant to be read in the page's source, not a secret):

```html
<meta name="playfou-claim" content="5b9487d24818a355f5143191c7bbeb23742813aa" />
```

## Clarifications

### Session 2026-12-23

- Q: Where inside the head does the line go? → A: Right after the `description` meta tag (before the icon link and the title). The issue only asks for "inside the `<head>`"; any place in the head serves the claim, and this one keeps the page's meta tags together. (auto-answered by agent; assumption)
- Q: May the formatter reflow or re-quote the line? → A: No: the line stays on one line exactly as quoted above, with its indentation as the only addition, and the format check passes with it unchanged; it is shorter than the file's existing one-line `viewport` tag, so the formatter has no reason to wrap it. (auto-answered by agent; from the issue and the code)
- Q: How is "the game plays as before" checked? → A: The regular checks pass (lint, typecheck, unit tests, build), and the ordinary smoke on the production build: the page loads with no console errors and a race starts. Nothing visible changes, so no Web QA scenario beyond that smoke and no `ui` label are needed; the Coordinator decides labels. (auto-answered by agent; assumption)
- Q: Is the "once" checked on the source page or the built page? → A: The issue's criterion is the built page (SC-001), checked once after the build in the PR's verification; the build copies the head unchanged, so the one automated check (FR-004) may read either the root `index.html` or the built `dist/index.html`, and the plan picks which. (auto-answered by agent; assumption)
- Q: Should the line be in production only, or in every build of the page? → A: In every build: the pull request previews and the local servers serve the same page and carry the same line. The catalogue site checks the production address only, the value is public, and a production-only switch would add build configuration that the issue rules out ("nothing else changes"). (auto-answered by agent; assumption)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The owner can claim the game on the catalogue site (Priority: P1)

The owner wants the catalogue site that already lists Dawn Stint to show it as claimed by them. That site verifies a claim by reading one line in the head of the production page; once a release with the line is deployed, the owner confirms the claim there. Players notice nothing: the game looks, sounds and plays exactly as before.

**Why this priority**: it is the whole feature: the owner's decision of 2026-12-23 to claim the listing.

**Independent Test**: build the production bundle and read its `index.html`: the line is there, once, inside the head, byte for byte as quoted above; then load the built page, see no console error and start a race.

**Acceptance Scenarios**:

1. **Given** the production build of this change, **When** its `index.html` is read, **Then** it contains the line quoted above exactly once, byte for byte, between `<head>` and `</head>`.
2. **Given** the production build of this change served locally, **When** the page is opened and a race is started from the title screen, **Then** the race starts as before the change and the console has no error.

### Edge Cases

None beyond the scenarios: the line is static, read by nobody in the game, and the same on every device.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The game's page MUST have, inside its head, exactly one line `<meta name="playfou-claim" content="5b9487d24818a355f5143191c7bbeb23742813aa" />`, byte for byte as the issue writes it (name `playfou-claim`, value the 40 characters `5b9487d24818a355f5143191c7bbeb23742813aa`).
- **FR-002**: The production build's page MUST carry the line unchanged and exactly once, inside its head.
- **FR-003**: The change MUST NOT add or alter anything else in the game: no script, no request to the catalogue site or any other site, no text or element on screen, no new player-facing string, no sound, no rule and no saved data.
- **FR-004**: An automated check MUST fail if the line is missing, appears more than once, sits outside the head or differs from the quoted text by any character.

### Key Entities

- **Ownership line**: one `meta` tag in the page head with the name `playfou-claim` and a fixed 40-character value; a public verification code the catalogue site reads from the page's source, never read by the game.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: After a production build, the built `index.html` contains the quoted line exactly 1 time, and that occurrence lies between `<head>` and `</head>`.
- **SC-002**: The repository's checks (lint with the format check, typecheck, unit tests, build) pass on the change, and the automated check of FR-004 runs in CI and passes.
- **SC-003**: The production build served locally loads with 0 console errors and a race starts from the title screen, as before the change.

## Assumptions

- The line goes right after the `description` meta tag; any place inside the head satisfies the issue.
- The value is a public verification code given by the owner in the issue; it is not a secret and may be committed, quoted in the spec and shown in the page's source (the issue says so).
- The build needs no configuration change: it copies the root page's head, unknown meta tags included, into the built page. Every build carries the line (production, pull request previews, local servers); only the production address matters to the catalogue site.
- Nothing visible changes, so the feature needs no `ui` label and no Web QA beyond the ordinary smoke; the Coordinator decides labels.
- No `CREDITS.md` entry, no string in `src/ui/text.ts`, nothing in `src/core/` and no change to `docs/game-design.md`: the line is neither an asset, nor text on screen, nor a rule, nor a product decision of the design document.
- The release goes as always: the owner approves the version, the release workflow deploys it, and the owner confirms the claim on the catalogue site afterwards. The factory makes no request to that site and does nothing there.

## Later

- Removing the line, in a change of its own, if the owner asks (the issue).
- Anything on the catalogue site itself (confirming the claim, the listing's text or images): the owner's, outside the repository.
