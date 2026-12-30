/**
 * The street lamps' pools of light (spec 042 FR-009, the owner's decision): one additive
 * `InstancedMesh` of soft discs on the pavement, one per street lamp drawn, faint and only at night,
 * faded by the fog. Made at load; with no pool to draw it is hidden, so it costs a draw call only in
 * a city at night. Presentation only.
 */
import {
  AdditiveBlending,
  Color,
  DataTexture,
  DynamicDrawUsage,
  InstancedMesh,
  LinearFilter,
  Matrix4,
  MeshBasicMaterial,
  PlaneGeometry,
  RGBAFormat,
  SRGBColorSpace,
} from 'three';
import { PLACE_CAPACITY } from '../core/place-scenery';
import { applyBend, type BendUniforms } from './bend';
import { LAMP_COLOURS } from './lamps';
import type { DrawnLandscape } from './landscape';
import { LAMP_POOL_STRENGTH, LAMP_POOL_WIDTH, poolOffset } from './place-look';

/** The most pools at once: the street lamps' capacity. */
export const LAMP_POOL_CAPACITY = PLACE_CAPACITY.streetLamp;
/** Height over the ground: over the pavement, under the cars. */
const LIFT = 0.08;

export interface LampPools {
  readonly mesh: InstancedMesh;
  /** Places a pool under each street lamp drawn, at the night share `night`. */
  update(drawn: readonly DrawnLandscape[], night: number): void;
  view(): { readonly count: number; readonly nearest: number | null };
}

/** A soft disc: opaque in the middle, fading to nothing at its edge. */
function softDisc(): DataTexture {
  const size = 32;
  const data = new Uint8Array(size * size * 4);
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const r = Math.hypot((i + 0.5) / size - 0.5, (j + 0.5) / size - 0.5) * 2;
      const k = Math.min(1, Math.max(0, 1 - r));
      const value = Math.round(255 * k * k * (3 - 2 * k));
      data.set([value, value, value, 255], (j * size + i) * 4);
    }
  }
  const texture = new DataTexture(data, size, size, RGBAFormat);
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

export function createLampPools(uniforms: BendUniforms): LampPools {
  const { r, g, b } = LAMP_COLOURS.lampPool;
  const material = new MeshBasicMaterial({
    color: new Color().setRGB(r, g, b, SRGBColorSpace),
    alphaMap: softDisc(),
    transparent: true,
    opacity: 0,
    blending: AdditiveBlending,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    fog: false,
  });
  applyBend(material, uniforms, { fog: 'fade' });
  const geometry = new PlaneGeometry(LAMP_POOL_WIDTH, LAMP_POOL_WIDTH).rotateX(-Math.PI / 2);
  const mesh = new InstancedMesh(geometry, material, LAMP_POOL_CAPACITY);
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.count = 0;
  mesh.visible = false;
  mesh.name = 'lamp-pools';
  const matrix = new Matrix4();
  let nearest: number | null = null;
  // The first draw shows one pool parked under the ground, so its program is compiled at load.
  let primed = false;

  function update(drawn: readonly DrawnLandscape[], night: number): void {
    let count = 0;
    nearest = null;
    if (night > 0) {
      for (const d of drawn) {
        if (d.item.kind !== 'streetLamp' || count >= LAMP_POOL_CAPACITY) continue;
        const cos = Math.cos(d.yaw);
        const sin = Math.sin(d.yaw);
        // Back to the centre line, then out to the pool's own offset (the left normal is (cos, −sin)).
        const pool = poolOffset(d.item.offset);
        const x = d.x + (pool - d.item.offset) * cos;
        const z = d.z - (pool - d.item.offset) * sin;
        matrix.makeTranslation(x, LIFT, z);
        mesh.setMatrixAt(count++, matrix);
        const edge = Math.abs(pool) - LAMP_POOL_WIDTH / 2;
        nearest = nearest === null ? edge : Math.min(nearest, edge);
      }
    }
    mesh.count = count;
    mesh.visible = count > 0;
    if (!primed && count === 0) {
      mesh.setMatrixAt(0, matrix.makeTranslation(0, -1000, 0));
      mesh.count = 1;
      mesh.visible = true;
    }
    primed = true;
    mesh.instanceMatrix.needsUpdate = true;
    material.opacity = LAMP_POOL_STRENGTH * Math.min(Math.max(night, 0), 1);
  }

  return { mesh, update, view: () => ({ count: mesh.count, nearest }) };
}
