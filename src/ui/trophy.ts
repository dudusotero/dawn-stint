/**
 * The trophy's mark. Beside the title's best line while the saved best has 5 days or more (spec 011
 * FR-006), and the mark of every achievement (spec 021 FR-006). It is the game's own flat
 * drawing, a cup with two handles on a stem and a base, filled with the text's colour so the
 * stylesheet gives it a palette swatch; a missing achievement has it as an empty outline.
 */

/** Days completed that put the mark beside the best. */
export const TROPHY_DAYS = 5;

/** Whether a best with `days` completed has the mark. */
export function hasTrophy(days: number | null | undefined): boolean {
  return days !== null && days !== undefined && days >= TROPHY_DAYS;
}

const SVG = 'http://www.w3.org/2000/svg';
/** The mark on a 24 × 24 grid: the cup, its two handles, the stem and the base. */
const SHAPE =
  'M6 2h12v2h4v3c0 3-2 5-4.6 5.4A6 6 0 0 1 13 15.9V18h3.5v2H19v2H5v-2h2.5v-2H11v-2.1A6 6 0 0 1 6.6 12.4C4 12 2 10 2 7V4h4V2zm0 4H4v1c0 1.7 0.8 2.9 2.2 3.3C6.1 9.6 6 8.8 6 8V6zm12 0v2c0 0.8-0.1 1.6-0.2 2.3C19.2 9.9 20 8.7 20 7V6h-2z';

/** The same cup drawn as a line, with nothing in it. */
const OUTLINE =
  'M7 3h10v6.5a5 5 0 0 1-10 0zM7 5H3v2c0 2.4 1.6 4 4 4.4M17 5h4v2c0 2.4-1.6 4-4 4.4M12 14.5V19M6 21h12';

/**
 * A new trophy mark, the `outline` one for a missing achievement: an inline SVG one em square,
 * hidden from assistive technology.
 */
export function createTrophyMark(className: string, outline = false): SVGSVGElement {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('class', className);
  const path = document.createElementNS(SVG, 'path');
  path.setAttribute('d', outline ? OUTLINE : SHAPE);
  path.setAttribute('fill', outline ? 'none' : 'currentColor');
  if (outline) {
    path.setAttribute('stroke', 'currentColor');
    path.setAttribute('stroke-width', '1.5');
  } else {
    path.setAttribute('fill-rule', 'evenodd');
  }
  svg.append(path);
  return svg;
}
