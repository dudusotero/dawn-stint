/**
 * The nitro canisters as drawn (spec 033 FR-005, plan D14; spec 034): a hexagonal can in the
 * canisters' aqua with a white band, a dark cap and a valve off its axis, drawn `CANISTER_SCALE` times
 * spec 033's size, floating `FLOAT_HEIGHT` above the road and turning slowly, so its turn shows; lit like
 * the scene with a light floor of its own so it reads at night, one additive glow over each, and a beam of
 * light from the road up through it with fog distances of its own (`canister-look.ts`). Built in code
 * from the palette, no asset; as many of each made once at load as the drawn stretch can hold (canisters
 * stand at least 300 m apart, so two in its 320 m) and parked under the ground when unused, so every
 * program compiles on the first frame drawn. It reads the rules' canisters and the last one taken; it
 * decides nothing.
 */
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  Group,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  NormalBlending,
  Points,
  PointsMaterial,
} from 'three';
import { swatch } from '../assets/palette';
import { CANISTER_MIN_GAP, canistersBetween } from '../core/nitro';
import { applyBend, type BendUniforms } from './bend';
import {
  BEAM_COLUMNS,
  BEAM_FOG_CLEAR,
  BEAM_FOG_HIDDEN,
  BEAM_ROWS,
  CANISTER_HEIGHT,
  CANISTER_SCALE,
  DIM_BODY,
  DIM_GLOW,
  FLOAT_HEIGHT,
  GLOW_SIZE,
  canisterLook,
  type CanisterLook,
} from './canister-look';
import { radialTexture } from './lamp-meshes';
import type { CentreLineSamples } from '../core/road-path';
import { pointAt, type RoadPoint } from './props';
import { colouredPart, mergeParts } from './trap-sign-mesh';

/** The canisters' colour: the palette's aqua (its 32 swatches are full; no vehicle wears it). */
export const CANISTER_COLOUR = swatch('player7');
/** Spec 033's canister, built at its own size and then scaled by `CANISTER_SCALE`. */
const RADIUS = 0.225;
const HEIGHT = 0.8;
/** Six sides, flat-shaded: each face takes its own light, so the turn reads. */
const SIDES = 6;
const PARKED_Y = -1000;
/** The stretch drawn: from 20 m behind the car to 300 m ahead, as the snapshot lists them. */
export const CANISTER_WINDOW = Object.freeze({ behind: 20, ahead: 300 });
/** The most canisters the drawn stretch can hold: 2 with 8 a day, more if the number is raised. */
const POOL = Math.floor((CANISTER_WINDOW.behind + CANISTER_WINDOW.ahead) / CANISTER_MIN_GAP) + 1;
/** The glow's centre: the body's middle. */
const GLOW_Y = FLOAT_HEIGHT + CANISTER_HEIGHT / 2;

/** The glow's opacity while lit; `DIM_GLOW` of it while dimmed. */
const GLOW_OPACITY = 0.7;

const at = (x: number, y: number, z: number) => new Matrix4().makeTranslation(x, y, z);

/** The canister in metres, its bottom on y = 0, `CANISTER_SCALE` times spec 033's size. */
export function canisterGeometry(): BufferGeometry {
  const cap = HEIGHT - 0.68;
  const merged = mergeParts([
    colouredPart(new CylinderGeometry(RADIUS, RADIUS, 0.3, SIDES), CANISTER_COLOUR, at(0, 0.15, 0)),
    colouredPart(
      new CylinderGeometry(RADIUS, RADIUS, 0.14, SIDES),
      swatch('paper'),
      at(0, 0.37, 0),
    ),
    colouredPart(
      new CylinderGeometry(RADIUS, RADIUS, 0.24, SIDES),
      CANISTER_COLOUR,
      at(0, 0.56, 0),
    ),
    colouredPart(
      new CylinderGeometry(RADIUS * 0.6, RADIUS * 0.8, cap, SIDES),
      swatch('night'),
      at(0, 0.68 + cap / 2, 0),
    ),
    // The valve, off the axis: it marks the turn at night, when the faces' shading is low.
    colouredPart(
      new CylinderGeometry(RADIUS * 0.18, RADIUS * 0.18, 0.12, 6),
      swatch('paper'),
      at(RADIUS * 0.55, HEIGHT + 0.04, 0),
    ),
  ]);
  merged.applyMatrix4(new Matrix4().makeScale(CANISTER_SCALE, CANISTER_SCALE, CANISTER_SCALE));
  return merged;
}

/** The beam in metres: a vertical quad in the xy plane facing +z, its foot on y = 0 (plan D4, D5). */
export function beamGeometry(): BufferGeometry {
  const columns = BEAM_COLUMNS.length;
  const positions: number[] = [];
  const colours: number[] = [];
  const core = new Color(CANISTER_COLOUR);
  for (const row of BEAM_ROWS) {
    for (const column of BEAM_COLUMNS) {
      positions.push(column.x, row.y, 0);
      colours.push(
        core.r * column.shade,
        core.g * column.shade,
        core.b * column.shade,
        row.alpha * column.alpha,
      );
    }
  }
  const index: number[] = [];
  for (let r = 0; r + 1 < BEAM_ROWS.length; r++) {
    for (let c = 0; c + 1 < columns; c++) {
      const a = r * columns + c;
      const b = a + columns;
      index.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute('color', new BufferAttribute(new Float32Array(colours), 4));
  geometry.setIndex(index);
  return geometry;
}

export interface CanisterView {
  readonly id: number;
  readonly x: number;
  readonly z: number;
  /** The look it was drawn with (spec 034). */
  readonly look: CanisterLook;
}

export interface Canisters {
  readonly group: Group;
  /**
   * Places the canisters of the drawn stretch around `distance`, but the one taken (`lastTaken`), with
   * the look at the drawn `tick`; `headingX`, `headingZ` is the camera's heading on the ground, which
   * the beams face.
   */
  update(
    seed: number | null,
    distance: number,
    lastTaken: number | null,
    samples: CentreLineSamples,
    tick: number,
    reduced: boolean,
    headingX: number,
    headingZ: number,
    /** The player keeps 2 nitros (spec 035 FR-002): still, darker, no beam. */
    dimmed: boolean,
  ): void;
  /** The canisters drawn now, for the snapshot. */
  drawn(): readonly CanisterView[];
}

export function createCanisters(uniforms: BendUniforms): Canisters {
  const group = new Group();
  const material = new MeshLambertMaterial({ vertexColors: true, flatShading: true });
  // A light floor of its own, so the canister stays bright at night (spec 008's car's floor).
  material.emissive.setHex(CANISTER_COLOUR).multiplyScalar(0.35);
  const litEmissive = material.emissive.clone();
  const dimEmissive = litEmissive.clone().multiplyScalar(DIM_BODY);
  applyBend(material, uniforms);
  const geometry = canisterGeometry();
  const glowMaterial = new PointsMaterial({
    size: GLOW_SIZE,
    sizeAttenuation: true,
    map: radialTexture(),
    color: CANISTER_COLOUR,
    transparent: true,
    opacity: GLOW_OPACITY,
    blending: AdditiveBlending,
    depthWrite: false,
  });
  applyBend(glowMaterial, uniforms, { fog: 'fade' });
  // The beam: unlit (it lights nothing and the night does not darken it), normal blending so its
  // darker core reads over white snow and a light fog colour, its own fog distances (spec 034 FR-003).
  const beamMaterial = new MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0,
    blending: NormalBlending,
    depthWrite: false,
    side: DoubleSide,
    // Flat, so one pass draws the same picture as two (Three.js would draw each face apart).
    forceSinglePass: true,
  });
  applyBend(beamMaterial, uniforms, {
    fog: 'fade',
    fogReach: { clear: BEAM_FOG_CLEAR, hidden: BEAM_FOG_HIDDEN },
  });
  const beam = beamGeometry();
  const meshes: Mesh[] = [];
  const beams: Mesh[] = [];
  const glows: { points: Points; position: BufferAttribute }[] = [];
  for (let i = 0; i < POOL; i++) {
    const mesh = new Mesh(geometry, material);
    mesh.frustumCulled = false;
    mesh.position.set(0, PARKED_Y, 0);
    meshes.push(mesh);
    const beamMesh = new Mesh(beam, beamMaterial);
    beamMesh.frustumCulled = false;
    beamMesh.castShadow = false;
    beamMesh.receiveShadow = false;
    beamMesh.position.set(0, PARKED_Y, 0);
    beams.push(beamMesh);
    const glowGeometry = new BufferGeometry();
    const position = new BufferAttribute(new Float32Array([0, PARKED_Y, 0]), 3);
    glowGeometry.setAttribute('position', position);
    const points = new Points(glowGeometry, glowMaterial);
    points.frustumCulled = false;
    glows.push({ points, position });
    group.add(mesh, beamMesh, points);
  }
  const point: RoadPoint = { x: 0, z: 0, sin: 0, cos: 1 };
  let shown: CanisterView[] = [];
  let wasDimmed = false;

  return {
    group,
    update(seed, distance, lastTaken, samples, tick, reduced, headingX, headingZ, dimmed) {
      shown = [];
      const look = canisterLook(tick, reduced, dimmed);
      beamMaterial.opacity = look.beamStrength;
      // Material values only (spec 035 FR-008): the beams stay in the scene, so nothing recompiles.
      if (dimmed !== wasDimmed) {
        wasDimmed = dimmed;
        material.color.setScalar(dimmed ? DIM_BODY : 1);
        material.emissive.copy(dimmed ? dimEmissive : litEmissive);
        glowMaterial.opacity = GLOW_OPACITY * (dimmed ? DIM_GLOW : 1);
      }
      // Turned about +Y, +Z toward +X: the quad's face toward the camera's heading.
      const beamYaw = Math.atan2(headingX, headingZ);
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
        const beamMesh = beams[i]!;
        const glow = glows[i]!;
        if (canister === undefined || !pointAt(samples, canister.place, point)) {
          mesh.position.set(0, PARKED_Y, 0);
          beamMesh.position.set(0, PARKED_Y, 0);
          glow.position.setXYZ(0, 0, PARKED_Y, 0);
          glow.position.needsUpdate = true;
          continue;
        }
        const x = point.x + canister.offset * point.cos;
        const z = point.z - canister.offset * point.sin;
        mesh.position.set(x, FLOAT_HEIGHT, z);
        mesh.rotation.set(0, look.angle, 0);
        beamMesh.position.set(x, 0, z);
        beamMesh.rotation.set(0, beamYaw, 0);
        glow.position.setXYZ(0, x, GLOW_Y, z);
        glow.position.needsUpdate = true;
        shown.push({ id: canister.id, x, z, look });
      }
    },
    drawn: () => shown,
  };
}
