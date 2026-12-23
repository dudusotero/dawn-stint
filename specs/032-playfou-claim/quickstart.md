# Quickstart: Playfou ownership line in the page head

1. `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`: all pass; `tests/page/playfou-claim.test.ts` passes.
2. SC-001: `dist/index.html` contains `<meta name="playfou-claim" content="5b9487d24818a355f5143191c7bbeb23742813aa" />` exactly once, between `<head>` and `</head>` (for example `grep -c` on the built page gives 1).
3. SC-003: `pnpm preview`, then a Playwright script with the web-qa-kit library (`openGame` at 1280×720 with api `__dawn`, `trackProblems`) opens `http://localhost:4173/?debug=1`, starts a race from the title screen and waits for `__dawn.snapshot().scene === 'race'` with the race's tick advancing; 0 console errors. The PR author pastes the command and its output in the PR under "Proof of Done".
