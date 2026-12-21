/**
 * The text of a speed trap's sign (spec 026 FR-005, research R7): one element created once, laid
 * over the sign's board as drawn, so it reads by day, at night (the page's text is never darkened by
 * the scene's light) and in fog, where it is softened but never hidden. It takes no pointer.
 */
import type { Box as CssRect } from './scoreboard-layout';

/** The smallest text drawn, CSS px. */
export const SIGN_MIN_PX = 12;
const SIGN_MAX_PX = 40;
/** The fog takes at most half of the label's opacity. */
const FOG_SHARE = 0.5;

export interface SignView {
  readonly text: string;
  readonly rect: {
    readonly x: number;
    readonly y: number;
    readonly width: number;
    readonly height: number;
  };
  readonly textPx: number;
  readonly opacity: number;
}

export interface TrapSignDom {
  /** Shows `text` over the board `board` (CSS px) at the fog's amount `fog` there, or hides it with null. */
  set(text: string, board: CssRect | null, fog: number): void;
  view(): SignView | null;
}

/** The label's text size for a board of this size on screen. */
export function signTextPx(board: CssRect): number {
  const fit = Math.min((board.bottom - board.top) * 0.45, (board.right - board.left) / 5);
  return Math.round(Math.min(SIGN_MAX_PX, Math.max(SIGN_MIN_PX, fit)));
}

/** The label's opacity at the fog's amount there: 1 in the clear, never below 0.5. */
export function signOpacity(fog: number): number {
  return 1 - FOG_SHARE * Math.min(1, Math.max(0, fog));
}

export function createTrapSignDom(root: HTMLElement): TrapSignDom {
  const element = document.createElement('div');
  element.className = 'trap-sign';
  element.hidden = true;
  root.append(element);
  let textPx = 0;
  let opacity = 1;

  return {
    set(text, board, fog) {
      element.hidden = board === null;
      if (board === null) return;
      if (element.textContent !== text) element.textContent = text;
      textPx = signTextPx(board);
      opacity = signOpacity(fog);
      const style = element.style;
      style.fontSize = `${textPx}px`;
      style.opacity = String(opacity);
      // Centred on the board, at least as large as its text.
      const cx = (board.left + board.right) / 2;
      const cy = (board.top + board.bottom) / 2;
      style.minWidth = `${Math.round(board.right - board.left)}px`;
      style.minHeight = `${Math.round(board.bottom - board.top)}px`;
      style.left = `${Math.round(cx)}px`;
      style.top = `${Math.round(cy)}px`;
    },
    view() {
      if (element.hidden) return null;
      const { x, y, width, height } = element.getBoundingClientRect();
      return { text: element.textContent ?? '', rect: { x, y, width, height }, textPx, opacity };
    },
  };
}
