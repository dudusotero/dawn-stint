/**
 * The radar's beam as drawn (spec 037 FR-001, plan D4): a flat fan of light lying on the road, from
 * the ground under the officer's radar gun across the three lanes to the far barrier at the trap's
 * place, widening to `BEAM_FAR_WIDTH` along the road. Built in code, one geometry made once at load:
 * white vertex colours with a darker core column and transparent outer columns, so the material's
 * colour (red or green, written per draw) gives its state. In the trap's frame: x across (+ left of
 * the centre line), z along (+ ahead), the trap's place at z = 0, y up.
 */
import { BufferAttribute, BufferGeometry } from 'three';
import { ROAD_LAYOUT } from '../core/road';
import { BEAM_APEX, BEAM_CORE_SHADE, BEAM_FAR_WIDTH, BEAM_LIFT } from './radar-look';

/** Rows from the apex (0) to the far barrier (1): softer at the gun, full over the lanes. */
export const FAN_ROWS: readonly { readonly t: number; readonly alpha: number }[] = [
  { t: 0, alpha: 0.5 },
  { t: 0.15, alpha: 0.9 },
  { t: 0.9, alpha: 1 },
  { t: 1, alpha: 0.6 },
];
/** Columns across the fan, −1 to 1 of its half-width: clear edges, a darker core. */
export const FAN_COLUMNS: readonly {
  readonly c: number;
  readonly alpha: number;
  readonly shade: number;
}[] = [
  { c: -1, alpha: 0, shade: 1 },
  { c: -0.55, alpha: 0.85, shade: 1 },
  { c: 0, alpha: 1, shade: BEAM_CORE_SHADE },
  { c: 0.55, alpha: 0.85, shade: 1 },
  { c: 1, alpha: 0, shade: 1 },
];

/** The far side's centre: on the left barrier, at the trap's place. */
export const FAN_FAR = Object.freeze({ x: ROAD_LAYOUT.barrierOffset, z: 0 });

export function radarBeamGeometry(): BufferGeometry {
  const positions: number[] = [];
  const colours: number[] = [];
  for (const row of FAN_ROWS) {
    const x = BEAM_APEX.x + (FAN_FAR.x - BEAM_APEX.x) * row.t;
    const z = BEAM_APEX.z + (FAN_FAR.z - BEAM_APEX.z) * row.t;
    const half = (BEAM_FAR_WIDTH / 2) * row.t;
    for (const column of FAN_COLUMNS) {
      positions.push(x, BEAM_LIFT, z + column.c * half);
      colours.push(column.shade, column.shade, column.shade, row.alpha * column.alpha);
    }
  }
  const columns = FAN_COLUMNS.length;
  const index: number[] = [];
  for (let r = 0; r + 1 < FAN_ROWS.length; r++) {
    for (let c = 0; c + 1 < columns; c++) {
      const a = r * columns + c;
      const b = a + columns;
      index.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute('color', new BufferAttribute(new Float32Array(colours), 4));
  geometry.setIndex(index);
  geometry.computeBoundingSphere();
  return geometry;
}
