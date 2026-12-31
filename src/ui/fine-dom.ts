/**
 * The speed trap's fine notice (spec 026 FR-006): one element created once, as wide as its text,
 * that takes no pointer. Where it goes is `fine-layout.ts`'s decision; how long it shows follows the
 * drawn race tick there. "Radar: OK" (spec 031 FR-005) takes the same place, smaller and muted.
 * During a pursuit (spec 050 FR-001, FR-002) the main element holds "Police! Don't crash: {s}" in a
 * box of a fixed width, fading in on its first frame, and a second element holds a fine's notice or
 * "Radar: OK" in a place of its own.
 */
import { FINE_FONT_PX, FINE_HEIGHT_PX, OK_FONT_PX } from './fine-layout';
import type { Rect } from './menu-layout';

export interface NoticeView {
  readonly text: string;
  readonly rect: Rect;
  readonly px: number;
  readonly opacity: number;
  readonly entering: boolean;
}

export interface FineDom {
  /**
   * Shows `text` at the place `layout` gives for its width, or hides the notice with ''; `quiet` is
   * the small muted style of "Radar: OK"; `width` fixes the box's width (the pursuit's, research
   * R2); `entering` starts its 200 ms fade-in; `centred` puts the text in the middle of that box
   * ("You got away!", #211).
   */
  set(
    text: string,
    layout: (width: number) => Rect,
    quiet?: boolean,
    width?: number | null,
    entering?: boolean,
    centred?: boolean,
  ): void;
  /** The second place's notice: hidden with '' or where `layout` finds no clear place (null). */
  setSecond(text: string, layout: (width: number) => Rect | null, quiet: boolean): void;
  /** The width the main box takes for `text` in the notice's own style, CSS px. */
  measure(text: string): number;
  /** The text, its size and its box as drawn, or null when hidden. */
  view(): NoticeView | null;
  secondView(): NoticeView | null;
}

function notice(root: HTMLElement): HTMLDivElement {
  const element = document.createElement('div');
  element.className = 'fine-notice';
  element.hidden = true;
  element.style.height = `${FINE_HEIGHT_PX}px`;
  element.style.fontSize = `${FINE_FONT_PX}px`;
  root.append(element);
  return element;
}

function viewOf(element: HTMLElement, px: number): NoticeView | null {
  if (element.hidden) return null;
  const { x, y, width, height } = element.getBoundingClientRect();
  return {
    text: element.textContent ?? '',
    rect: { x, y, width, height },
    px,
    opacity: Number(getComputedStyle(element).opacity),
    entering: element.classList.contains('is-entering'),
  };
}

function write(element: HTMLElement, text: string, quiet: boolean): number {
  if (element.textContent !== text) element.textContent = text;
  element.classList.toggle('is-quiet', quiet);
  const px = quiet ? OK_FONT_PX : FINE_FONT_PX;
  element.style.fontSize = `${px}px`;
  return px;
}

export function createFineDom(root: HTMLElement): FineDom {
  const element = notice(root);
  const second = notice(root);
  const ruler = notice(root);
  ruler.style.visibility = 'hidden';
  const widths = new Map<string, number>();

  let px = FINE_FONT_PX;
  let secondPx = FINE_FONT_PX;

  return {
    set(text, layout, quiet = false, width = null, entering = false, centred = false) {
      element.hidden = text === '';
      if (text === '') {
        element.classList.remove('is-entering');
        return;
      }
      px = write(element, text, quiet);
      element.style.width = width === null ? '' : `${width}px`;
      element.style.justifyContent = centred ? 'center' : '';
      // Restarted only on the first frame of a pursuit: a class taken off and put back.
      if (entering) {
        element.classList.remove('is-entering');
        void element.offsetWidth;
        element.classList.add('is-entering');
      }
      const { x, y } = layout(width ?? Math.ceil(element.getBoundingClientRect().width));
      element.style.left = `${x}px`;
      element.style.top = `${y}px`;
    },
    setSecond(text, layout, quiet) {
      if (text === '') {
        second.hidden = true;
        return;
      }
      second.hidden = false;
      secondPx = write(second, text, quiet);
      const place = layout(Math.ceil(second.getBoundingClientRect().width));
      if (place === null) {
        second.hidden = true;
        return;
      }
      second.style.left = `${place.x}px`;
      second.style.top = `${place.y}px`;
    },
    measure(text) {
      const known = widths.get(text);
      if (known !== undefined) return known;
      ruler.hidden = false;
      write(ruler, text, false);
      const width = Math.ceil(ruler.getBoundingClientRect().width);
      ruler.hidden = true;
      // A font still loading measures with the fallback: kept only once the page's fonts are in.
      if (document.fonts?.status === 'loaded') widths.set(text, width);
      return width;
    },
    view: () => viewOf(element, px),
    secondView: () => viewOf(second, secondPx),
  };
}
