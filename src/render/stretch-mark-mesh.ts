/**
 * The start of a speed trap's controlled stretch as drawn (spec 036 FR-007): a band of red and white
 * blocks lying across the three lanes, built in code from the palette, no asset. One geometry with
 * vertex colours, made once at load and drawn with the trap sign's lit material (its light floor at
 * night, no snow tint, the fog of the road's lines). Presentation only: no rule reads it.
 */
import { BoxGeometry, Matrix4, type BufferGeometry } from 'three';
import { swatch } from '../assets/palette';
import { ROAD_LAYOUT } from '../core/road';
import { colouredPart, mergeParts } from './trap-sign-mesh';

/** Blocks across the band, alternating red and white. */
export const MARK_BLOCKS = 12;
/** The band's size in metres: across the three lanes, `along` deep, `thick` high. */
export const STRETCH_MARK = Object.freeze({
  across: ROAD_LAYOUT.laneCount * ROAD_LAYOUT.laneWidth,
  along: 1.2,
  thick: 0.02,
  /** Its top above the ground: over the road's lines (0.04 m). */
  top: 0.07,
});

/**
 * The band in metres, its centre on y = 0 at the road's centre line: x across the road, z along it,
 * lying flat with its top `STRETCH_MARK.top` above the ground.
 */
export function stretchMarkGeometry(): BufferGeometry {
  const width = STRETCH_MARK.across / MARK_BLOCKS;
  const y = STRETCH_MARK.top - STRETCH_MARK.thick / 2;
  const parts: BufferGeometry[] = [];
  for (let i = 0; i < MARK_BLOCKS; i++) {
    const x = -STRETCH_MARK.across / 2 + width * (i + 0.5);
    parts.push(
      colouredPart(
        new BoxGeometry(width, STRETCH_MARK.thick, STRETCH_MARK.along),
        swatch(i % 2 === 0 ? 'player1' : 'paper'),
        new Matrix4().makeTranslation(x, y, 0),
      ),
    );
  }
  return mergeParts(parts);
}
