/**
 * The nitro canisters as drawn (spec 033 FR-005, plan D14): a short upright cylinder 0.45 m across
 * and 0.8 m tall in the canisters' aqua with a white band and a dark cap, unlike any vehicle in
 * shape and colour, lit like the scene with a light floor of its own so it reads at night, and one
 * additive glow over each. Built in code from the palette, no asset; as many of each made once at load
 * as the drawn stretch can hold (canisters stand at least 300 m apart, so two in its 320 m) and parked under
 * the ground when unused. It reads the rules' canisters and the last one taken; it decides nothing.
 */
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CylinderGeometry,
  Group,
  Matrix4,
  Mesh,
  MeshLambertMaterial,
  Points,
  PointsMaterial,
} from 'three';
import { swatch } from '../assets/palette';
import { CANISTER_MIN_GAP, canistersBetween } from '../core/nitro';
import { applyBend, type BendUniforms } from './bend';
import { radialTexture } from './lamp-meshes';
import type { CentreLineSamples } from '../core/road-path';
import { pointAt, type RoadPoint } from './props';
import { colouredPart, mergeParts } from './trap-sign-mesh';

/** The canisters' colour: the palette's aqua (its 32 swatches are full; no vehicle wears it). */
export const CANISTER_COLOUR = swatch('player7');
const RADIUS = 0.225;
const HEIGHT = 0.8;
const PARKED_Y = -1000;
/** The stretch drawn: from 20 m behind the car to 300 m ahead, as the snapshot lists them. */
export const CANISTER_WINDOW = Object.freeze({ behind: 20, ahead: 300 });
/** The most canisters the drawn stretch can hold: 2 with 8 a day, more if the number is raised. */
const POOL = Math.floor((CANISTER_WINDOW.behind + CANISTER_WINDOW.ahead) / CANISTER_MIN_GAP) + 1;
/** The glow's size in metres, centred a little above the canister. */
const GLOW_SIZE = 2.2;
const GLOW_Y = 0.5;

const at = (x: number, y: number, z: number) => new Matrix4().makeTranslation(x, y, z);

/** The canister in metres, standing on y = 0. */
export function canisterGeometry(): BufferGeometry {
  return mergeParts([
    colouredPart(new CylinderGeometry(RADIUS, RADIUS, 0.3, 16), CANISTER_COLOUR, at(0, 0.15, 0)),
    colouredPart(new CylinderGeometry(RADIUS, RADIUS, 0.14, 16), swatch('paper'), at(0, 0.37, 0)),
    colouredPart(new CylinderGeometry(RADIUS, RADIUS, 0.24, 16), CANISTER_COLOUR, at(0, 0.56, 0)),
    colouredPart(
      new CylinderGeometry(RADIUS * 0.45, RADIUS * 0.6, HEIGHT - 0.68, 12),
      swatch('night'),
      at(0, 0.68 + (HEIGHT - 0.68) / 2, 0),
    ),
  ]);
}

export interface CanisterView {
  readonly id: number;
  readonly x: number;
  readonly z: number;
}

export interface Canisters {
  readonly group: Group;
  /** Places the canisters of the drawn stretch around `distance`, but the one taken (`lastTaken`). */
  update(
    seed: number | null,
    distance: number,
    lastTaken: number | null,
    samples: CentreLineSamples,
  ): void;
  /** The canisters drawn now, for the snapshot. */
  drawn(): readonly CanisterView[];
}

export function createCanisters(uniforms: BendUniforms): Canisters {
  const group = new Group();
  const material = new MeshLambertMaterial({ vertexColors: true, flatShading: true });
  // A light floor of its own, so the canister stays bright at night (spec 008's car's floor).
  material.emissive.setHex(CANISTER_COLOUR).multiplyScalar(0.35);
  applyBend(material, uniforms);
  const geometry = canisterGeometry();
  const glowMaterial = new PointsMaterial({
    size: GLOW_SIZE,
    sizeAttenuation: true,
    map: radialTexture(),
    color: CANISTER_COLOUR,
    transparent: true,
    opacity: 0.7,
    blending: AdditiveBlending,
    depthWrite: false,
  });
  applyBend(glowMaterial, uniforms, { fog: 'fade' });
  const meshes: Mesh[] = [];
  const glows: { points: Points; position: BufferAttribute }[] = [];
  for (let i = 0; i < POOL; i++) {
    const mesh = new Mesh(geometry, material);
    mesh.frustumCulled = false;
    mesh.position.set(0, PARKED_Y, 0);
    meshes.push(mesh);
    const glowGeometry = new BufferGeometry();
    const position = new BufferAttribute(new Float32Array([0, PARKED_Y, 0]), 3);
    glowGeometry.setAttribute('position', position);
    const points = new Points(glowGeometry, glowMaterial);
    points.frustumCulled = false;
    glows.push({ points, position });
    group.add(mesh, points);
  }
  const point: RoadPoint = { x: 0, z: 0, sin: 0, cos: 1 };
  let shown: CanisterView[] = [];

  return {
    group,
    update(seed, distance, lastTaken, samples) {
      shown = [];
      const list =
        seed === null
          ? []
          : canistersBetween(
              seed,
              distance - CANISTER_WINDOW.behind,
              distance + CANISTER_WINDOW.ahead,
            ).filter((c) => c.id !== lastTaken);
      for (let i = 0; i < POOL; i++) {
        const canister = list[i];
        const mesh = meshes[i]!;
        const glow = glows[i]!;
        if (canister === undefined || !pointAt(samples, canister.place, point)) {
          mesh.position.set(0, PARKED_Y, 0);
          glow.position.setXYZ(0, 0, PARKED_Y, 0);
          glow.position.needsUpdate = true;
          continue;
        }
        const x = point.x + canister.offset * point.cos;
        const z = point.z - canister.offset * point.sin;
        mesh.position.set(x, 0, z);
        glow.position.setXYZ(0, x, GLOW_Y, z);
        glow.position.needsUpdate = true;
        shown.push({ id: canister.id, x, z });
      }
    },
    drawn: () => shown,
  };
}
