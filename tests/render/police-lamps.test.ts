/** Spec 026 FR-003: the light bars' lamps and flashing, and the pursuer's place behind the car. */
import { describe, expect, it } from 'vitest';
import { trapOf, type Trap } from '../../src/core/police';
import { ROAD_LAYOUT } from '../../src/core/road';
import { landscapeBetween } from '../../src/core/scenery';
import { frameFor, projectShare } from '../../src/render/framing';
import { LAMP_COLOURS, lightBarColour } from '../../src/render/lamps';
import {
  DROP_BACK_TICKS,
  FLASH_TICKS,
  PURSUER_GAP,
  flashColour,
  flashing,
  lightBarPlaces,
  pursuerGap,
} from '../../src/render/police-look';

const PURSUIT = { vehicleId: 2, start: 445, end: 1345 };

describe('the flashing light bar', () => {
  it('shows red and blue in turn, 15 ticks each, from the drawn tick', () => {
    expect(FLASH_TICKS).toBe(15);
    expect([0, 14, 15, 29, 30, 44, 45].map(flashColour)).toEqual([
      'red',
      'red',
      'blue',
      'blue',
      'red',
      'red',
      'blue',
    ]);
  });

  it('flashes from the pursuit start to the tick before its end only', () => {
    expect(flashing(null, 500)).toBe(false);
    expect(flashing(PURSUIT, 444)).toBe(false);
    expect(flashing(PURSUIT, 445)).toBe(true);
    expect(flashing(PURSUIT, 1344)).toBe(true);
    expect(flashing(PURSUIT, 1345)).toBe(false);
  });

  it('lights one half in its own colour and darkens the other', () => {
    const out = { r: 0, g: 0, b: 0 };
    expect({ ...lightBarColour('red', true, out) }).toEqual({ ...LAMP_COLOURS.policeRed });
    expect({ ...lightBarColour('blue', true, out) }).toEqual({ ...LAMP_COLOURS.policeBlue });
    expect({ ...lightBarColour('red', false, out) }).toEqual({ ...LAMP_COLOURS.lightBarDark });
    expect(LAMP_COLOURS.policeRed.r).toBeGreaterThan(LAMP_COLOURS.policeRed.b);
    expect(LAMP_COLOURS.policeBlue.b).toBeGreaterThan(LAMP_COLOURS.policeBlue.r);
  });

  it('places the two halves side by side on the roof, inside the footprint', () => {
    const [left, right] = lightBarPlaces(4.2, 2.1, 1.6);
    expect(left.x).toBeCloseTo(-right.x);
    expect(left.y).toBe(right.y);
    expect(left.z).toBe(right.z);
    for (const half of [left, right]) {
      expect(Math.abs(half.x) + half.width / 2).toBeLessThan(2.1 / 2);
      expect(Math.abs(half.z) + (half.depth ?? 0) / 2).toBeLessThan(4.2 / 2);
      expect(half.y + half.height / 2).toBeLessThanOrEqual(1.6 * 1.01);
      expect(half.y).toBeGreaterThan(1.6 * 0.9);
    }
    // The halves do not overlap.
    expect(Math.abs(left.x - right.x)).toBeGreaterThanOrEqual(left.width);
  });
});

describe('the pursuer', () => {
  it('stands 7 to 9 m behind the car while the pursuit is under way', () => {
    expect(PURSUER_GAP).toBeGreaterThanOrEqual(7);
    expect(PURSUER_GAP).toBeLessThanOrEqual(9);
    expect(pursuerGap(null, 500)).toBeNull();
    expect(pursuerGap(PURSUIT, 444)).toBeNull();
    expect(pursuerGap(PURSUIT, 445)).toBe(PURSUER_GAP);
    expect(pursuerGap(PURSUIT, 1344)).toBe(PURSUER_GAP);
  });

  it('drops back after a clean end and is gone within 120 ticks', () => {
    expect(DROP_BACK_TICKS).toBe(120);
    let last = PURSUER_GAP;
    for (let tick = 1346; tick < 1345 + DROP_BACK_TICKS; tick++) {
      const gap = pursuerGap(PURSUIT, tick) as number;
      expect(gap).toBeGreaterThan(last);
      last = gap;
    }
    // Far below the bottom of the screen, which meets the ground 12 to 16 m behind the car.
    expect(last).toBeGreaterThan(50);
    expect(pursuerGap(PURSUIT, 1345 + DROP_BACK_TICKS)).toBeNull();
  });
});

describe('the trap sign on screen (spec 026 FR-005)', () => {
  it('lies wholly on screen below the horizon line from 15 to 35 m ahead, at 1280 × 720, 390 × 844 and 844 × 390', () => {
    const trap = trapOf(5, 2) as Trap;
    const near = landscapeBetween(
      5,
      ROAD_LAYOUT,
      trap.signPlace - 1,
      trap.signPlace + 1,
      'near',
      true,
    );
    const sign = near.find((item) => item.trapDay === 2)!;
    expect(sign.offset).toBeLessThan(0);
    for (const aspect of [1280 / 720, 390 / 844, 844 / 390]) {
      const frame = frameFor(aspect);
      for (let ahead = 15; ahead <= 35; ahead += 1) {
        for (const sx of [-1, 1])
          for (const sz of [-1, 1])
            for (const y of [0, sign.height]) {
              const point = {
                x: sign.offset + (sx * sign.across) / 2,
                y,
                z: ahead + (sz * sign.along) / 2,
              };
              const share = projectShare(point, frame, aspect);
              expect(share.y).toBeGreaterThan(frame.horizonShare);
              expect(share.y).toBeLessThan(1);
              expect(share.x).toBeGreaterThan(0);
              expect(share.x).toBeLessThan(1);
            }
      }
    }
  });
});
