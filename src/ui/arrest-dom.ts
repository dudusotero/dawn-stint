/**
 * The arrest scene's caption (spec 028 FR-005): one element created once, as wide as its text, that
 * takes no pointer, faded by opacity. Where it goes is `arrest-layout.ts`'s decision.
 */
import { CAPTION_HEIGHT_PX, CAPTION_PX } from './arrest-layout';
import type { Rect } from './menu-layout';

export interface ArrestDom {
  /** Shows `text` at `opacity` at the place `layout` gives for its width, or hides it with ''. */
  set(text: string, opacity: number, layout: (width: number) => Rect): void;
  /** The text, its box and opacity as drawn, or null when hidden. */
  view(): { readonly text: string; readonly rect: Rect; readonly opacity: number } | null;
}

export function createArrestDom(root: HTMLElement): ArrestDom {
  const element = document.createElement('div');
  element.className = 'arrest-caption';
  element.hidden = true;
  element.style.height = `${CAPTION_HEIGHT_PX}px`;
  element.style.fontSize = `${CAPTION_PX}px`;
  root.append(element);
  let shown = 0;

  return {
    set(text, opacity, layout) {
      element.hidden = text === '';
      if (text === '') return;
      if (element.textContent !== text) element.textContent = text;
      shown = opacity;
      element.style.opacity = String(opacity);
      const { x, y } = layout(Math.ceil(element.getBoundingClientRect().width));
      element.style.left = `${x}px`;
      element.style.top = `${y}px`;
    },
    view() {
      if (element.hidden) return null;
      const { x, y, width, height } = element.getBoundingClientRect();
      return { text: element.textContent ?? '', rect: { x, y, width, height }, opacity: shown };
    },
  };
}
