# Contract: `window.__dawn` for the night, the lamps and Reduce effects

Installed only with `?debug=1`; frozen and read-only (constitution III). This contract extends [spec 007's contract](../../007-day-target-result/contracts/debug-api.md) and, through it, specs 001 to 006's: every field there keeps its meaning, except `sky.light` as noted below. No call and no URL flag is added: `?tod=<f>` and `setTimeOfDay` (spec 004) reach the night, moving only the picture.

Light levels are spec 004's unit (1 is a level white surface under the sun at its highest), computed from the game's own light values, not from pixels.

## Snapshot additions

```ts
interface DebugSnapshot {
  // every field of spec 007: as before
  /** Spec 003's settings plus Reduce effects. */
  readonly settings?: SettingsSnapshot & { readonly reduceEffects: boolean };
  /**
   * On every screen that draws the scene (also the first screen and the title drive), from the
   * last frame drawn: the night share and everything drawn from it.
   */
  readonly night?: {
    /** 0..1 from the time of day as drawn (the pose's tick plus the debug offset). */
    readonly share: number;
    readonly headlights: {
      /** = share. */
      readonly brightness: number;
      /** 30: metres ahead of the nose. */
      readonly reach: number;
      /** 30: degrees to each side of the car's heading. */
      readonly halfAngleDeg: number;
      /** The light level on the road in the beam's middle 10 m and 20 m ahead of the nose: the beam's plus `sceneLevel`. */
      readonly road10: number;
      readonly road20: number;
    };
    /** The scene's light level outside the beam (= `sky.light.level`). */
    readonly sceneLevel: number;
    /** The light level on the player's car's roof: `sceneLevel` plus the car's own floor term; ≥ 0.25. */
    readonly carLevel: number;
    readonly car: {
      /** The tail lights' brightness, = share. */
      readonly tailLights: number;
      /** The headlights' brightness, = share. */
      readonly headlights: number;
      /** The brake lights are on: the race's last command brakes and the car has control. */
      readonly brakeLights: boolean;
    };
  };
  /** On every screen that draws the scene: what Reduce effects changes, as drawn. */
  readonly effects?: {
    readonly reduced: boolean;
    /** The sun's cast shadow (the car's) is drawn whenever the sun casts one: false only with Reduce effects. */
    readonly castShadows: boolean;
    /** The shadow pass ran in the last frame: only while `castShadows` and the shadows' visibility is above 0 (never at night). */
    readonly shadowPass: boolean;
    /** The soft shadows under the traffic are drawn. */
    readonly vehicleShadows: boolean;
    /** 160, or 80 with Reduce effects. */
    readonly stars: number;
    readonly lampGlow: boolean;
  };
  /** Each drawn vehicle gains its night fields. */
  readonly drawnVehicles?: readonly (DrawnVehicleSnapshot & {
    /** Any part of its drawn footprint lies in the beam's sector (30 m, ±30° from the nose). */
    readonly inBeam: boolean;
    /** 'lamps' when the night share is at least 0.5 and it is not in the beam, else 'full'. */
    readonly shown: 'full' | 'lamps';
    /** = share. */
    readonly tailLights: number;
    /** Always false: no rule slows traffic. */
    readonly brakeLamps: boolean;
  })[];
  readonly renderer?: RendererSnapshot & {
    /** Lights in the scene: 3 (key, sky, beam) at every moment. */
    readonly lights: number;
    /** Draw calls of the last frame: the shadow pass (when it runs), the backdrop and the scene. */
    readonly drawCalls: number;
  };
}
```

`sky.light` (spec 004) now reports the lights as drawn, darkened by the night: `key.strength` and `sky.strength` are scaled by the darkening, and `level` is the scene's light level outside the beam, at most 0.08 while the night share is 1 and spec 004's value (at least 0.25) while it is 0. `sky.shadows` is unchanged.

`ButtonIdSnapshot` adds `'effects'`; its label is 'Effects: full' / 'Effects: reduced' ('Efeitos: completos' / 'Efeitos: reduzidos').
