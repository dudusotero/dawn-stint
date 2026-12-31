/**
 * The result screen's texts (spec 007 FR-005, research R7): the heading, why the race ended and one
 * tip (spec 050 FR-003, FR-004), the days completed, the distance, the total overtakes, the best
 * result, the new-best mark and the notice of an achievement (spec 021 FR-006), in one panel created
 * once and placed at `menuLayout('result', …).panel`; on the lowest screens the reason and the tip
 * stand in a second box at its `side`. The buttons are the menu's (`menu-dom.ts`). It holds no rule:
 * `main.ts` gives it the texts from `resultRows` and `end-reason.ts`.
 */
import type { ResultRow } from './format';
import { resultSide, type Rect } from './menu-layout';
import { createAwardLine } from './award-line';

export interface ResultContent {
  readonly heading: string;
  /** Why the race ended, or '' (a race given up never shows one). */
  readonly reason: string;
  /** The tip, or '' when none applies. */
  readonly tip: string;
  readonly rows: readonly ResultRow[];
  /** 'New best!' when this race beat a best, else ''. */
  readonly newBest: string;
}

type Box = { left: number; top: number; right: number; bottom: number };

export interface ResultView extends ResultContent {
  readonly rect: Box;
  readonly reasonRect: Rect | null;
  /** The tip as drawn, null when none or left out. */
  readonly tipRect: Rect | null;
  /** A tip applies but had no room beside the rows (the lowest screens). */
  readonly tipLeftOut: boolean;
  readonly form: 'stacked' | 'side';
}

export interface ResultDom {
  /** Shows or hides the panel; `fade` fades it in over 300 ms (after an arrest scene, spec 028). */
  show(on: boolean, fade?: boolean): void;
  /**
   * Places the panel at `panel` with its rows at `textPx` (the heading 1.5 times that) and `pad` px
   * of padding above and below them (spec 044); with `side`, the reason and the tip there.
   */
  layout(panel: Rect, textPx: number, pad: number, side?: Rect): void;
  set(content: ResultContent): void;
  /** The achievement's notice: its name, or '' for none. */
  setAward(text: string): void;
  /** Fades the panel out over 300 ms, then hides it: the invite's crossfade (spec 051 R3). */
  fadeOut(): void;
  /**
   * A status line in the achievement's place: "Cannot reach the room, trying again…" while an
   * invite's room cannot be made (spec 051 FR-003), or '' for none.
   */
  setStatus(text: string): void;
  /** The notice as drawn, or null. */
  awardRect(): Rect | null;
  view(): ResultView;
}

const rectOf = (node: HTMLElement): Rect | null => {
  if (node.hidden) return null;
  const { x, y, width, height } = node.getBoundingClientRect();
  return { x, y, width, height };
};

export function createResultDom(root: HTMLElement): ResultDom {
  const element = document.createElement('div');
  element.id = 'result';
  element.hidden = true;
  const box = document.createElement('div');
  box.className = 'result-box';
  const heading = document.createElement('div');
  heading.className = 'result-heading';
  const reason = document.createElement('div');
  reason.className = 'result-reason';
  const tip = document.createElement('div');
  tip.className = 'result-tip';
  const list = document.createElement('dl');
  list.className = 'result-rows';
  const mark = document.createElement('div');
  mark.className = 'result-new-best';
  const award = createAwardLine();
  const status = document.createElement('div');
  status.className = 'result-status';
  status.setAttribute('role', 'status');
  status.hidden = true;
  box.append(heading, reason, tip, list, mark, award.element, status);
  let fading: ReturnType<typeof setTimeout> | null = null;
  element.append(box);
  // The column beside the rows on the lowest screens (spec 050 FR-004).
  const sideElement = document.createElement('div');
  sideElement.id = 'result-side';
  sideElement.className = 'result-side';
  sideElement.hidden = true;
  const sideBox = document.createElement('div');
  sideBox.className = 'result-box';
  sideElement.append(sideBox);
  root.append(element, sideElement);
  let content: ResultContent = { heading: '', reason: '', tip: '', rows: [], newBest: '' };
  let side: Rect | null = null;
  let pad = 12;
  let textPx = 16;
  let tipLeftOut = false;

  /** The reason and the tip in the panel or beside it, and whether the tip has room. */
  function apply(): void {
    tipLeftOut = false;
    if (side === null) {
      box.insertBefore(reason, list);
      box.insertBefore(tip, list);
      reason.style.fontSize = '';
      tip.style.fontSize = '';
      tip.hidden = content.tip === '';
    } else {
      sideBox.append(reason, tip);
      const fit = resultSide(side, pad, textPx, content.reason, content.tip);
      reason.style.fontSize = `${fit.px}px`;
      tip.style.fontSize = `${fit.px}px`;
      tip.hidden = !fit.tipShown;
      tipLeftOut = content.tip !== '' && !fit.tipShown;
    }
    reason.hidden = content.reason === '';
    sideElement.hidden = element.hidden || side === null;
  }

  return {
    show(on, fade = false) {
      if (fading !== null) clearTimeout(fading);
      fading = null;
      element.classList.remove('fade-out');
      sideElement.classList.remove('fade-out');
      element.hidden = !on;
      element.classList.toggle('fade-in', on && fade);
      sideElement.classList.toggle('fade-in', on && fade);
      sideElement.hidden = !on || side === null;
      award.reset();
    },
    layout(panel, px, padding, at) {
      const style = element.style;
      style.left = `${panel.x}px`;
      style.top = `${panel.y}px`;
      style.width = `${panel.width}px`;
      style.height = `${panel.height}px`;
      style.setProperty('--result-px', `${px}px`);
      box.style.paddingTop = `${padding}px`;
      box.style.paddingBottom = `${padding}px`;
      side = at ?? null;
      pad = padding;
      textPx = px;
      if (side !== null) {
        const s = sideElement.style;
        s.left = `${side.x}px`;
        s.top = `${side.y}px`;
        s.width = `${side.width}px`;
        s.height = `${side.height}px`;
        s.setProperty('--result-px', `${px}px`);
        sideBox.style.paddingTop = `${padding}px`;
        sideBox.style.paddingBottom = `${padding}px`;
      }
      apply();
    },
    set(next) {
      content = next;
      heading.textContent = next.heading;
      reason.textContent = next.reason;
      tip.textContent = next.tip;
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
      apply();
    },
    setAward: (text) => award.set(status.hidden ? text : ''),
    fadeOut() {
      if (element.hidden || fading !== null) return;
      element.classList.add('fade-out');
      sideElement.classList.add('fade-out');
      fading = setTimeout(() => {
        fading = null;
        element.classList.remove('fade-out');
        sideElement.classList.remove('fade-out');
        element.hidden = true;
        sideElement.hidden = true;
      }, 300);
    },
    setStatus(text) {
      if (status.textContent !== text) status.textContent = text;
      status.hidden = text === '';
      if (text !== '') award.set('');
    },
    awardRect: award.rect,
    view() {
      const r = box.getBoundingClientRect();
      return {
        ...content,
        rows: content.rows.map((row) => ({ ...row })),
        rect: { left: r.left, top: r.top, right: r.right, bottom: r.bottom },
        reasonRect: element.hidden ? null : rectOf(reason),
        tipRect: element.hidden ? null : rectOf(tip),
        tipLeftOut,
        form: side === null ? 'stacked' : 'side',
      };
    },
  };
}
