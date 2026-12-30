/**
 * The word of a close pass at the car (spec 039 FR-004): one element made at load that takes no
 * pointer; its size is measured only when its text changes, and each frame only its place and
 * opacity are written. Where it goes is `close-word-layout.ts`'s decision; how long it shows and its
 * fade follow the drawn race tick (`render/close-look.ts`).
 */
import { WORD_PX } from './close-word-layout';
import type { Rect } from './menu-layout';

export interface CloseWordDom {
  /** The word's size for `text`, measured once per text. */
  size(text: string): { readonly width: number; readonly height: number };
  /** Shows the word at (left, top) with `opacity`, or hides it with null. */
  place(at: { readonly left: number; readonly top: number } | null, opacity: number): void;
  view(): {
    readonly text: string;
    readonly rect: Rect;
    readonly px: number;
    readonly opacity: number;
  } | null;
}

export function createCloseWordDom(root: HTMLElement): CloseWordDom {
  const element = document.createElement('div');
  element.className = 'close-word';
  element.hidden = true;
  element.style.fontSize = `${WORD_PX}px`;
  root.append(element);
  const measured = { text: '', width: 0, height: 0 };
  const drawn = { left: Number.NaN, top: Number.NaN, opacity: -1 };

  return {
    size(text) {
      if (text !== measured.text) {
        element.textContent = text;
        const hidden = element.hidden;
        element.style.visibility = 'hidden';
        element.hidden = false;
        const r = element.getBoundingClientRect();
        element.hidden = hidden;
        element.style.visibility = '';
        measured.text = text;
        measured.width = Math.ceil(r.width);
        measured.height = Math.ceil(r.height);
      }
      return measured;
    },
    place(at, opacity) {
      if (at === null) {
        element.hidden = true;
        return;
      }
      element.hidden = false;
      if (at.left !== drawn.left || at.top !== drawn.top) {
        drawn.left = at.left;
        drawn.top = at.top;
        element.style.transform = `translate(${Math.round(at.left)}px, ${Math.round(at.top)}px)`;
      }
      const o = Math.round(opacity * 100) / 100;
      if (o !== drawn.opacity) {
        drawn.opacity = o;
        element.style.opacity = String(o);
      }
    },
    view() {
      if (element.hidden) return null;
      const { x, y, width, height } = element.getBoundingClientRect();
      return {
        text: element.textContent ?? '',
        rect: { x, y, width, height },
        px: WORD_PX,
        opacity: drawn.opacity,
      };
    },
  };
}
