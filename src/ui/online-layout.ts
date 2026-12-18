/**
 * Where an online race's own panels go, in CSS px (spec 014; research R14). Pure. The standings:
 * the buttons side by side at the bottom and the panel above them, centred in both orientations,
 * with room for the heading, 8 rows, the best line and the trophy line.
 */
import {
  FONT_SHARE,
  GAP_PX,
  LINE_SHARE,
  MAX_BUTTON_WIDTH_PX,
  MAX_FONT_PX,
  MAX_TEXT_PX,
  MIN_BUTTON_PX,
  PANEL_PAD_PX,
  type Rect,
} from './menu-layout';

/** The smallest text of the standings' rows. */
export const MIN_ROW_PX = 14;
/** The standings' lines: the heading (1.5), 8 rows, the best line and the trophy line (1.2). */
export const STANDINGS_LINES = 1.5 + 8 + 1 + 1.2;
/**
 * The widest row in ems of the text typeface: "8. WWWWWWWWWWWW 12 dias 104,3 km Vencedor" with the
 * gaps between its columns (about 21.5 as drawn).
 */
export const STANDINGS_EMS = 23;
/** The panel gets no wider than this. */
export const MAX_STANDINGS_PX = 520;

export interface StandingsLayout {
  readonly panel: Rect;
  /** The waiting text, in Rematch's place when Rematch is not offered. */
  readonly message: Rect;
  readonly buttons: { readonly rematch: Rect; readonly menu: Rect };
  /** The rows' text size (the heading is 1.5×). */
  readonly textPx: number;
  /** The buttons' label size. */
  readonly fontPx: number;
}

const clamp = (value: number, low: number, high: number): number =>
  Math.min(high, Math.max(low, value));

export function standingsLayout(width: number, height: number): StandingsLayout {
  const margin = Math.round(clamp(Math.min(width, height) * 0.04, 12, 32));
  const share = width >= height ? 0.1 : 0.07;
  const buttonHeight = Math.round(clamp(height * share, MIN_BUTTON_PX, 72));
  const panelWidth = Math.min(width - 2 * margin, MAX_STANDINGS_PX);
  const left = Math.round((width - panelWidth) / 2);
  const top = height - margin - buttonHeight;
  const panelHeight = top - GAP_PX - margin;
  const textPx = clamp(
    Math.floor(
      Math.min(
        (panelHeight - 2 * PANEL_PAD_PX) / (STANDINGS_LINES * LINE_SHARE),
        (panelWidth - 2 * PANEL_PAD_PX) / STANDINGS_EMS,
      ),
    ),
    MIN_ROW_PX,
    MAX_TEXT_PX,
  );
  const half = Math.min(MAX_BUTTON_WIDTH_PX, Math.floor((panelWidth - GAP_PX) / 2));
  const at = (x: number): Rect => ({ x, y: top, width: half, height: buttonHeight });
  return {
    panel: { x: left, y: margin, width: panelWidth, height: panelHeight },
    message: at(left),
    buttons: { rematch: at(left), menu: at(left + panelWidth - half) },
    textPx,
    fontPx: Math.min(MAX_FONT_PX, Math.round(buttonHeight * FONT_SHARE)),
  };
}
