# Contract: `window.__dawn` for the lane changes and the signals

Installed only with `?debug=1`; frozen and read-only (constitution III). This contract extends spec 005's ([debug-api.md](../../005-traffic-overtakes/contracts/debug-api.md)) and spec 008's ([debug-api.md](../../008-night-lights/contracts/debug-api.md)): every field there keeps its meaning. No call and no URL flag is added: find a change with `?seed`, `?day`, `pause()` and `step()`.

## Snapshot additions

```ts
type Side = 'left' | 'right';
type Phase = 'easing' | 'signal' | 'move' | 'ride' | 'signalBack' | 'moveBack' | 'easingBack';

interface ChangeSnapshot {
  /** Its own lane and the lane it visits (0 left, 1 middle, 2 right). */
  readonly from: 0 | 1 | 2;
  readonly to: 0 | 1 | 2;
  /** The visit's first tick (its easing). */
  readonly start: number;
  readonly phase: Phase;
  /** The side signalled at this tick, or null. */
  readonly signal: Side | null;
  /** Whether the signal is lit at this tick (1.5 blinks a second, lit the first 20 of 40 ticks). */
  readonly lit: boolean;
  /** The tick the current signal started, or null with no signal. */
  readonly signalStart: number | null;
}

interface VehicleSnapshot {
  // every field of spec 005: as before; `lane` is its own lane, `speed` its speed now
  /** Metres from the road's centre line to its centre, positive to the left (lane centres 3.5, 0, −3.5). */
  readonly offset: number;
  readonly change: ChangeSnapshot | null;
}

interface RaceSnapshot {
  readonly traffic: {
    // laneSpeeds, vehicles: as before
    /**
     * The visits of the current and the next 30 s window whose signal has not started yet, of the
     * vehicles whose own places lie from 40 m behind to 400 m ahead of the car at the window's
     * first tick, by start: `step(signalAt − tick)` reaches the first blink.
     */
    readonly upcoming: readonly {
      readonly id: number;
      readonly from: 0 | 1 | 2;
      readonly to: 0 | 1 | 2;
      readonly start: number;
      /** `start + 420`: the first tick of its signal. */
      readonly signalAt: number;
    }[];
  };
}

interface DrawnVehicleSnapshot {
  // every field of specs 005, 008, 009 and 010: as before
  /** Its place across the road as drawn, metres (the pose's tick). */
  readonly offset: number;
  /** Its signal as drawn, or null. */
  readonly signal: null | {
    readonly side: Side;
    readonly lit: boolean;
    /** The two lamps (front, rear) on screen, CSS pixels. */
    readonly lamps: readonly CssRect[];
    /** The glow's diameter on screen, CSS pixels, while lit; 0 while unlit. */
    readonly glowPx: number;
  };
}

interface EffectsSnapshot {
  // every field: as before; `lampGlow` is the tail and head lights' glow only
  /** Always true: Reduce effects keeps the signals' glow (FR-006). */
  readonly signalGlow: boolean;
}
```

The drawn signal follows the pose's tick, the rules' at the race tick; with `pause()` and whole steps they agree. Neither ever reads the debug day offset (`?tod`, `setTimeOfDay`).
