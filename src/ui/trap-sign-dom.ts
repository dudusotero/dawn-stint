/**
 * The texts of a speed trap's sign (spec 026 FR-005, spec 031 FR-001): two elements created once,
 * "120" laid over the sign's round face as drawn (a white disc with a red ring) and "Radar" over its
 * plate, so they read by day, at night (the page's text is never darkened by the scene's light) and
 * in fog, where they are softened but never hidden. Each is at least 12 CSS px high, larger than the
 * sign as drawn when the sign is small. They take no pointer.
 */
import { swatch } from '../assets/palette';
import type { Box as CssRect } from './scoreboard-layout';

/** The smallest text drawn, CSS px. */
export const SIGN_MIN_PX = 12;
const SIGN_MAX_PX = 40;
/** The fog takes at most half of the labels' opacity. */
const FOG_SHARE = 0.5;

export interface SignLabelView {
  readonly text: string;
  readonly px: number;
  readonly rect: {
    readonly x: number;
    readonly y: number;
    readonly width: number;
    readonly height: number;
  };
}

export interface SignView {
  readonly limit: SignLabelView;
  readonly plate: SignLabelView;
  readonly opacity: number;
  /** The labels' text colour against their face (WCAG contrast ratio). */
  readonly contrast: number;
}

export interface TrapSignDom {
  /**
   * Shows `limit` over the face `face` and `plate` over the plate `plateBox` (CSS px) at the fog's
   * amount `fog` there, or hides both with a null face.
   */
  set(
    limit: string,
    plate: string,
    face: CssRect | null,
    plateBox: CssRect | null,
    fog: number,
  ): void;
  view(): SignView | null;
}

/** The face's "120" size for a face of this size on screen: about half its height. */
export function limitTextPx(face: CssRect): number {
  const fit = Math.min((face.bottom - face.top) * 0.45, (face.right - face.left) * 0.4);
  return Math.round(Math.min(SIGN_MAX_PX, Math.max(SIGN_MIN_PX, fit)));
}

/** The plate's "Radar" size for a plate of this size on screen. */
export function plateTextPx(plate: CssRect): number {
  const fit = Math.min((plate.bottom - plate.top) * 0.7, (plate.right - plate.left) / 3.2);
  return Math.round(Math.min(SIGN_MAX_PX, Math.max(SIGN_MIN_PX, fit)));
}

/** The label's opacity at the fog's amount there: 1 in the clear, never below 0.5. */
export function signOpacity(fog: number): number {
  return 1 - FOG_SHARE * Math.min(1, Math.max(0, fog));
}

/** WCAG relative luminance of an sRGB `0xRRGGBB`. */
function luminance(hex: number): number {
  const [r, g, b] = [16, 8, 0].map((shift) => {
    const c = ((hex >> shift) & 255) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** The contrast ratio of two sRGB colours. */
export function contrastRatio(a: number, b: number): number {
  const la = luminance(a) + 0.05;
  const lb = luminance(b) + 0.05;
  return Math.max(la, lb) / Math.min(la, lb);
}

/** The labels' dark text on their white face, as `style.css` draws them. */
export const SIGN_TEXT = swatch('night');
export const SIGN_FACE_COLOUR = swatch('paper');

export function createTrapSignDom(root: HTMLElement): TrapSignDom {
  const limit = document.createElement('div');
  limit.className = 'trap-sign trap-sign-limit';
  const plate = document.createElement('div');
  plate.className = 'trap-sign trap-sign-plate';
  for (const element of [limit, plate]) {
    element.hidden = true;
    root.append(element);
  }
  let limitPx = 0;
  let platePx = 0;
  let opacity = 1;

  function place(element: HTMLElement, text: string, box: CssRect, px: number, round: boolean) {
    if (element.textContent !== text) element.textContent = text;
    const style = element.style;
    style.fontSize = `${px}px`;
    style.opacity = String(opacity);
    // Centred on its part of the sign, at least as large as it.
    const width = Math.round(box.right - box.left);
    const height = Math.round(box.bottom - box.top);
    const side = round ? Math.max(width, height) : 0;
    style.minWidth = `${round ? side : width}px`;
    style.minHeight = `${round ? side : height}px`;
    style.left = `${Math.round((box.left + box.right) / 2)}px`;
    style.top = `${Math.round((box.top + box.bottom) / 2)}px`;
  }

  const labelView = (element: HTMLElement, px: number): SignLabelView => {
    const { x, y, width, height } = element.getBoundingClientRect();
    return { text: element.textContent ?? '', px, rect: { x, y, width, height } };
  };

  return {
    set(limitText, plateText, face, plateBox, fog) {
      const on = face !== null && plateBox !== null;
      limit.hidden = !on;
      plate.hidden = !on;
      if (!on) return;
      opacity = signOpacity(fog);
      limitPx = limitTextPx(face);
      platePx = plateTextPx(plateBox);
      place(limit, limitText, face, limitPx, true);
      place(plate, plateText, plateBox, platePx, false);
      // Where the sign is small the labels are larger than it: the plate's goes under the face's.
      const limitBottom = limit.offsetTop + limit.offsetHeight / 2;
      const plateTop = plate.offsetTop - plate.offsetHeight / 2;
      if (plateTop < limitBottom + 1) {
        plate.style.top = `${Math.round(limitBottom + 1 + plate.offsetHeight / 2)}px`;
      }
    },
    view() {
      if (limit.hidden) return null;
      return {
        limit: labelView(limit, limitPx),
        plate: labelView(plate, platePx),
        opacity,
        contrast: contrastRatio(SIGN_TEXT, SIGN_FACE_COLOUR),
      };
    },
  };
}
