/**
 * Full screen (spec 040), the pure part: what the options screen offers from what the browser
 * supports (FR-001), the saved choice after a change of the screen (FR-004), when a press asks for
 * full screen again (FR-004), and the size of the home-screen line inside its button. The adapter
 * over `document` is `full-screen-dom.ts`.
 */

/** What the options screen offers: the switch, the line for the home screen, or nothing. */
export type FullScreenOffer = 'switch' | 'addToHome' | 'none';

/** What the browser reports, read by the adapter (data-model.md `FullScreenOffer`). */
export interface FullScreenFeatures {
  /** `Element.prototype.requestFullscreen` exists. */
  readonly api: boolean;
  /** `document.fullscreenEnabled` is true. */
  readonly enabled: boolean;
  /** `document.fullscreenElement` is set: the page is in full screen by the API. */
  readonly active: boolean;
  /** Safari's home-screen flag, `navigator.standalone`. */
  readonly standalone: boolean;
  /** `(display-mode: standalone)` matches. */
  readonly standaloneMode: boolean;
  /** `(display-mode: fullscreen)` matches (also during API full screen in Chromium). */
  readonly fullscreenMode: boolean;
}

/**
 * Never by a device's name (FR-001): nothing from the home screen, the switch where the standard API
 * is there and enabled, else the line. API full screen is never taken for the home screen.
 */
export function fullScreenOffer(features: FullScreenFeatures): FullScreenOffer {
  const home =
    features.standalone || features.standaloneMode || (features.fullscreenMode && !features.active);
  if (home) return 'none';
  return features.api && features.enabled ? 'switch' : 'addToHome';
}

/**
 * The saved choice after the page entered (`entered`) or left full screen: on when it entered; off
 * when it left, unless the page was hidden at any moment since it entered (plan D5), since a browser
 * may report an exit caused by another app only once the page is shown again.
 */
export function savedAfterChange(
  saved: boolean,
  entered: boolean,
  hiddenSinceEntry: boolean,
): boolean {
  if (entered) return true;
  return hiddenSinceEntry ? saved : false;
}

/** A press asks for full screen again (FR-004, plan D6). */
export function shouldRestore(
  pending: boolean,
  saved: boolean,
  offer: FullScreenOffer,
  active: boolean,
): boolean {
  return pending && saved && offer === 'switch' && !active;
}

/** The share icon's width and the room on each side of the line, in ems of the line. */
export const LINE_ICON_EM = 1.6;
export const LINE_PAD_EM = 1;
/**
 * The longer half of the longest line, "Adicionar à Tela de Início" (26 characters), at 0.6 em per
 * character of the upright text typeface, as the result's rows are counted.
 */
export const LINE_HALF_EM = 26 * 0.6;
export const MIN_LINE_PX = 12;
export const MAX_LINE_PX = 14;
/** A line's height as a multiple of its font size. */
export const LINE_HEIGHT = 1.2;

/**
 * The line's font size inside a button `width` px wide: the largest from 14 to 12 px at which the
 * icon and the longer half fit; 12 at the least (spec clarification 3).
 */
export function linePxFor(width: number): number {
  const fit = Math.floor(width / (LINE_HALF_EM + LINE_ICON_EM + 2 * LINE_PAD_EM));
  return Math.min(MAX_LINE_PX, Math.max(MIN_LINE_PX, fit));
}
