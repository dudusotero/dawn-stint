/**
 * The result screen's texts (spec 007 FR-005, research R7): the heading, the days completed, the
 * distance, the total overtakes, the best result, the new-best mark and the notice of an achievement
 * (spec 021 FR-006), in one panel created once and placed at `menuLayout('result', …).panel`. The buttons are the menu's (`menu-dom.ts`). It
 * holds no rule: `main.ts` gives it the texts from `resultRows`.
 */
import type { ResultRow } from './format';
import type { Rect } from './menu-layout';
import { createAwardLine } from './award-line';

export interface ResultContent {
  readonly heading: string;
  readonly rows: readonly ResultRow[];
  /** 'New best!' when this race set the best, else ''. */
  readonly newBest: string;
}

type Box = { left: number; top: number; right: number; bottom: number };

export interface ResultView extends ResultContent {
  readonly rect: Box;
}

export interface ResultDom {
  /** Shows or hides the panel; `fade` fades it in over 300 ms (after an arrest scene, spec 028). */
  show(on: boolean, fade?: boolean): void;
  /**
   * Places the panel at `panel` with its rows at `textPx` (the heading 1.5 times that) and `pad` px
   * of padding above and below them (spec 044).
   */
  layout(panel: Rect, textPx: number, pad: number): void;
  set(content: ResultContent): void;
  /** The achievement's notice: its name, or '' for none. */
  setAward(text: string): void;
  /** The notice as drawn, or null. */
  awardRect(): Rect | null;
  view(): ResultView;
}

export function createResultDom(root: HTMLElement): ResultDom {
  const element = document.createElement('div');
  element.id = 'result';
  element.hidden = true;
  const box = document.createElement('div');
  box.className = 'result-box';
  const heading = document.createElement('div');
  heading.className = 'result-heading';
  const list = document.createElement('dl');
  list.className = 'result-rows';
  const mark = document.createElement('div');
  mark.className = 'result-new-best';
  const award = createAwardLine();
  box.append(heading, list, mark, award.element);
  element.append(box);
  root.append(element);
  let content: ResultContent = { heading: '', rows: [], newBest: '' };

  return {
    show(on, fade = false) {
      element.hidden = !on;
      element.classList.toggle('fade-in', on && fade);
      award.reset();
    },
    layout(panel, textPx, pad) {
      const style = element.style;
      style.left = `${panel.x}px`;
      style.top = `${panel.y}px`;
      style.width = `${panel.width}px`;
      style.height = `${panel.height}px`;
      style.setProperty('--result-px', `${textPx}px`);
      box.style.paddingTop = `${pad}px`;
      box.style.paddingBottom = `${pad}px`;
    },
    set(next) {
      content = next;
      heading.textContent = next.heading;
      list.replaceChildren(
        ...next.rows.flatMap((row) => {
          const label = document.createElement('dt');
          label.textContent = row.label;
          const value = document.createElement('dd');
          value.textContent = row.value;
          return [label, value];
        }),
      );
      mark.textContent = next.newBest;
      mark.hidden = next.newBest === '';
    },
    setAward: award.set,
    awardRect: award.rect,
    view() {
      const r = box.getBoundingClientRect();
      return {
        ...content,
        rows: content.rows.map((row) => ({ ...row })),
        rect: { left: r.left, top: r.top, right: r.right, bottom: r.bottom },
      };
    },
  };
}
