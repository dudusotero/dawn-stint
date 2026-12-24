# Debug API: canister visibility (spec 034)

Additions to `window.__dawn.snapshot()` under `?debug=1`. Spec 033's `race.canisters` and `drawnCanisters` are unchanged.

| Field | Where | Meaning |
|---|---|---|
| `canisterLooks` | every screen that draws the scene | one entry per drawn canister, in the order of `drawnCanisters` |
| `canisterLooks[].id` | | the canister's id |
| `canisterLooks[].scale` | | `CANISTER_SCALE` (2.5) |
| `canisterLooks[].float` | | the body's bottom above the road, m (0.4) |
| `canisterLooks[].angle` | | the body's turn now, radians; constant with Reduce effects |
| `canisterLooks[].beamStrength` | | the beam's opacity at its brightest now (0.36 to 0.45, or 0.27 with Reduce effects) |
| `canisterLooks[].beamVeil` | | the fog's veil of the beam at the canister's place, 0 to 1 (0 up to 60 m from the car, 1 at 90 m in full fog) |
| `canisterLooks[].bodyRect`, `beamRect` | | CSS px `{ left, top, right, bottom }` of the body's and the beam's boxes, or null behind the camera |

`renderer.programs` and `renderer.drawCalls` (spec 008) read SC-005. The look follows the drawn tick, so `pause()` then two snapshots one frame apart give the same `angle`; `step(60)` moves it by 60/240 of a turn (none with Reduce effects).
