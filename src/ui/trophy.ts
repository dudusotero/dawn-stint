/**
 * The trophy (spec 011 FR-005, FR-006): earned by a race that completes 5 days, and kept while the
 * saved best has 5 days or more; nothing of it is saved on its own. The mark is the game's own flat
 * drawing, a cup with two handles on a stem and a base, filled with the text's colour so the
 * stylesheet gives it a palette swatch. It holds no rule.
 */

/** Days completed that earn the trophy. */
export const TROPHY_DAYS = 5;

/** Whether a result (or the best) with `days` completed has the trophy. */
export function hasTrophy(days: number | null | undefined): boolean {
  return days !== null && days !== undefined && days >= TROPHY_DAYS;
}

const SVG = 'http://www.w3.org/2000/svg';
/** The mark on a 24 × 24 grid: the cup, its two handles, the stem and the base. */
const SHAPE =
  'M6 2h12v2h4v3c0 3-2 5-4.6 5.4A6 6 0 0 1 13 15.9V18h3.5v2H19v2H5v-2h2.5v-2H11v-2.1A6 6 0 0 1 6.6 12.4C4 12 2 10 2 7V4h4V2zm0 4H4v1c0 1.7 0.8 2.9 2.2 3.3C6.1 9.6 6 8.8 6 8V6zm12 0v2c0 0.8-0.1 1.6-0.2 2.3C19.2 9.9 20 8.7 20 7V6h-2z';

/** A new trophy mark: an inline SVG one em square, hidden from assistive technology. */
export function createTrophyMark(className: string): SVGSVGElement {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('class', className);
  const path = document.createElementNS(SVG, 'path');
  path.setAttribute('d', SHAPE);
  path.setAttribute('fill', 'currentColor');
  path.setAttribute('fill-rule', 'evenodd');
  svg.append(path);
  return svg;
}
