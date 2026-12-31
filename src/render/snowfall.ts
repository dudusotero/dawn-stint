import {
  BufferAttribute,
  BufferGeometry,
  DataTexture,
  DynamicDrawUsage,
  LinearFilter,
  Points,
  PointsMaterial,
  RGBAFormat,
} from 'three';
import { createRng, nextFloat } from '../core/rng';
import { applyBend, type BendUniforms } from './bend';
import { FLAKE_COUNT, flakesDrawn } from './weather-look';

/**
 * The snowflakes (spec 009 FR-003, FR-006, FR-008, research R8): one `Points` object of
 * `FLAKE_COUNT` flakes, created once and in the scene from the first frame, of which the snow's
 * share is drawn (none outside the snow, spec 018 FR-003), so nothing is created or compiled when
 * the snow comes. Each draw rewrites the drawn flakes' places in place around the car: fixed seeded
 * shares along, across and up, wrapped with the car's distance and the drawn time, so the first
 * flakes are spread as evenly as all of them. Reduce effects draws none (spec 053 FR-006,
 * `flakesDrawn`). Presentation only (constitution III).
 */
const FLAKE_SEED = 0x5a0f_1a4e;
/** The box the flakes fall in, metres around the car: behind and ahead along the road, each side, up. */
const BOX = Object.freeze({ behind: 10, ahead: 40, side: 12, height: 10 });
/** Metres per second a flake falls, and its sideways sway. */
const FALL_SPEED = 1.6;
const SWAY = 0.4;
/** A flake's size in metres (size attenuation on). */
const FLAKE_SIZE = 0.14;
/** The soft round flake texture's side in texels. */
const TEXTURE_SIZE = 32;

export interface Snowfall {
  readonly points: Points;
  /**
   * Places the flakes around the car at road distance `distance`, standing at (`carX`, `carZ`)
   * around the floating origin, the road heading along (`axisX`, `axisZ`), at `seconds` of drawn
   * time, and draws `share` (0..1) of them.
   */
  update(
    distance: number,
    carX: number,
    carZ: number,
    axisX: number,
    axisZ: number,
    seconds: number,
    share: number,
  ): void;
  /** Draws at most `FLAKE_COUNT` flakes, or none with Reduce effects (spec 053). */
  setReduced(on: boolean): void;
  /** The flakes drawn now: 0 while none fall. */
  drawn(): number;
}

function flakeTexture(): DataTexture {
  const data = new Uint8Array(TEXTURE_SIZE * TEXTURE_SIZE * 4);
  const half = TEXTURE_SIZE / 2;
  for (let y = 0; y < TEXTURE_SIZE; y++) {
    for (let x = 0; x < TEXTURE_SIZE; x++) {
      const d = Math.hypot(x + 0.5 - half, y + 0.5 - half) / half;
      const alpha = Math.max(0, Math.min(1, (1 - d) * 2));
      const i = (y * TEXTURE_SIZE + x) * 4;
      data[i] = 255;
      data[i + 1] = 255;
      data[i + 2] = 255;
      data[i + 3] = Math.round(alpha * 255);
    }
  }
  const texture = new DataTexture(data, TEXTURE_SIZE, TEXTURE_SIZE, RGBAFormat);
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

export function createSnowfall(uniforms: BendUniforms): Snowfall {
  const rng = createRng(FLAKE_SEED);
  const shares = new Float32Array(FLAKE_COUNT * 4);
  for (let i = 0; i < shares.length; i++) shares[i] = nextFloat(rng);
  const positions = new BufferAttribute(new Float32Array(FLAKE_COUNT * 3), 3);
  positions.setUsage(DynamicDrawUsage);
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', positions);
  const material = new PointsMaterial({
    color: 0xffffff,
    size: FLAKE_SIZE,
    sizeAttenuation: true,
    map: flakeTexture(),
    transparent: true,
    depthWrite: false,
  });
  applyBend(material, uniforms, { fog: 'fade' });
  const points = new Points(geometry, material);
  points.name = 'snowflakes';
  points.frustumCulled = false;
  let reduced = false;
  let shareNow = 0;
  let count = 0;
  function recount(): void {
    count = flakesDrawn(shareNow, reduced);
    geometry.setDrawRange(0, count);
  }
  recount();

  const length = BOX.behind + BOX.ahead;
  function wrap(value: number, size: number): number {
    const r = value % size;
    return r < 0 ? r + size : r;
  }

  return {
    points,
    update(distance, carX, carZ, axisX, axisZ, seconds, share) {
      shareNow = share;
      recount();
      if (count === 0) return;
      // The road's left normal is (axisZ, −axisX) for a heading along (axisX, axisZ).
      const leftX = axisZ;
      const leftZ = -axisX;
      const array = positions.array as Float32Array;
      for (let i = 0; i < count; i++) {
        const a = shares[i * 4] as number;
        const b = shares[i * 4 + 1] as number;
        const c = shares[i * 4 + 2] as number;
        const d = shares[i * 4 + 3] as number;
        // Fixed to the road: a flake keeps its road distance until it wraps behind the box.
        const along = wrap(a * length - distance, length) - BOX.behind;
        const fall = c * BOX.height - FALL_SPEED * seconds * (0.7 + 0.6 * d);
        const across = (2 * b - 1) * BOX.side + SWAY * Math.sin(seconds * 1.3 + d * 6.28);
        array[i * 3] = carX + along * axisX + across * leftX;
        array[i * 3 + 1] = wrap(fall, BOX.height);
        array[i * 3 + 2] = carZ + along * axisZ + across * leftZ;
      }
      positions.needsUpdate = true;
    },
    setReduced(on) {
      reduced = on;
      recount();
    },
    drawn: () => count,
  };
}
