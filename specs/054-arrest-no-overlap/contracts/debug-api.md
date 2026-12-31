# Debug API changes: spec 054

`snapshot().police.scene` (specs 028 and 030) gains two fields. Each entry of `drawnVehicles` gains `place`, and its `brakeLamps` now reports the lamps as drawn.

```ts
scene: null | {
  // … spec 030's fields unchanged (tick, stop, length, bustTick, skipped, over, car, aim, caption, pursuerId)
  plan: {
    wait: number;            // 0, 12 … 120: scene ticks the car held its lane before crossing
    side: 'left' | 'right';  // the shoulder the car stops on
    otherShoulder: boolean;  // true when that is not the side of the car's centre at the bust
  };
  moved: Array<{
    id: number;              // the vehicle's id (a trap car's is TRAP_ID + its road day)
    along: number;           // metres ahead (+) or behind (−) its rule place, as drawn now
    across: number;          // metres off its rule offset, as drawn now
    kind: 'pushed' | 'round' | 'follow';
    braking: boolean;
  }>;
}

DrawnVehicleSnapshot {
  // … unchanged fields
  place: number;             // new: its place along the road as drawn, metres (its rule place plus `along` when moved)
  offset: number;            // as drawn (spec 025), plus `across` when moved
  brakeLamps: boolean;       // true while the arrest scene makes it brake; false otherwise (no rule slows traffic)
}
```

With these, Web QA reads every overlap from one snapshot. Use `police.scene.car` (1.95 × 3.83 m), the pursuer's `police.pursuer.place` and `offset` (2.1 × 4.2 m), and each drawn vehicle's `place`, `offset`, `length` and `width`.
