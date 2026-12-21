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
  PURSUER_EDGE_MARGIN,
  PURSUER_GAP,
  flashColour,
  flashing,
  lightBarPlaces,
  pursuerGap,
  pursuerOffset,
  type CentrePoint,
} from '../../src/render/police-look';
import { BARRIER_CONTACT } from '../../src/core/car';
import { MAX_HEADING_DEG } from '../../src/core/road-path';
import { difficulty } from '../../src/core/difficulty';
import { VEHICLE_SIZE } from '../../src/core/traffic';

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

describe('the pursuer on screen (spec 026 FR-003, SC-004; review of PR #122)', () => {
  const DEG = Math.PI / 180;
  const SIZE = { ...VEHICLE_SIZE.car, height: 2 };
  const SHARPEST = difficulty(5).sharpestRadius;

  /** The centre line `gap` m behind the car on a curve of `curvature` whose heading at the car is `heading`. */
  function behind(heading: number, curvature: number, gap: number): CentrePoint {
    let x = 0;
    let z = 0;
    const steps = 800;
    for (let i = 0; i < steps; i++) {
      const theta = heading - curvature * gap * ((i + 0.5) / steps);
      x -= (gap / steps) * Math.sin(theta);
      z -= (gap / steps) * Math.cos(theta);
    }
    const end = heading - curvature * gap;
    return { x, z, sin: Math.sin(end), cos: Math.cos(end) };
  }

  /** The box's left and right shares at `offset` from `at`. */
  function across(
    at: CentrePoint,
    offset: number,
    aspect: number,
  ): { left: number; right: number } {
    const frame = frameFor(aspect);
    let left = Infinity;
    let right = -Infinity;
    for (const a of [-SIZE.width / 2, SIZE.width / 2])
      for (const l of [-SIZE.length / 2, SIZE.length / 2])
        for (const y of [0, SIZE.height]) {
          const o = offset + a;
          const point = {
            x: at.x + o * at.cos + l * at.sin,
            y,
            z: at.z - o * at.sin + l * at.cos,
          };
          const { x } = projectShare(point, frame, aspect);
          left = Math.min(left, x);
          right = Math.max(right, x);
        }
    return { left, right };
  }

  const cases: { heading: number; curvature: number; offset: number }[] = [];
  for (const heading of [-MAX_HEADING_DEG, 0, MAX_HEADING_DEG])
    for (const curvature of [-1 / SHARPEST, 0, 1 / SHARPEST])
      for (const offset of [-BARRIER_CONTACT, 0, BARRIER_CONTACT])
        cases.push({ heading: heading * DEG, curvature, offset });

  it('keeps it wholly within the width at 390 × 844 with the car at either barrier on the sharpest curves', () => {
    const aspect = 390 / 844;
    let eased = 0;
    for (const { heading, curvature, offset } of cases) {
      const at = behind(heading, curvature, PURSUER_GAP);
      const kept = pursuerOffset(offset, at, SIZE, frameFor(aspect), aspect);
      const box = across(at, kept, aspect);
      expect(box.left).toBeGreaterThanOrEqual(PURSUER_EDGE_MARGIN - 1e-9);
      expect(box.right).toBeLessThanOrEqual(1 - PURSUER_EDGE_MARGIN + 1e-9);
      // Never past the car's own place across, and on its side of the centre.
      expect(Math.abs(kept)).toBeLessThanOrEqual(Math.abs(offset));
      expect(kept * offset).toBeGreaterThanOrEqual(0);
      if (kept !== offset) {
        eased++;
        // Just far enough: the box touches the screen's edge.
        expect(Math.min(box.left, 1 - box.right)).toBeLessThan(PURSUER_EDGE_MARGIN + 1e-3);
      }
    }
    // The car at the right barrier puts the pursuer past the right edge without the easing.
    expect(eased).toBeGreaterThan(0);
    const right = behind(0, 0, PURSUER_GAP);
    expect(across(right, -BARRIER_CONTACT, aspect).right).toBeGreaterThan(1);
  });

  it('follows the car unchanged where it fits (1280 × 720 and 844 × 390)', () => {
    for (const aspect of [1280 / 720, 844 / 390]) {
      for (const { heading, curvature, offset } of cases) {
        const at = behind(heading, curvature, PURSUER_GAP);
        expect(pursuerOffset(offset, at, SIZE, frameFor(aspect), aspect)).toBe(offset);
      }
    }
  });

  it('moves the pursuer continuously as the car moves across', () => {
    const aspect = 390 / 844;
    const at = behind(0, 1 / SHARPEST, PURSUER_GAP);
    let last = pursuerOffset(-BARRIER_CONTACT, at, SIZE, frameFor(aspect), aspect);
    for (let o = -BARRIER_CONTACT; o <= BARRIER_CONTACT; o += 0.05) {
      const kept = pursuerOffset(o, at, SIZE, frameFor(aspect), aspect);
      expect(Math.abs(kept - last)).toBeLessThan(0.06);
      last = kept;
    }
  });
});
