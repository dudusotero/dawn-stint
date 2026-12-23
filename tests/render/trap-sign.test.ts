/**
 * Spec 031 FR-001, FR-003, FR-004, SC-001 (US1 scenarios 1 and 3): the speed limit sign below the
 * horizon line with readable labels, the officer large enough, the flash bounded on screen.
 */
import { describe, expect, it } from 'vitest';
import { ROAD_LAYOUT } from '../../src/core/road';
import { TRAP_SIGN, MAX_HEIGHT, trapSignOffset } from '../../src/core/scenery';
import { OFFICER_OFFSET } from '../../src/core/police';
import { frameFor, projectShare } from '../../src/render/framing';
import { OFFICER_HEIGHT } from '../../src/render/officer';
import {
  CAMERA_FLASH_TICKS,
  FLASH_MAX_SHARE,
  flashAt,
  flashRect,
} from '../../src/render/police-look';
import { SIGN_FACE, SIGN_PLATE } from '../../src/render/trap-sign-mesh';
import {
  SIGN_FACE_COLOUR,
  SIGN_MIN_PX,
  SIGN_TEXT,
  contrastRatio,
  limitTextPx,
  plateTextPx,
  signOpacity,
} from '../../src/ui/trap-sign-dom';

const SIZES = [
  { width: 1280, height: 720 },
  { width: 390, height: 844 },
];

describe('the speed limit sign (spec 031 FR-001)', () => {
  it('has a round face 1.6 m across over a plate, at most 2.35 m tall', () => {
    expect(2 * SIGN_FACE.radius).toBeGreaterThanOrEqual(1.6);
    expect(SIGN_FACE.y + SIGN_FACE.radius).toBeCloseTo(TRAP_SIGN.height, 9);
    expect(TRAP_SIGN.height).toBeLessThanOrEqual(2.4);
    expect(TRAP_SIGN.height).toBeLessThanOrEqual(MAX_HEIGHT);
    expect(TRAP_SIGN.across).toBeGreaterThanOrEqual(2 * SIGN_FACE.radius);
    expect(SIGN_PLATE.top).toBeLessThan(SIGN_FACE.y - SIGN_FACE.radius);
  });

  it('lies wholly below the horizon line from 15 to 30 m ahead, with labels of 12 px or more', () => {
    const offset = trapSignOffset(ROAD_LAYOUT);
    for (const { width, height } of SIZES) {
      const aspect = width / height;
      const frame = frameFor(aspect);
      for (let ahead = 15; ahead <= 30; ahead += 0.5) {
        let top = Infinity;
        for (const x of [offset - TRAP_SIGN.across / 2, offset + TRAP_SIGN.across / 2]) {
          for (const z of [ahead - TRAP_SIGN.along / 2, ahead + TRAP_SIGN.along / 2]) {
            for (const y of [0, TRAP_SIGN.height]) {
              const share = projectShare({ x, y, z }, frame, aspect);
              expect(share.y).toBeGreaterThan(frame.horizonShare);
              expect(share.y).toBeLessThan(1);
              expect(share.x).toBeGreaterThan(0);
              expect(share.x).toBeLessThan(1);
              top = Math.min(top, share.y);
            }
          }
        }
        expect(top).toBeGreaterThan(frame.horizonShare);
        // The face as drawn there, and the labels drawn over it.
        const faceTop = projectShare({ x: offset, y: TRAP_SIGN.height, z: ahead }, frame, aspect);
        const faceBottom = projectShare(
          { x: offset, y: SIGN_FACE.y - SIGN_FACE.radius, z: ahead },
          frame,
          aspect,
        );
        const facePx = (faceBottom.y - faceTop.y) * height;
        const face = { left: 0, top: 0, right: facePx, bottom: facePx };
        expect(limitTextPx(face)).toBeGreaterThanOrEqual(SIGN_MIN_PX);
        expect(
          plateTextPx({ left: 0, top: 0, right: facePx, bottom: facePx / 4 }),
        ).toBeGreaterThanOrEqual(SIGN_MIN_PX);
      }
    }
  });

  it('reads at night and in fog: dark text on a white face at 4.5 : 1 or more, never below half opacity', () => {
    expect(contrastRatio(SIGN_TEXT, SIGN_FACE_COLOUR)).toBeGreaterThanOrEqual(4.5);
    expect(signOpacity(0)).toBe(1);
    expect(signOpacity(1)).toBe(0.5);
  });
});

describe('the officer on screen (spec 031 FR-003)', () => {
  it('is at least 16 CSS px tall 30 m ahead at 1280 × 720 and 390 × 844', () => {
    for (const { width, height } of SIZES) {
      const aspect = width / height;
      const frame = frameFor(aspect);
      const feet = projectShare({ x: OFFICER_OFFSET, y: 0, z: 30 }, frame, aspect);
      const head = projectShare({ x: OFFICER_OFFSET, y: OFFICER_HEIGHT, z: 30 }, frame, aspect);
      expect((feet.y - head.y) * height).toBeGreaterThanOrEqual(16);
    }
  });
});

describe('the camera flash (spec 031 FR-004)', () => {
  it('lasts 12 race ticks from the fining tick, one per fine', () => {
    const fine = { tick: 500 };
    expect(CAMERA_FLASH_TICKS).toBe(12);
    expect(flashAt(fine, 499.9)).toBe(0);
    expect(flashAt(fine, 500)).toBe(1);
    expect(flashAt(fine, 511)).toBeGreaterThan(0);
    expect(flashAt(fine, 512)).toBe(0);
    expect(flashAt(null, 500)).toBe(0);
  });

  it('covers at most 15 % of the screen, never the scoreboard or the horizon line', () => {
    for (const { width, height } of SIZES) {
      const horizon = 0.32 * height;
      const board = { left: 12, top: height - 140, right: 200, bottom: height - 12 };
      for (let x = 0; x <= width; x += width / 16) {
        for (let y = 0; y <= height; y += height / 16) {
          for (const size of [10, 200, 2000]) {
            const rect = flashRect({ x, y }, size, { width, height }, board, horizon);
            if (rect === null) continue;
            const side = rect.right - rect.left;
            expect((side * side) / (width * height)).toBeLessThanOrEqual(FLASH_MAX_SHARE + 1e-9);
            expect(rect.top).toBeGreaterThan(horizon);
            const meets =
              rect.left < board.right &&
              board.left < rect.right &&
              rect.top < board.bottom &&
              board.top < rect.bottom;
            expect(meets).toBe(false);
          }
        }
      }
    }
  });
});
