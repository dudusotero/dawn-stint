/** Spec 025 FR-002: one visit's timeline, shift, speed, place across and signal. */
import { describe, expect, it } from 'vitest';
import {
  EASE_TICKS,
  PHASE_AT,
  SIGNAL_TICKS,
  VISIT_TICKS,
  changeAt,
  litAt,
  maxDrift,
  phaseAt,
  sideOf,
  visitAcross,
  visitShift,
  visitSpeed,
} from '../../src/core/lane-change';

describe('a visit to the next lane (spec 025 FR-002)', () => {
  it('signals exactly 1.5 s before each move and moves across in 1 s', () => {
    expect(PHASE_AT.move - PHASE_AT.signal).toBe(90);
    expect(PHASE_AT.moveBack - PHASE_AT.signalBack).toBe(SIGNAL_TICKS);
    expect(PHASE_AT.ride - PHASE_AT.move).toBe(60);
    expect(PHASE_AT.easingBack - PHASE_AT.moveBack).toBe(60);
    // About 5 s from reaching the new lane's centre to the move back.
    expect(PHASE_AT.moveBack - PHASE_AT.ride).toBe(300);
    expect(EASE_TICKS).toBeLessThanOrEqual(480);
    expect(VISIT_TICKS).toBe(1350);
  });

  it('is across only during and between the moves, and wholly across in the ride', () => {
    expect(visitAcross(PHASE_AT.move)).toBe(0);
    expect(visitAcross(PHASE_AT.ride)).toBe(1);
    expect(visitAcross(PHASE_AT.signalBack)).toBe(1);
    expect(visitAcross(PHASE_AT.easingBack)).toBe(0);
    expect(visitAcross(PHASE_AT.move + 30)).toBeCloseTo(0.5, 12);
    expect(visitAcross(PHASE_AT.move + 30.5)).toBeGreaterThan(0.5);
  });

  it('ends at its own place, never further than the largest drift, with gradual speed', () => {
    for (const delta of [-4, -3.2, 3, 4]) {
      let largest = 0;
      for (let t = 0; t <= VISIT_TICKS; t++) {
        largest = Math.max(largest, Math.abs(visitShift(t, delta)));
        const step = Math.abs(visitSpeed(t + 1, delta) - visitSpeed(t, delta));
        expect(step).toBeLessThanOrEqual(0.1);
        // The shift is the speed's integral.
        expect(visitShift(t + 1, delta) - visitShift(t, delta)).toBeCloseTo(
          (visitSpeed(t, delta) + visitSpeed(t + 1, delta)) / 120,
          6,
        );
        const inRamp =
          (t >= PHASE_AT.move && t < PHASE_AT.move + 120) ||
          (t >= PHASE_AT.moveBack && t < PHASE_AT.moveBack + 120);
        if (!inRamp) {
          const lane = t >= PHASE_AT.ride && t < PHASE_AT.moveBack ? delta : 0;
          expect(Math.abs(visitSpeed(t, delta) - lane)).toBeLessThanOrEqual(2.5);
        }
      }
      expect(visitShift(VISIT_TICKS, delta)).toBe(0);
      expect(largest).toBeLessThanOrEqual(maxDrift(delta) + 1e-9);
      // After its 2 s ramp it rides at the new lane's pace.
      expect(visitSpeed(PHASE_AT.move + 130, delta)).toBe(delta);
    }
  });

  it('names its phases in order', () => {
    expect(phaseAt(0)).toBe('easing');
    expect(phaseAt(PHASE_AT.signal)).toBe('signal');
    expect(phaseAt(PHASE_AT.move)).toBe('move');
    expect(phaseAt(PHASE_AT.ride)).toBe('ride');
    expect(phaseAt(PHASE_AT.signalBack)).toBe('signalBack');
    expect(phaseAt(PHASE_AT.moveBack)).toBe('moveBack');
    expect(phaseAt(VISIT_TICKS - 1)).toBe('easingBack');
  });

  it('blinks 1.5 times a second from the signal’s first tick, on the side of the lane it moves to', () => {
    expect(sideOf(1, 0)).toBe('left');
    expect(sideOf(1, 2)).toBe('right');
    const start = 20000;
    const on = [0, 19, 40, 59, 80].map((t) => litAt(start + t, start));
    const off = [20, 39, 60, 79].map((t) => litAt(start + t, start));
    expect(on.every(Boolean)).toBe(true);
    expect(off.some(Boolean)).toBe(false);
    const out = changeAt(2, 1, start, start + PHASE_AT.signal);
    expect(out).toMatchObject({ signal: 'left', lit: true, signalStart: start + PHASE_AT.signal });
    expect(changeAt(2, 1, start, start + PHASE_AT.ride - 1).signal).toBe('left');
    expect(changeAt(2, 1, start, start + PHASE_AT.ride)).toMatchObject({
      signal: null,
      lit: false,
      signalStart: null,
    });
    expect(changeAt(2, 1, start, start + PHASE_AT.signalBack)).toMatchObject({
      phase: 'signalBack',
      signal: 'right',
      lit: true,
    });
    expect(changeAt(2, 1, start, start + PHASE_AT.easingBack).signal).toBeNull();
  });
});
