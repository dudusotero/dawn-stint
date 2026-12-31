import {
  BufferAttribute,
  BufferGeometry,
  DynamicDrawUsage,
  Mesh,
  MeshBasicMaterial,
  Points,
  PointsMaterial,
  type Texture,
} from 'three';
import { swatch } from '../assets/palette';
import type { CentreLineSamples } from '../core/road-path';
import { applyBend, type BendUniforms } from './bend';
import { puffAge, PUFF_POOL, PATH_POINTS, TRACK_LENGTH, type LivelyState } from './lively';
import type { RoadPoint } from './props';
import { pointAt } from './props';
import { coverAhead, type SnowLook } from './weather-look';

/** The dust's and the tracks' colours: palette swatches (spec 010 FR-001). */
export const DUST_COLOUR = swatch('dust');
export const TRACK_COLOUR = swatch('tracks');

/** A puff's size (metres, size attenuation on), its rise over its life and its opacity when new. */
const PUFF_SIZE = 2.4;
const PUFF_RISE = 1.2;
const PUFF_ALPHA = 0.7;
/** Vehicles with tracks at most, segments per track, the tracks' half width and opacity. */
export const TRACKED_VEHICLES = 24;
const SEGMENTS = 20;
const HALF_WIDTH = 0.13;
const TRACK_ALPHA = 0.6;
/** Height of the tracks above the ground: over the road's lines, under the soft shadows. */
const TRACK_Y = 0.045;
/** Half the distance between a vehicle's left and right tyre tracks, as a share of its width. */
const TYRE_SHARE = 0.36;

const TRACKS = (1 + TRACKED_VEHICLES) * 2;
const TRACK_VERTICES = (SEGMENTS + 1) * 2;

/** A vehicle of the traffic, in road coordinates, for its tracks. */
export interface TrackedVehicle {
  readonly s: number;
  readonly offset: number;
  readonly length: number;
  readonly width: number;
}

export interface TrailView {
  readonly active: boolean;
  readonly car: boolean;
  readonly vehicles: number;
  readonly longest: number;
}

export interface DustTrail {
  readonly dust: Points;
  readonly tracks: Mesh;
  /**
   * Rewrites the puffs and the tracks for the drawn tick `tick` on the centre line's `samples`
   * (relative to the anchor): the car at road distance `distance`, offset `offset` and `length` long,
   * the road heading at the car along (`axisX`, `axisZ`), the snow as `snow`; `brightness` 0..1
   * dims the unlit puffs and tracks at night.
   */
  update(
    state: LivelyState | undefined,
    tick: number,
    samples: CentreLineSamples,
    car: { distance: number; offset: number; length: number; width: number },
    vehicles: readonly TrackedVehicle[],
    carX: number,
    carZ: number,
    axisX: number,
    axisZ: number,
    snow: SnowLook,
    brightness: number,
  ): void;
  /** Reduce effects: no dust and no tracks drawn (spec 010 FR-007). */
  setReduced(on: boolean): void;
  dustOn(): boolean;
  trailsOn(): boolean;
  /** Puffs in the air at the last update (0 with Reduce effects). */
  puffs(): number;
  trail(): TrailView;
}

/**
 * The dust behind the player's car and the tyre tracks in the snow (spec 010 FR-003): one `Points`
 * of `PUFF_POOL` puffs and one ribbon mesh of fixed size, both created once, faded per vertex by
 * alpha and rewritten in place every draw. The puffs share the snowflakes' soft round texture, so
 * nothing new is uploaded. Presentation only.
 */
export function createDustTrail(uniforms: BendUniforms, puffTexture: Texture | null): DustTrail {
  const dustPositions = new BufferAttribute(new Float32Array(PUFF_POOL * 3), 3);
  const dustColours = new BufferAttribute(new Float32Array(PUFF_POOL * 4).fill(1), 4);
  dustPositions.setUsage(DynamicDrawUsage);
  dustColours.setUsage(DynamicDrawUsage);
  const dustGeometry = new BufferGeometry();
  dustGeometry.setAttribute('position', dustPositions);
  dustGeometry.setAttribute('color', dustColours);
  const dustMaterial = new PointsMaterial({
    color: DUST_COLOUR,
    size: PUFF_SIZE,
    sizeAttenuation: true,
    map: puffTexture,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
  });
  applyBend(dustMaterial, uniforms, { fog: 'fade' });
  const dust = new Points(dustGeometry, dustMaterial);
  dust.name = 'dust';
  dust.frustumCulled = false;

  const trackPositions = new BufferAttribute(new Float32Array(TRACKS * TRACK_VERTICES * 3), 3);
  const trackColours = new BufferAttribute(
    new Float32Array(TRACKS * TRACK_VERTICES * 4).fill(1),
    4,
  );
  trackPositions.setUsage(DynamicDrawUsage);
  trackColours.setUsage(DynamicDrawUsage);
  const trackGeometry = new BufferGeometry();
  trackGeometry.setAttribute('position', trackPositions);
  trackGeometry.setAttribute('color', trackColours);
  const indices: number[] = [];
  for (let t = 0; t < TRACKS; t++) {
    for (let i = 0; i < SEGMENTS; i++) {
      const a = t * TRACK_VERTICES + i * 2;
      indices.push(a, a + 1, a + 3, a, a + 3, a + 2);
    }
  }
  trackGeometry.setIndex(indices);
  const trackMaterial = new MeshBasicMaterial({
    color: TRACK_COLOUR,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    side: 2,
    // Flat, so one pass draws the same picture as two (Three.js would draw each face apart).
    forceSinglePass: true,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  applyBend(trackMaterial, uniforms, { fog: 'fade' });
  const tracks = new Mesh(trackGeometry, trackMaterial);
  tracks.name = 'snow-tracks';
  tracks.frustumCulled = false;

  let reduced = false;
  let puffCount = 0;
  let view: TrailView = { active: false, car: false, vehicles: 0, longest: 0 };
  const point: RoadPoint = { x: 0, z: 0, sin: 0, cos: 1 };
  // One track's centre line: ground x, z and distance behind its start.
  const lineX = new Float32Array(SEGMENTS + 1);
  const lineZ = new Float32Array(SEGMENTS + 1);
  const lineD = new Float32Array(SEGMENTS + 1);

  function ground(s: number, offset: number): boolean {
    if (!pointAt(samples0, s, point)) return false;
    const x = point.x + offset * point.cos;
    const z = point.z - offset * point.sin;
    point.x = x;
    point.z = z;
    return true;
  }
  let samples0: CentreLineSamples = {
    s: [],
    x: [],
    z: [],
    sin: [],
    cos: [],
  } as unknown as CentreLineSamples;

  /** Writes track `t` from `lineX/Z/D` (`count` points), faded by its length and the snow's cover; its drawn length. */
  function writeTrack(
    t: number,
    count: number,
    look: SnowLook,
    carX: number,
    carZ: number,
    ax: number,
    az: number,
  ): number {
    const p = trackPositions.array as Float32Array;
    const c = trackColours.array as Float32Array;
    let longest = 0;
    for (let i = 0; i <= SEGMENTS; i++) {
      const k = Math.min(i, Math.max(count - 1, 0));
      const x = lineX[k] ?? 0;
      const z = lineZ[k] ?? 0;
      const j = Math.min(k + 1, count - 1);
      const back = Math.max(k - 1, 0);
      let dx = (lineX[j] ?? 0) - (lineX[back] ?? 0);
      let dz = (lineZ[j] ?? 0) - (lineZ[back] ?? 0);
      const length = Math.hypot(dx, dz) || 1;
      dx /= length;
      dz /= length;
      const d = lineD[k] ?? TRACK_LENGTH;
      const along = (x - carX) * ax + (z - carZ) * az;
      const cover = coverAhead(look, along);
      const alpha =
        count < 2 || i >= count ? 0 : TRACK_ALPHA * Math.max(0, 1 - d / TRACK_LENGTH) * cover;
      if (alpha > 0.01) longest = Math.max(longest, d);
      for (const side of [0, 1]) {
        const v = t * TRACK_VERTICES + i * 2 + side;
        const w = side === 0 ? HALF_WIDTH : -HALF_WIDTH;
        p[v * 3] = x + w * dz;
        p[v * 3 + 1] = TRACK_Y;
        p[v * 3 + 2] = z - w * dx;
        c[v * 4 + 3] = alpha;
      }
    }
    return longest;
  }

  return {
    dust,
    tracks,
    update(state, tick, samples, car, vehicles, carX, carZ, axisX, axisZ, snow, brightness) {
      samples0 = samples;
      const dim = Math.max(0.15, Math.min(1, brightness));
      dustMaterial.color.setHex(DUST_COLOUR).multiplyScalar(dim);
      trackMaterial.color.setHex(TRACK_COLOUR).multiplyScalar(dim);
      // The puffs.
      puffCount = 0;
      const p = dustPositions.array as Float32Array;
      const c = dustColours.array as Float32Array;
      for (let i = 0; i < PUFF_POOL; i++) {
        const puff = state?.puffs[i];
        const age = puff ? puffAge(puff, tick) : -1;
        if (puff && age >= 0 && ground(puff.s, puff.offset)) {
          p[i * 3] = point.x;
          p[i * 3 + 1] = 0.3 + PUFF_RISE * age;
          p[i * 3 + 2] = point.z;
          c[i * 4 + 3] = PUFF_ALPHA * (1 - age);
          puffCount++;
        } else {
          c[i * 4 + 3] = 0;
        }
      }
      dustPositions.needsUpdate = true;
      dustColours.needsUpdate = true;
      if (reduced) puffCount = 0;

      // The player's tracks along the path the car drew, newest first.
      let carLongest = 0;
      let tracked = 0;
      let longest = 0;
      if (state) {
        for (const side of [1, -1]) {
          const tyre = side * car.width * TYRE_SHARE;
          let count = 0;
          let d = 0;
          const rearS = car.distance - car.length / 2;
          if (ground(rearS, car.offset + tyre)) {
            lineX[0] = point.x;
            lineZ[0] = point.z;
            lineD[0] = 0;
            count = 1;
          }
          for (let n = 0; n < state.pathCount && count > 0 && count <= SEGMENTS; n++) {
            const at = state.path[(state.pathHead - n + PATH_POINTS) % PATH_POINTS];
            if (!at || at.s > rearS) continue;
            if (!ground(at.s, at.offset + tyre)) break;
            d += Math.hypot(point.x - (lineX[count - 1] ?? 0), point.z - (lineZ[count - 1] ?? 0));
            lineX[count] = point.x;
            lineZ[count] = point.z;
            lineD[count] = d;
            count++;
            if (d >= TRACK_LENGTH) break;
          }
          carLongest = Math.max(
            carLongest,
            writeTrack(side === 1 ? 0 : 1, count, snow, carX, carZ, axisX, axisZ),
          );
        }
      }
      // No car of the player's own (a watched race): no track of an earlier draw stays.
      if (!state) {
        for (const t of [0, 1]) writeTrack(t, 0, snow, carX, carZ, axisX, axisZ);
      }
      // The traffic's tracks along its lane.
      for (let v = 0; v < TRACKED_VEHICLES; v++) {
        const vehicle = vehicles[v];
        let vehicleLongest = 0;
        for (const side of [1, -1]) {
          let count = 0;
          if (vehicle) {
            const rearS = vehicle.s - vehicle.length / 2;
            const tyre = vehicle.offset + side * vehicle.width * TYRE_SHARE;
            for (let i = 0; i <= SEGMENTS; i++) {
              const d = (i * TRACK_LENGTH) / SEGMENTS;
              if (!ground(rearS - d, tyre)) break;
              lineX[i] = point.x;
              lineZ[i] = point.z;
              lineD[i] = d;
              count++;
            }
          }
          const t = 2 + v * 2 + (side === 1 ? 0 : 1);
          vehicleLongest = Math.max(
            vehicleLongest,
            writeTrack(t, count, snow, carX, carZ, axisX, axisZ),
          );
        }
        if (vehicleLongest > 0) tracked++;
        longest = Math.max(longest, vehicleLongest);
      }
      trackPositions.needsUpdate = true;
      trackColours.needsUpdate = true;
      longest = Math.max(longest, carLongest);
      view = reduced
        ? { active: false, car: false, vehicles: 0, longest: 0 }
        : { active: longest > 0, car: carLongest > 0, vehicles: tracked, longest };
    },
    setReduced(on) {
      reduced = on;
      dustGeometry.setDrawRange(0, on ? 0 : Infinity);
      trackGeometry.setDrawRange(0, on ? 0 : Infinity);
    },
    dustOn: () => !reduced,
    trailsOn: () => !reduced,
    puffs: () => puffCount,
    trail: () => view,
  };
}
