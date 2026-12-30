/**
 * Where the list of achievements goes, in CSS px (spec 021 FR-007, plan D13). Pure. The heading with
 * the count over the rows, and Back at the bottom; one column on a screen higher than wide, two
 * otherwise. The rows share the height there is; when it is less than they need, the list scrolls.
 */
import { ACHIEVEMENTS } from '../core/achievements';
import { GAP_PX, MAX_BUTTON_WIDTH_PX, menuSizes, type Rect } from './menu-layout';
import type { Box } from './scoreboard-layout';

export const MIN_NAME_PX = 16;
export const MIN_CONDITION_PX = 14;
/**
 * A row with both texts at their smallest (35.2 px of text), and the highest one gets; 40 lets the
 * 13 rows of spec 041's 25 achievements show at once at 1280 × 720.
 */
export const MIN_ITEM_PX = 40;
const MAX_ITEM_PX = 64;
/** Between the rows and Back, which leans up to 15 px higher while it is highlighted, as it always is. */
const BACK_GAP_PX = 16;
/** The list gets no wider than this, in one column and in two. */
const MAX_LIST_PX = { 1: 480, 2: 920 } as const;

export interface AchievementsLayout {
  readonly heading: Rect;
  readonly headingPx: number;
  /** The rows; they scroll inside it when they need more height. */
  readonly list: Rect;
  readonly columns: 1 | 2;
  readonly rowPx: number;
  readonly namePx: number;
  readonly conditionPx: number;
  readonly back: Rect;
}

export function achievementsLayout(width: number, height: number, safe: Box): AchievementsLayout {
  const { margin, buttonHeight } = menuSizes(width, height);
  const columns = width >= height ? 2 : 1;
  const room = safe.right - safe.left - 2 * margin;
  const wide = Math.round(Math.min(room, MAX_LIST_PX[columns]));
  const middle = (safe.left + safe.right) / 2;
  const x = Math.round(middle - wide / 2);
  const headingPx = Math.round(Math.min(30, Math.max(22, height * 0.04)));
  const top = Math.round(safe.top + margin);
  const headingHeight = Math.round(headingPx * 1.2);
  const backWidth = Math.min(wide, MAX_BUTTON_WIDTH_PX);
  const backTop = Math.round(safe.bottom - margin - buttonHeight);
  const listTop = top + headingHeight + GAP_PX / 2;
  const listRoom = backTop - BACK_GAP_PX - listTop;
  const rows = Math.ceil(ACHIEVEMENTS.length / columns);
  const rowPx = Math.min(MAX_ITEM_PX, Math.max(MIN_ITEM_PX, Math.floor(listRoom / rows)));
  return {
    heading: { x, y: top, width: wide, height: headingHeight },
    headingPx,
    list: { x, y: listTop, width: wide, height: Math.min(listRoom, rows * rowPx) },
    columns,
    rowPx,
    namePx: rowPx >= 56 ? MIN_NAME_PX + 3 : MIN_NAME_PX,
    conditionPx: rowPx >= 56 ? MIN_CONDITION_PX + 1 : MIN_CONDITION_PX,
    back: {
      x: Math.round(middle - backWidth / 2),
      y: backTop,
      width: Math.round(backWidth),
      height: buttonHeight,
    },
  };
}
