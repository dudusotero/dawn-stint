/**
 * The line of an achievement's notice in a panel, the result's or the standings' (spec 021 FR-006),
 * where the trophy line was. Once used it keeps its height until the panel goes, so the panel does
 * not jump as notices come and go.
 */
import type { Rect } from './menu-layout';
import { createTrophyMark } from './trophy';

export interface AwardLine {
  readonly element: HTMLElement;
  /** Shows `text`, or nothing with ''. */
  set(text: string): void;
  /** Gives the line's height back, for a panel that opens or closes. */
  reset(): void;
  /** As drawn, or null when nothing shows. */
  rect(): Rect | null;
}

export function createAwardLine(): AwardLine {
  const element = document.createElement('div');
  element.className = 'result-award';
  element.hidden = true;
  const name = document.createElement('span');
  element.append(createTrophyMark('trophy-mark'), name);
  return {
    element,
    set(text) {
      if (text === name.textContent) return;
      name.textContent = text;
      if (text !== '') element.hidden = false;
      element.style.visibility = text === '' ? 'hidden' : '';
    },
    reset() {
      name.textContent = '';
      element.hidden = true;
    },
    rect() {
      if (element.hidden || name.textContent === '') return null;
      const { x, y, width, height } = element.getBoundingClientRect();
      return { x, y, width, height };
    },
  };
}
