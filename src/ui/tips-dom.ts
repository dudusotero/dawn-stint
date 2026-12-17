/**
 * The tip's DOM adapter (spec 007 FR-004): one element created once, placed by the pure
 * `tipLayout` and written only when its text changes. It takes no pointer, so it never takes input.
 */
import type { TipId, TipLayout } from './tips';

export interface TipView {
  readonly id: TipId;
  readonly text: string;
  readonly rect: { left: number; top: number; right: number; bottom: number };
  readonly fontPx: number;
}

export interface TipsDom {
  /** Shows the tip `id` with `text`, or hides it with null. */
  set(id: TipId | null, text: string): void;
  layout(layout: TipLayout): void;
  view(): TipView | null;
}

export function createTipsDom(root: HTMLElement): TipsDom {
  const element = document.createElement('div');
  element.id = 'tip';
  const text = document.createElement('span');
  element.append(text);
  element.hidden = true;
  root.append(element);
  let shown: TipId | null = null;
  let fontPx = 0;

  return {
    set(id, next) {
      shown = id;
      element.hidden = id === null;
      if (id !== null && text.textContent !== next) text.textContent = next;
    },
    layout(layout) {
      fontPx = layout.fontPx;
      const style = element.style;
      style.left = `${layout.left}px`;
      style.top = `${layout.top}px`;
      style.width = `${layout.width}px`;
      style.fontSize = `${layout.fontPx}px`;
    },
    view() {
      if (shown === null) return null;
      const r = text.getBoundingClientRect();
      return {
        id: shown,
        text: text.textContent ?? '',
        rect: { left: r.left, top: r.top, right: r.right, bottom: r.bottom },
        fontPx,
      };
    },
  };
}
