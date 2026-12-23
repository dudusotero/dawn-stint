# Quickstart: Arrest scene, the police car always stops behind

1. `pnpm install`, then `pnpm test -- tests/render/arrest.test.ts tests/ui/arrest-flow.test.ts tests/audio/siren.test.ts`: the acceptance scenarios, the brake-to-bust sweep and the fades.
2. `pnpm build && pnpm preview`, open `http://localhost:4173/?debug=1&seed=121`, run `__dawn.pause()`, press Play, `__dawn.step(1169)`, hold the down arrow, `__dawn.step(191)` to the bust at 1360, then `__dawn.step(1)` through the scene reading `__dawn.snapshot().police.scene` (`stop` 140, `length` 200) and `police.pursuer.gap` (6 to 8 m from `stop` on); the result opens after `length`. See [contracts/debug-api.md](./contracts/debug-api.md).
3. Reload with no key held: busted at 1438, `stop` 120, `length` 180, as spec 028.
4. At 390 × 844 by touch in Portuguese, seed 101: hit at 3078, the brake button held from 3079, busted at 3205; "Preso!" and the police car behind at the end.
