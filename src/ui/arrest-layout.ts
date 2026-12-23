/**
 * The arrest scene's caption (spec 028 FR-005, plan D14): "Busted!" / "Preso!" over the road ahead
 * of the car, inside the safe area and below the horizon line, over neither car. Pure: `main.ts`
 * gives it the cars' boxes as drawn and `arrest-dom.ts` draws it.
 */
import type { Rect } from './menu-layout';
import type { TouchArea } from './touch-layout';

/** The caption's text size and box height, CSS px (at least 32 px high, FR-005). */
export const CAPTION_PX = 44;
export const CAPTION_HEIGHT_PX = 56;
/** Room kept under the horizon line, from the safe area's edges and from either car. */
const UNDER_HORIZON_PX = 8;
const EDGE = 12;
const CLEAR = 10;

const overlaps = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

/**
 * The caption's box, `width` wide as its text needs: centred on the car across, as low as it may be
 * above the car (the road ahead of it) while clear of the car and the pursuer; never above the
 * horizon line. With no room above the car (a screen smaller than any phone), just under the
 * horizon line.
 */
export function captionLayout(
  area: TouchArea,
  width: number,
  car: Rect | null,
  pursuer: Rect | null,
): Rect {
  const { safe } = area;
  const left = safe.left + EDGE;
  const right = safe.right - EDGE;
  const wide = Math.min(width, right - left);
  const height = CAPTION_HEIGHT_PX;
  const top = Math.max(area.horizonY + UNDER_HORIZON_PX, safe.top + EDGE);
  const middle = car ? car.x + car.width / 2 : (left + right) / 2;
  const x = Math.round(Math.max(left, Math.min(right - wide, middle - wide / 2)));
  const cars = [car, pursuer].filter((r): r is Rect => r !== null);
  const highest = cars.reduce((y, r) => Math.min(y, r.y), safe.bottom - EDGE);
  // Halfway between the horizon line and the cars, so it stands over the road ahead.
  const room = highest - CLEAR - height;
  const y = Math.round(Math.max(top, Math.min(room, (top + room) / 2)));
  const place = { x, y, width: wide, height };
  if (cars.every((r) => !overlaps(place, r))) return place;
  return { x, y: Math.round(top), width: wide, height };
}
