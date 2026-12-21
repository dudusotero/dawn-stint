/**
 * The speed trap's fine notice (spec 026 FR-006): one element created once, as wide as its text,
 * that takes no pointer. Where it goes is `fine-layout.ts`'s decision; how long it shows follows the
 * drawn race tick there.
 */
import { FINE_FONT_PX, FINE_HEIGHT_PX } from './fine-layout';
import type { Rect } from './menu-layout';

export interface FineDom {
  /** Shows `text` at the place `layout` gives for its width, or hides the notice with ''. */
  set(text: string, layout: (width: number) => Rect): void;
  /** The text and its box as drawn, or null when hidden. */
  view(): { readonly text: string; readonly rect: Rect } | null;
}

export function createFineDom(root: HTMLElement): FineDom {
  const element = document.createElement('div');
  element.className = 'fine-notice';
  element.hidden = true;
  element.style.height = `${FINE_HEIGHT_PX}px`;
  element.style.fontSize = `${FINE_FONT_PX}px`;
  root.append(element);

  return {
    set(text, layout) {
      element.hidden = text === '';
      if (text === '') return;
      if (element.textContent !== text) element.textContent = text;
      const { x, y } = layout(Math.ceil(element.getBoundingClientRect().width));
      element.style.left = `${x}px`;
      element.style.top = `${y}px`;
    },
    view() {
      if (element.hidden) return null;
      const { x, y, width, height } = element.getBoundingClientRect();
      return { text: element.textContent ?? '', rect: { x, y, width, height } };
    },
  };
}
