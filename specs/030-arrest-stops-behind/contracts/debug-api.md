# Debug API changes: spec 030

`snapshot().police.scene` (spec 028's contract) gains two fields; the others keep their meaning except where noted.

```ts
scene: null | {
  tick: number;      // 0 to `length` (was 0 to 180)
  stop: number;      // new: the scene tick the car stops, 120 to 240 (120 when the police car was already behind)
  length: number;    // new: the scene's last tick, `stop + 60`, 180 to 300
  bustTick: number;
  skipped: boolean;
  over: boolean;     // true at `length` (was 180) or at a skip
  car: { place: number; offset: number; speed: number };
  aim: number;
  caption: { text: string; rect: PoliceRect | null; opacity: number; px: number };
}
```

The caption's opacity is 0 before `stop − 60` and 1 from `stop − 30`; `audio.race.siren.level` is 0 from `stop − 30`; the engine's, wind's and tyres' levels are 0 from `stop`.
