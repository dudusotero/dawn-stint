/**
 * The rolling start's count and the day's goal (spec 049 FR-002, research R8): two elements made
 * once, taking no pointer, in the online countdown's look (Barlow Condensed 800 italic, the warm
 * colour, the dark shadow). Placed by `start-layout.ts`, timed by `count.ts`; the goal moves and
 * shrinks into the scoreboard's number by a transform. Texts are written only when they change.
 */
import type { CountMark } from './count';
import type { Rect } from './menu-layout';

export interface CountDomView {
  readonly mark: CountMark | null;
  readonly text: string | null;
  readonly rect: Rect | null;
  readonly px: number | null;
  readonly opacity: number;
  readonly goal: null | {
    readonly text: string;
    readonly rect: Rect;
    readonly px: number;
    readonly opacity: number;
  };
}

export interface CountShow {
  readonly mark: CountMark | null;
  readonly markText: string;
  readonly opacity: number;
  readonly rect: Rect | null;
  readonly px: number;
  /** The goal, or null once it is gone. */
  readonly goal: null | {
    readonly text: string;
    readonly rect: Rect;
    readonly px: number;
    /** 0 at its place, 1 in the scoreboard's number. */
    readonly share: number;
    /** The scoreboard's number box it shrinks into. */
    readonly into: { left: number; top: number; right: number; bottom: number } | null;
  };
}

export interface CountDom {
  set(show: CountShow | null): void;
  view(): CountDomView | null;
}

function place(element: HTMLElement, rect: Rect, px: number): void {
  const style = element.style;
  style.left = `${rect.x}px`;
  style.top = `${rect.y}px`;
  style.width = `${rect.width}px`;
  style.height = `${rect.height}px`;
  style.fontSize = `${px}px`;
}

export function createCountDom(root: HTMLElement): CountDom {
  const number = document.createElement('div');
  number.className = 'count-number';
  number.hidden = true;
  const goal = document.createElement('div');
  goal.className = 'count-goal';
  goal.setAttribute('aria-live', 'polite');
  goal.hidden = true;
  root.append(number, goal);
  let last: CountShow | null = null;
  let goalOpacity = 0;

  return {
    set(show) {
      last = show;
      const markOn = show !== null && show.mark !== null && show.rect !== null;
      number.hidden = !markOn;
      if (markOn) {
        if (number.textContent !== show.markText) number.textContent = show.markText;
        place(number, show.rect!, show.px);
        number.style.opacity = String(show.opacity);
      }
      const g = show?.goal ?? null;
      goal.hidden = g === null;
      if (g === null) return;
      if (goal.textContent !== g.text) goal.textContent = g.text;
      place(goal, g.rect, g.px);
      goalOpacity = 1 - g.share;
      goal.style.opacity = String(goalOpacity);
      if (g.share <= 0 || g.into === null) {
        goal.style.transform = '';
        return;
      }
      // Toward the scoreboard's number: its centre, scaled to the number's height.
      const fromX = g.rect.x + g.rect.width / 2;
      const fromY = g.rect.y + g.rect.height / 2;
      const toX = (g.into.left + g.into.right) / 2;
      const toY = (g.into.top + g.into.bottom) / 2;
      const scale = Math.min(1, (g.into.bottom - g.into.top) / g.rect.height);
      const s = 1 + (scale - 1) * g.share;
      goal.style.transform = `translate(${(toX - fromX) * g.share}px, ${(toY - fromY) * g.share}px) scale(${s})`;
    },
    view() {
      if (last === null) return null;
      const g = last.goal;
      return {
        mark: last.mark,
        text: last.mark === null ? null : last.markText,
        rect: last.mark === null ? null : last.rect,
        px: last.mark === null ? null : last.px,
        opacity: last.mark === null ? 0 : last.opacity,
        goal: g === null ? null : { text: g.text, rect: g.rect, px: g.px, opacity: goalOpacity },
      };
    },
  };
}
