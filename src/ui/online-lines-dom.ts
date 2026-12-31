/**
 * The two lines over an online race (spec 047 FR-005, FR-006): the Still there warning on the
 * player's own page and the line of what the last one racing is missing. Two elements made once that
 * take no pointer; where they go is `online-layout.ts`'s decision (`stillThereLayout`,
 * `missingLineLayout`), worked out again only when what they keep clear of changes. Each fades in over
 * 200 ms (at once with Reduce effects); the line also fades out, the warning goes at once.
 */
import type { LineLayout } from './online-layout';
import type { Rect } from './menu-layout';

/** A line as drawn. */
export interface OnlineLineView {
  readonly text: string;
  readonly rect: Rect;
  readonly px: number;
  readonly lines: 1 | 2;
  readonly opacity: number;
}

export interface OnlineLinesDom {
  /**
   * Shows the warning's `text` where `layout` puts it, or hides it at once with ''. `key` says what
   * the place depends on: `layout` runs again only when it changes.
   */
  setWarning(text: string, key: string, layout: () => LineLayout | null, reduced: boolean): void;
  /** The same for the missing-km line, which also fades out. */
  setLine(text: string, key: string, layout: () => LineLayout | null, reduced: boolean): void;
  /** The warning's place now, to keep the line clear of it, or null. */
  warningRect(): Rect | null;
  view(): { readonly warning: OnlineLineView | null; readonly line: OnlineLineView | null };
}

interface Line {
  readonly element: HTMLElement;
  key: string | null;
  place: LineLayout | null;
  shown: boolean;
}

export function createOnlineLinesDom(root: HTMLElement): OnlineLinesDom {
  const make = (name: string): Line => {
    const element = document.createElement('div');
    element.className = `online-line ${name}`;
    root.append(element);
    return { element, key: null, place: null, shown: false };
  };
  const warning = make('online-warning');
  warning.element.setAttribute('role', 'status');
  warning.element.setAttribute('aria-live', 'polite');
  const line = make('online-missing');

  const set = (
    item: Line,
    text: string,
    key: string,
    layout: () => LineLayout | null,
    reduced: boolean,
    fadeOut: boolean,
  ): void => {
    const { element } = item;
    if (text !== '' && item.key !== key) {
      item.key = key;
      item.place = layout();
    }
    const show = text !== '' && item.place !== null;
    element.classList.toggle('is-instant', reduced || (!show && !fadeOut));
    if (show && item.place) {
      if (element.textContent !== text) element.textContent = text;
      const { rect, fontPx, lines } = item.place;
      element.style.left = `${rect.x}px`;
      element.style.top = `${rect.y}px`;
      element.style.width = `${rect.width}px`;
      element.style.height = `${rect.height}px`;
      element.style.fontSize = `${fontPx}px`;
      element.classList.toggle('is-two-lines', lines === 2);
    }
    if (show !== item.shown) {
      item.shown = show;
      element.classList.toggle('is-shown', show);
    }
  };

  const viewOf = (item: Line): OnlineLineView | null => {
    if (!item.shown || !item.place) return null;
    const { x, y, width, height } = item.element.getBoundingClientRect();
    return {
      text: item.element.textContent ?? '',
      rect: { x, y, width, height },
      px: item.place.fontPx,
      lines: item.place.lines,
      opacity: Number(getComputedStyle(item.element).opacity),
    };
  };

  return {
    setWarning(text, key, layout, reduced) {
      set(warning, text, key, layout, reduced, false);
    },
    setLine(text, key, layout, reduced) {
      set(line, text, key, layout, reduced, true);
    },
    warningRect() {
      return warning.shown && warning.place ? warning.place.rect : null;
    },
    view() {
      return { warning: viewOf(warning), line: viewOf(line) };
    },
  };
}
