# Data model: The night, with headlights, tail lights and brake lights

Nothing in `src/core/` changes: the race's state gains no field (FR-006). Everything below is presentation or a saved setting.

## Night (`src/render/night.ts`, pure)

```ts
const NIGHT_TIMES = { duskStart: 103.5, full: 132, dawnStart: 165, end: 180 };
function nightShare(seconds: number): number;            // 0..1, cyclic over 180 s
const DARK_LEVEL = 0.08;
const CAR_FLOOR = 0.25;
function darkened(level0: number, share: number): number; // the scene's level with the night
function carGlow(level: number): number;                  // max(0, CAR_FLOOR − level)
```

## Beam (`src/render/beam.ts`, pure)

```ts
const BEAM = {
  reach: 30, halfAngleDeg: 30,          // the sector of FR-002 and FR-004
  mountHeight: 4, aimAhead: 20,         // the light's source above the nose, its aim on the road
  cutoff: 32, penumbra: 0.3, decay: 0,  // Three's SpotLight values
  peak: 1.95,                           // light-level units at share 1
  color: { r: 1, g: 0.945, b: 0.847 },
};
function beamLevelAt(ahead: number, side: number, share: number): number; // on the road, from the nose
function footprintInBeam(nose: Point, forward: Point, corners: readonly Point[]): boolean;
```

`footprintInBeam` is true when a corner or a point every 0.5 m along an edge of the footprint lies within `reach` of the nose and within `halfAngleDeg` of the heading, or when an edge crosses one of the sector's two sides.

## Lamps (`src/render/lamps.ts`, pure)

```ts
function brakeLightsOn(brake: boolean, control: boolean): boolean;
interface LampPlace { readonly x: number; readonly y: number; readonly z: number; readonly width: number; readonly height: number }
function lampPlaces(length: number, width: number, height: number, end: 'front' | 'rear'): readonly [LampPlace, LampPlace];
function tailColour(share: number, braking: boolean, out: Rgb): Rgb;
function headColour(share: number, out: Rgb): Rgb;
```

## Pose (`src/render/stage.ts`, `src/loop.ts`)

`CarPose` gains `brakeLights: boolean` (FR-005), written by the loop from the current tick.

## Settings (`src/ui/settings.ts`)

```ts
interface Settings {
  // language, volume, muted, brakeSide: as before
  readonly reduceEffects: boolean; // false by default and when missing or not a boolean
}
```

## Screens (`src/ui/screens.ts`)

`ButtonId` gains `'effects'`, `MenuAction` gains `'toggleEffects'`. The options' order: language, volumeDown, volumeUp, mute, effects, (sides), back.

## Texts (`src/ui/text.ts`)

| Key | English | Portuguese |
|---|---|---|
| `effectsFull` | Effects: full | Efeitos: completos |
| `effectsReduced` | Effects: reduced | Efeitos: reduzidos |
