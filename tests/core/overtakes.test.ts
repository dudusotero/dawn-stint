import { describe, expect, it } from 'vitest';
import {
  COUNT_WINDOW,
  createOvertakes,
  relationOf,
  updateOvertakes,
  type OvertakeState,
} from '../../src/core/overtakes';
import type { Vehicle } from '../../src/core/traffic';

const HALF_CAR = 3.83 / 2;

function vehicle(id: number, place: number, kind: Vehicle['kind'] = 'car'): Vehicle {
  const length = kind === 'truck' ? 6 : kind === 'van' ? 4.6 : 4.2;
  const lane = kind === 'truck' ? 2 : 0;
  return {
    id,
    kind,
    lane,
    place,
    offset: lane === 2 ? -3.5 : 3.5,
    speed: 20,
    length,
    width: 2.1,
    change: null,
  };
}

/** The car at `distance` with one vehicle whose centre is `ahead` metres in front of it. */
function at(state: OvertakeState, id: number, ahead: number, kind?: Vehicle['kind']) {
  return updateOvertakes(state, [vehicle(id, 100 + ahead, kind)], { distance: 100 });
}

describe('relation', () => {
  it('is ahead, alongside or behind by the footprints along the road', () => {
    const car = { distance: 0 };
    expect(relationOf(vehicle(1, 2.1 + HALF_CAR), car)).toBe('ahead');
    expect(relationOf(vehicle(1, 2.1 + HALF_CAR - 0.01), car)).toBe('alongside');
    expect(relationOf(vehicle(1, -2.1 - HALF_CAR), car)).toBe('behind');
    expect(relationOf(vehicle(1, 0), car)).toBe('alongside');
  });
});

describe('the count of overtakes (FR-006)', () => {
  const start = createOvertakes([vehicle(7, 150)], { distance: 100 });

  it('starts at 0 with each vehicle on its side', () => {
    expect(start).toEqual({ count: 0, passes: 0, passedBy: 0, sides: [[7, 'ahead']] });
  });

  it('counts +1 once for a pass, also for a truck, nothing while alongside', () => {
    for (const kind of ['car', 'truck'] as const) {
      let s = createOvertakes([vehicle(7, 150, kind)], { distance: 100 });
      for (const ahead of [20, 3, 0, -3]) {
        s = at(s, 7, ahead, kind);
        expect(s.count).toBe(0);
      }
      s = at(s, 7, -6, kind);
      expect(s.count).toBe(1);
      s = at(s, 7, -20, kind);
      expect(s).toMatchObject({ count: 1, passes: 1, passedBy: 0 });
    }
  });

  it('counts −1 for being passed, never below 0, and +1 for the re-pass', () => {
    let s = at(start, 7, -10); // passed: 1
    s = at(s, 7, 0);
    s = at(s, 7, 10); // passed back: 0
    expect(s).toMatchObject({ count: 0, passes: 1, passedBy: 1 });
    s = at(s, 7, -10); // re-pass: 1
    expect(s.count).toBe(1);

    let floor = createOvertakes([vehicle(8, 50)], { distance: 100 });
    floor = at(floor, 8, 0);
    floor = at(floor, 8, 10);
    expect(floor).toMatchObject({ count: 0, passedBy: 1 });
    floor = at(floor, 8, -10);
    expect(floor).toMatchObject({ count: 1, passes: 1 });
  });

  it('gives entrants their side with no count and drops leavers', () => {
    let s = updateOvertakes(start, [vehicle(7, 150), vehicle(9, 40)], { distance: 100 });
    expect(s.count).toBe(0);
    expect(s.sides).toEqual([
      [7, 'ahead'],
      [9, 'behind'],
    ]);
    s = updateOvertakes(s, [vehicle(9, 40)], { distance: 100 });
    expect(s.sides).toEqual([[9, 'behind']]);
    // A vehicle back in the window takes its side afresh.
    s = updateOvertakes(s, [vehicle(7, 50), vehicle(9, 40)], { distance: 100 });
    expect(s.count).toBe(0);
    expect(COUNT_WINDOW).toBe(200);
  });

  it('changes only by the final relation when the car is moved while alongside', () => {
    // A crash alongside that ends with the car behind the vehicle: no change.
    let s = at(start, 7, 0);
    s = at(s, 7, 10);
    expect(s.count).toBe(0);
    // One that ends with the vehicle behind: one pass.
    s = at(s, 7, 0);
    s = at(s, 7, -10);
    expect(s.count).toBe(1);
  });
});
