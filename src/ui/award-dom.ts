/**
 * The notice of an achievement while a race is on screen (spec 021 FR-005): one element created
 * once, as wide as its text, that takes no pointer. Where it goes is `award.ts`'s decision. On the
 * result screen and the standings the notice is in their panels instead.
 */
import { AWARD_FONT_PX, AWARD_HEIGHT_PX } from './award';
import type { Rect } from './menu-layout';
import { createTrophyMark } from './trophy';

export interface AwardDom {
  /** Shows `text` at the place `layout` gives for its width, or hides the notice with ''. */
  set(text: string, layout: (width: number) => Rect): void;
  /** As drawn, or null when hidden. */
  rect(): Rect | null;
}

export function createAwardDom(root: HTMLElement): AwardDom {
  const element = document.createElement('div');
  element.className = 'award';
  element.hidden = true;
  element.style.height = `${AWARD_HEIGHT_PX}px`;
  element.style.fontSize = `${AWARD_FONT_PX}px`;
  const name = document.createElement('span');
  element.append(createTrophyMark('trophy-mark'), name);
  root.append(element);

  return {
    set(text, layout) {
      element.hidden = text === '';
      if (text === '') return;
      if (name.textContent !== text) name.textContent = text;
      const { x, y } = layout(Math.ceil(element.getBoundingClientRect().width));
      element.style.left = `${x}px`;
      element.style.top = `${y}px`;
    },
    rect() {
      if (element.hidden) return null;
      const { x, y, width, height } = element.getBoundingClientRect();
      return { x, y, width, height };
    },
  };
}
