/** Spec 031 FR-007 (research R5): the officer leaps clear ahead of the car and is never drawn hit. */
import { describe, expect, it } from 'vitest';
import { BARRIER_CONTACT, TICKS_PER_SECOND } from '../../src/core/car';
import { OFFICER_OFFSET, nextTrap, officerOf } from '../../src/core/police';
import { ROAD_LAYOUT, startCarPlace } from '../../src/core/road';
import { BARRIER_THICKNESS } from '../../src/core/scenery';
import {
  LEAP_TICKS,
  createOfficer,
  stepOfficer,
  type OfficerState,
} from '../../src/render/officer';

const CAR = startCarPlace(ROAD_LAYOUT);
const SEED = 5;
const OUTER_FACE = -(ROAD_LAYOUT.barrierOffset + BARRIER_THICKNESS);

/** The drawn officer and the drawn car overlap (their footprints, along and across). */
function overlap(state: OfficerState, distance: number, offset: number): boolean {
  const officer = state.officer!;
  return (
    Math.abs(distance - officer.place) < (CAR.length + officer.size) / 2 - 1e-6 &&
    Math.abs(offset - state.offset) < (CAR.width + officer.size) / 2 - 1e-6
  );
}

describe('the officer leaps clear (spec 031 FR-007)', () => {
  const officer = officerOf(nextTrap(SEED, 7200));

  it('never overlaps the car, leaps before the first touch and is beyond the outer face within 20 ticks', () => {
    for (let speed = 1; speed <= 40; speed += 3) {
      for (let target = -5.7; target >= -BARRIER_CONTACT - 1e-9; target -= 0.15) {
        for (const across of [0, -0.05, -0.1, -0.2]) {
          const state = createOfficer();
          // The car from 60 m before the officer, moving right toward `target` by `across` a tick.
          let distance = officer.place - 60;
          let offset = Math.max(-BARRIER_CONTACT, target - across * 40);
          offset = Math.min(offset, -3);
          let touched: number | null = null;
          for (let tick = 0; tick < 6000 && distance < officer.place + 10; tick++) {
            const step = Math.max(-BARRIER_CONTACT, Math.min(offset, offset + across));
            const moved = offset > target ? Math.max(target, step) : offset;
            const acrossMove = moved - offset;
            offset = moved;
            distance += speed / TICKS_PER_SECOND;
            stepOfficer(state, SEED, { distance, offset, speed, across: acrossMove }, tick);
            const rules =
              Math.abs(distance - officer.place) < (CAR.length + officer.size) / 2 - 1e-6 &&
              Math.abs(offset - OFFICER_OFFSET) < (CAR.width + officer.size) / 2 - 1e-6;
            if (rules && touched === null) {
              touched = tick;
              expect(state.pose).not.toBe('standing');
            }
            expect(overlap(state, distance, offset)).toBe(false);
            if (state.leapTick !== null && tick >= state.leapTick + LEAP_TICKS) {
              expect(state.offset + officer.size / 2).toBeLessThan(OUTER_FACE);
            }
          }
          expect(state.everOverlapped).toBe(false);
        }
      }
    }
  });

  it('stands while a car in the lanes passes', () => {
    const state = createOfficer();
    let distance = officer.place - 60;
    for (let tick = 0; tick < 200; tick++) {
      distance += 40 / TICKS_PER_SECOND;
      stepOfficer(state, SEED, { distance, offset: -5.25, speed: 40, across: 0 }, tick);
    }
    expect(state.pose).toBe('standing');
    expect(state.offset).toBe(OFFICER_OFFSET);
  });
});
