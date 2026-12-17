/**
 * The result screen's texts (spec 007 FR-005, research R7): the heading, the days completed, the
 * distance, the total overtakes, the best result and the new-best mark, in one panel created once
 * and placed at `menuLayout('result', …).panel`. The buttons are the menu's (`menu-dom.ts`). It
 * holds no rule: `main.ts` gives it the texts from `resultRows`.
 */
import type { ResultRow } from './format';
import type { Rect } from './menu-layout';

export interface ResultContent {
  readonly heading: string;
  readonly rows: readonly ResultRow[];
  /** 'New best!' when this race set the best, else ''. */
  readonly newBest: string;
}

export interface ResultView extends ResultContent {
  readonly rect: { left: number; top: number; right: number; bottom: number };
}

export interface ResultDom {
  show(on: boolean): void;
  /** Places the panel at `panel` with its rows at `textPx` (the heading 1.5 times that). */
  layout(panel: Rect, textPx: number): void;
  set(content: ResultContent): void;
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
  box.append(heading, list, mark);
  element.append(box);
  root.append(element);
  let content: ResultContent = { heading: '', rows: [], newBest: '' };

  return {
    show(on) {
      element.hidden = !on;
    },
    layout(panel, textPx) {
      const style = element.style;
      style.left = `${panel.x}px`;
      style.top = `${panel.y}px`;
      style.width = `${panel.width}px`;
      style.height = `${panel.height}px`;
      style.setProperty('--result-px', `${textPx}px`);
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
