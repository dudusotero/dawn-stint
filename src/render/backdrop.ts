import {
  BufferAttribute,
  BufferGeometry,
  CircleGeometry,
  Color,
  Mesh,
  MeshBasicMaterial,
  OrthographicCamera,
  Scene,
} from 'three';
import { backdropLayout, type BackdropLayout } from './backdrop-layout';
import { skyAt } from './day-sky';

/**
 * The screen-space backdrop drawn before the 3D scene: a sunrise sky gradient, a low sun disc and a
 * strip of mountain silhouettes standing on the horizon line (research R3). Its orthographic camera
 * maps x 0..1 left to right and y 0..1 bottom to top; shares (y from the top) become `1 − y`.
 * Everything is built once; `update` only moves vertices, positions and scales.
 */
export interface Backdrop {
  readonly scene: Scene;
  readonly camera: OrthographicCamera;
  /** Places the sky, sun and mountains for the horizon share and the viewport aspect; returns the layout used. */
  update(horizonShare: number, aspect: number): BackdropLayout;
  dispose(): void;
}

/** Sky colours from the top edge down to the horizon line (and below it, hidden by the ground). */
const SKY_TOP = 0x2a3474;
const SKY_MIDDLE = 0xb8618a;
const SKY_HORIZON = 0xffb067;
const SUN_COLOR = 0xffe7a3;
const MOUNTAIN_COLOR = 0x5a3f6e;
/**
 * Spec 001's fixed sunrise sun, right of the middle and a little above the horizon line. Spec 004
 * slice 1 changed the layout to the moving sun but keeps this picture until slice 2 draws the day
 * (tasks T009, T010); then these two constants go.
 */
const SUNRISE_SUN_X = 0.62;
const SUNRISE_SUN_RISE = 0.06;
const SUNRISE_SKY = skyAt(0);

/** Silhouette heights across the width (0..1 of the strip's height), left to right; hand-drawn. */
const RIDGE = [
  0.35, 0.5, 0.42, 0.62, 0.8, 0.66, 0.48, 0.55, 0.38, 0.3, 0.45, 0.7, 1, 0.78, 0.6, 0.52, 0.4, 0.58,
  0.74, 0.56, 0.36, 0.44, 0.6, 0.5, 0.38,
];

export function createBackdrop(): Backdrop {
  const scene = new Scene();
  const camera = new OrthographicCamera(0, 1, 1, 0, -1, 1);

  // Sky: a full-screen quad of four rows (top, middle, horizon, bottom), two vertices each.
  const skyColors = [SKY_TOP, SKY_MIDDLE, SKY_HORIZON, SKY_HORIZON];
  const skyPositions = new BufferAttribute(new Float32Array(8 * 3), 3);
  const skyColorValues = new Float32Array(8 * 3);
  const color = new Color();
  skyColors.forEach((hex, row) => {
    color.setHex(hex);
    for (let side = 0; side < 2; side++) color.toArray(skyColorValues, (row * 2 + side) * 3);
  });
  const skyGeometry = new BufferGeometry();
  skyGeometry.setAttribute('position', skyPositions);
  skyGeometry.setAttribute('color', new BufferAttribute(skyColorValues, 3));
  skyGeometry.setIndex([0, 2, 1, 1, 2, 3, 2, 4, 3, 3, 4, 5, 4, 6, 5, 5, 6, 7]);
  const skyMaterial = backdropMaterial({ vertexColors: true });
  const sky = new Mesh(skyGeometry, skyMaterial);
  sky.renderOrder = 0;

  // Sun: a unit disc scaled to the layout's radius on each axis.
  const sunGeometry = new CircleGeometry(1, 48);
  const sunMaterial = backdropMaterial({ color: SUN_COLOR });
  const sun = new Mesh(sunGeometry, sunMaterial);
  sun.renderOrder = 1;

  // Mountains: a strip over the full width with the horizon at y = 0 and the ridge at its heights
  // (0..1), placed on the horizon line and scaled to the strip's height share. The base row sits
  // one strip-height below the horizon, under the ground, so no sky shows between them.
  const mountainGeometry = ridgeGeometry();
  const mountainMaterial = backdropMaterial({ color: MOUNTAIN_COLOR });
  const mountains = new Mesh(mountainGeometry, mountainMaterial);
  mountains.renderOrder = 2;

  scene.add(sky, sun, mountains);
  for (const mesh of [sky, sun, mountains]) mesh.frustumCulled = false;

  function update(horizonShare: number, aspect: number): BackdropLayout {
    const moving = backdropLayout(horizonShare, aspect, SUNRISE_SKY);
    const layout: BackdropLayout = {
      ...moving,
      sun: { ...moving.sun, x: SUNRISE_SUN_X, y: horizonShare - SUNRISE_SUN_RISE, visible: true },
    };
    const rows = [0, horizonShare / 2, horizonShare, 1];
    rows.forEach((share, row) => {
      skyPositions.setXYZ(row * 2, 0, 1 - share, 0);
      skyPositions.setXYZ(row * 2 + 1, 1, 1 - share, 0);
    });
    skyPositions.needsUpdate = true;

    sun.position.set(layout.sun.x, 1 - layout.sun.y, 0);
    sun.scale.set(layout.sun.radiusX, layout.sun.radius, 1);

    mountains.position.set(0, 1 - layout.mountains.base, 0);
    mountains.scale.set(1, layout.mountains.base - layout.mountains.peak, 1);
    return layout;
  }

  function dispose(): void {
    scene.clear();
    for (const geometry of [skyGeometry, sunGeometry, mountainGeometry]) geometry.dispose();
    for (const material of [skyMaterial, sunMaterial, mountainMaterial]) material.dispose();
  }

  return { scene, camera, update, dispose };
}

function backdropMaterial(options: { color?: number; vertexColors?: boolean }): MeshBasicMaterial {
  return new MeshBasicMaterial({
    ...options,
    depthTest: false,
    depthWrite: false,
    fog: false,
  });
}

/** The ridge strip: for each ridge point a vertex below the horizon (y = −1) and one on the ridge. */
function ridgeGeometry(): BufferGeometry {
  const last = RIDGE.length - 1;
  const positions = new Float32Array(RIDGE.length * 2 * 3);
  const index: number[] = [];
  RIDGE.forEach((h, i) => {
    positions.set([i / last, -1, 0, i / last, h, 0], i * 6);
    if (i < last) index.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  geometry.setIndex(index);
  return geometry;
}
