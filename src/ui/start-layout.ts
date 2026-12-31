/**
 * Where the rolling start's count, the day's goal and the first race's tips stand (spec 049 FR-008,
 * research R9 and R10): inside the safe area, 4 px clear of each other, the horizon line, the sun's
 * and moon's discs and everything `area.avoid` holds (the road ahead, the car's sweep, the
 * scoreboard, the touch buttons, the notice). Nearest the top centre first, so the sky above the
 * horizon line is taken where it has room and the side of the road where it has not; sizes step down
 * from the class's preferred size to its minimum; where the count, the goal and a tip cannot all be
 * placed, the count and the goal take the place and the tip waits. A tip shown alone (spec 056)
 * keeps 8 px from both sides of the safe area wherever a size or shape allows, stays at its place and
 * size while that place is clear, and when it is taken goes to a place well clear of the sun and the
 * moon, so it moves once rather than 4 px at a time. Pure: CSS px in, rectangles out.
 */
import type { Rect } from './menu-layout';
import { SPOT_CLEAR_PX, clearGroup, clearSpot } from './online-layout';
import type { Disc } from './radar-sign-layout';
import type { Box, Viewport } from './scoreboard-layout';
import { TIP_SHAPES, tipBox, type TipForm, type TipId, type TipShapeForm } from './tips';

export type SizeClass = 'computer' | 'upright' | 'sideways';

/** The size classes (the owner-side correction of 2026-12-31, issue #210): a portrait screen, a landscape one under 500 px high, else a computer. */
export function sizeClass(viewport: Viewport): SizeClass {
  if (viewport.width < viewport.height) return 'upright';
  return viewport.height < 500 ? 'sideways' : 'computer';
}

export interface SizeRange {
  readonly pref: number;
  readonly min: number;
}

/** Font sizes, CSS px: the number, the goal and the tip's text, preferred and least (FR-008). */
export const CLASS_SIZES: Readonly<
  Record<
    SizeClass,
    { readonly number: SizeRange; readonly goal: SizeRange; readonly tip: SizeRange }
  >
> = {
  computer: {
    number: { pref: 144, min: 120 },
    goal: { pref: 60, min: 48 },
    tip: { pref: 30, min: 24 },
  },
  upright: {
    number: { pref: 65, min: 52 },
    goal: { pref: 35, min: 28 },
    tip: { pref: 22, min: 18 },
  },
  sideways: {
    number: { pref: 50, min: 40 },
    goal: { pref: 30, min: 24 },
    tip: { pref: 22, min: 18 },
  },
};

/** The widest mark, "Go!" (1.18 em in Barlow Condensed 800 italic, measured), and the box's padding. */
export const NUMBER_EMS = 1.2;
/** The widest goal of a race's first day, "Dia 1: ultrapasse 150" (7.27 em measured). */
export const GOAL_EMS = 7.3;
/** A display line's height, and the italic's room on each side, as shares of the size. */
export const DISPLAY_LINE = 1.1;
export const DISPLAY_PAD = 0.08;
/**
 * The room preferred over the tip, the count and the goal at the top of the safe area (spec 050's
 * extra task): their search starts this far down and keeps that margin wherever a clear place is
 * at most 16 px under the one found without it (`underTop`), else keeps spec 049's place.
 */
export const TOP_GAP_PX = 8;
/** The room kept beside a tip shown alone, on both sides of the safe area (spec 056 FR-005). */
export const SIDE_GAP_PX = 8;
/**
 * A tip whose place is taken first looks for a place this much clearer of the sun and the moon, px
 * (then half and a quarter of it), so it does not follow them 4 px at a time (spec 056 FR-007).
 */
export const CALM_DISC_PX = 40;

/** The steps from the preferred sizes to the least. */
const SIZE_STEPS = 4;

/** The box a display text of `ems` takes at `px`. */
export function displayBox(ems: number, px: number): { width: number; height: number } {
  return { width: Math.ceil((ems + 2 * DISPLAY_PAD) * px), height: Math.ceil(DISPLAY_LINE * px) };
}

export interface StartArea {
  readonly viewport: Viewport;
  readonly safe: Box;
  readonly horizonY: number;
  /** The sun's and moon's discs that count now (4 px clear of each, as the radar warning keeps). */
  readonly discs: readonly Disc[];
  /** Everything else kept 4 px clear of. */
  readonly avoid: readonly Rect[];
  /**
   * The car's sweep's top: a first search keeps above it (the sky and the sides of the road ahead),
   * so the space round the car stays clear where the screen allows; then the whole safe area.
   */
  readonly upper?: number;
  /**
   * The scoreboard's number, which the goal shrinks into after "Go!" (absent while no board shows).
   * On a computer the number and the goal stand on its side, so the goal's way down to it crosses
   * neither the road ahead nor the car's sweep, and the tip stands alone at the top centre.
   */
  readonly into?: Rect;
}

export interface TipShape {
  readonly id: TipId;
  readonly form: TipForm;
  readonly keys: readonly string[];
}

export interface StartShow {
  /** The count and the goal show (the race's ticks 0 to 239). */
  readonly count: boolean;
  readonly tip: TipShape | null;
}

export interface StartLayout {
  readonly sizeClass: SizeClass;
  readonly count: Rect | null;
  readonly goal: Rect | null;
  readonly tip: Rect | null;
  readonly numberPx: number;
  readonly goalPx: number;
  readonly tipPx: number;
  readonly capPx: number;
  /** The tip's text on one line, or wrapped on two (beside or under its controls) where one finds no place. */
  readonly tipShape: TipShapeForm;
  /** The tip's text box width (the DOM wraps the text inside it). */
  readonly tipTextWidth: number;
  /** No place for the tip beside the count and the goal: it waits (FR-003). */
  readonly tipWaits: boolean;
}

const step = (range: SizeRange, k: number): number =>
  Math.round(range.pref - ((range.pref - range.min) * k) / SIZE_STEPS);

/** The line the horizon draws, kept clear of like any other rectangle. */
const horizonLine = (area: StartArea): Rect => ({
  x: 0,
  y: area.horizonY,
  width: area.viewport.width,
  height: 0,
});

const region = (area: StartArea): Box =>
  area.upper === undefined
    ? area.safe
    : { ...area.safe, bottom: Math.min(area.safe.bottom, area.upper) };

/**
 * Spec 050 R14: a place found in `area`'s region, or the place found with the region's top 8 px
 * lower where that one is at most 16 px lower (the same place, a little down or aside), so what
 * stands at the top keeps `TOP_GAP_PX` under the safe area's top wherever the room allows.
 */
function underTop<T extends { y: number }>(
  area: StartArea,
  find: (region: Box) => T | null,
): T | null {
  const whole = region(area);
  const found = find(whole);
  if (found === null || found.y >= whole.top + TOP_GAP_PX) return found;
  const lower = find({ ...whole, top: whole.top + TOP_GAP_PX });
  return lower !== null && lower.y - found.y <= 2 * TOP_GAP_PX ? lower : found;
}

const centreX = (area: StartArea): number => (area.safe.left + area.safe.right) / 2;

/** The kept place while it is still clear, else null. */
function keptSpot(area: StartArea, avoid: readonly Rect[], keep: Rect): Rect | null {
  return clearSpot(
    { width: keep.width, height: keep.height },
    { left: keep.x, top: keep.y, right: keep.x + keep.width, bottom: keep.y + keep.height },
    avoid,
    { x: keep.x + keep.width / 2, y: keep.y + keep.height / 2 },
    area.discs,
  );
}

/** A tip's box placed nearest `prefer`, or at `keep` while that place is still clear. */
function placeTip(
  area: StartArea,
  avoid: readonly Rect[],
  size: { width: number; height: number },
  prefer: { x: number; y: number },
  keep: Rect | null,
): Rect | null {
  if (keep !== null && keep.width === size.width && keep.height === size.height) {
    const kept = clearSpot(
      size,
      { left: keep.x, top: keep.y, right: keep.x + keep.width, bottom: keep.y + keep.height },
      avoid,
      { x: keep.x + size.width / 2, y: keep.y + size.height / 2 },
      area.discs,
    );
    if (kept !== null) return kept;
  }
  return underTop(area, (r) => clearSpot(size, r, avoid, prefer, area.discs));
}

/**
 * How the number and the goal stand together: the number over the goal, or beside it (left of it),
 * as one group nearest the top centre with the tip nearest under the group (or the three as one
 * column); apart, the number nearest the top centre, the goal under it and the tip under the goal;
 * or the goal first, nearest the top centre, with the number and the tip side by side under it.
 */
type Arrangement =
  'stacked' | 'row' | 'stackedWhole' | 'rowWhole' | 'apart' | 'goalFirst' | 'goalFirstLeft';
const ARRANGEMENTS: readonly Arrangement[] = [
  'stacked',
  'row',
  'stackedWhole',
  'rowWhole',
  'apart',
  'goalFirst',
  'goalFirstLeft',
];

type Size = { readonly width: number; readonly height: number };

const under = (r: Rect) => (size: { width: number; height: number }) => ({
  x: r.x + r.width / 2,
  y: r.y + r.height + SPOT_CLEAR_PX + size.height / 2,
});

/** Parts laid out in a row (top-aligned) or a column (centred), with their group's size. */
function rowOf(sizes: readonly Size[]): { size: Size; parts: Rect[] } {
  let x = 0;
  const parts = sizes.map((size) => {
    const part = { x, y: 0, ...size };
    x += size.width + SPOT_CLEAR_PX;
    return part;
  });
  return {
    size: { width: x - SPOT_CLEAR_PX, height: Math.max(...sizes.map((p) => p.height)) },
    parts,
  };
}

function columnOf(sizes: readonly Size[]): { size: Size; parts: Rect[] } {
  const width = Math.max(...sizes.map((p) => p.width));
  let y = 0;
  const parts = sizes.map((size) => {
    const part = { x: (width - size.width) / 2, y, ...size };
    y += size.height + SPOT_CLEAR_PX;
    return part;
  });
  return { size: { width, height: y - SPOT_CLEAR_PX }, parts };
}

/** A group's parts placed nearest `prefer` (for the group's centre), or null. */
function placeParts(
  area: StartArea,
  group: { size: Size; parts: Rect[] },
  avoid: readonly Rect[],
  prefer: { x: number; y: number },
): Rect[] | null {
  const at = underTop(area, (r) =>
    clearGroup(group.size, group.parts, r, avoid, prefer, area.discs),
  );
  if (at === null) return null;
  return group.parts.map((part) => ({ ...part, x: at.x + part.x, y: at.y + part.y }));
}

/**
 * The number, the goal and the tip (when `tipSize` is given) at their sizes, placed as `arrangement`
 * says, each part 4 px clear of everything; null where it finds no place.
 */
function placeGroup(
  area: StartArea,
  avoid: readonly Rect[],
  arrangement: Arrangement,
  numberPx: number,
  goalPx: number,
  tipSize: Size | null,
): { count: Rect; goal: Rect; tip: Rect | null } | null {
  const n = displayBox(NUMBER_EMS, numberPx);
  const g = displayBox(GOAL_EMS, goalPx);
  const nearTop = (size: Size) => ({
    x: centreX(area),
    y: area.safe.top + TOP_GAP_PX + size.height / 2,
  });
  const withTip = (count: Rect, goal: Rect, tip: Rect | null) =>
    tipSize !== null && tip === null ? null : { count, goal, tip };
  switch (arrangement) {
    case 'stacked':
    case 'row': {
      // The number and the goal as one group, then the tip nearest under it.
      const pair = arrangement === 'stacked' ? columnOf([n, g]) : rowOf([n, g]);
      const placed = placeParts(area, pair, avoid, nearTop(pair.size));
      if (placed === null) return null;
      const [count, goal] = placed as [Rect, Rect];
      const box = { x: Math.min(count.x, goal.x), y: count.y, ...pair.size };
      const tip =
        tipSize === null
          ? null
          : underTop(area, (r) =>
              clearSpot(tipSize, r, [...avoid, count, goal], under(box)(tipSize), area.discs),
            );
      return withTip(count, goal, tip);
    }
    case 'stackedWhole':
    case 'rowWhole': {
      // The number and the goal, then the tip under the pair, as one group.
      const pair = arrangement === 'stackedWhole' ? columnOf([n, g]) : rowOf([n, g]);
      const sizes = tipSize === null ? [pair.size] : [pair.size, tipSize];
      const whole = columnOf(sizes);
      const parts = [
        ...pair.parts.map((p) => ({ ...p, x: p.x + (whole.parts[0] as Rect).x })),
        ...whole.parts.slice(1),
      ];
      const placed = placeParts(area, { size: whole.size, parts }, avoid, nearTop(whole.size));
      if (placed === null) return null;
      return { count: placed[0] as Rect, goal: placed[1] as Rect, tip: placed[2] ?? null };
    }
    case 'apart': {
      const count = underTop(area, (r) => clearSpot(n, r, avoid, nearTop(n), area.discs));
      if (count === null) return null;
      const goal = underTop(area, (r) =>
        clearSpot(g, r, [...avoid, count], under(count)(g), area.discs),
      );
      if (goal === null) return null;
      const tip =
        tipSize === null
          ? null
          : underTop(area, (r) =>
              clearSpot(tipSize, r, [...avoid, count, goal], under(goal)(tipSize), area.discs),
            );
      return withTip(count, goal, tip);
    }
    case 'goalFirst':
    case 'goalFirstLeft': {
      // The goal, then the number and the tip side by side under it.
      const goal = underTop(area, (r) => clearSpot(g, r, avoid, nearTop(g), area.discs));
      if (goal === null) return null;
      const left = arrangement === 'goalFirstLeft' && tipSize !== null;
      const row = rowOf(tipSize === null ? [n] : left ? [tipSize, n] : [n, tipSize]);
      const placed = placeParts(area, row, [...avoid, goal], under(goal)(row.size));
      if (placed === null) return null;
      const [count, tip] = left ? [placed[1], placed[0]] : [placed[0], placed[1]];
      return { count: count as Rect, goal, tip: tip ?? null };
    }
  }
}

/** The ticks the goal's way into the scoreboard is checked at (spec 049's 30-tick shrink). */
const PATH_STEPS = 30;

const touches = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.width + SPOT_CLEAR_PX &&
  b.x < a.x + a.width + SPOT_CLEAR_PX &&
  a.y < b.y + b.height + SPOT_CLEAR_PX &&
  b.y < a.y + a.height + SPOT_CLEAR_PX;

/**
 * The goal's box at `share` of its shrink into `into` (`count-dom.ts`'s transform: its centre moved
 * straight toward the number's, scaled about its centre down to the number's height).
 */
export function goalOnPath(goal: Rect, into: Rect, share: number): Rect {
  const fromX = goal.x + goal.width / 2;
  const fromY = goal.y + goal.height / 2;
  const toX = into.x + into.width / 2;
  const toY = into.y + into.height / 2;
  const scale = Math.min(1, into.height / goal.height);
  const s = 1 + (scale - 1) * share;
  const width = goal.width * s;
  const height = goal.height * s;
  return {
    x: fromX + (toX - fromX) * share - width / 2,
    y: fromY + (toY - fromY) * share - height / 2,
    width,
    height,
  };
}

/** Whether the goal's way into `into` keeps 4 px clear of everything but what holds the number. */
function pathClear(goal: Rect, into: Rect, avoid: readonly Rect[]): boolean {
  const others = avoid.filter((r) => r.height > 0 && !touches(r, into));
  for (let i = 1; i <= PATH_STEPS; i++) {
    const at = goalOnPath(goal, into, i / PATH_STEPS);
    if (others.some((r) => touches(at, r))) return false;
  }
  return true;
}

/**
 * On a computer with the scoreboard shown (the owner-side correction of 2026-12-31, issue #210): the
 * tip alone nearest the top centre, where it stays after the count, and the number over the goal
 * nearest the scoreboard, on its side of the screen, at the largest sizes whose goal goes straight
 * into the board clear of the road ahead and the car's sweep; null where that finds no place.
 */
function besideBoard(
  area: StartArea,
  base: readonly Rect[],
  show: StartShow,
  keepTip: Rect | null,
): StartLayout | null {
  const into = area.into!;
  const tipped =
    show.tip === null ? null : layoutIn(area, { count: false, tip: show.tip }, keepTip);
  if (tipped !== null && (tipped.tip === null || tipped.tipWaits)) return null;
  const avoid = tipped?.tip ? [...base, tipped.tip] : base;
  const sizes = CLASS_SIZES[sizeClass(area.viewport)];
  const boardX = into.x + into.width / 2;
  const left = boardX < area.viewport.width / 2;
  for (let k = 0; k <= SIZE_STEPS; k++) {
    const numberPx = step(sizes.number, k);
    const goalPx = step(sizes.goal, k);
    const pair = columnOf([displayBox(NUMBER_EMS, numberPx), displayBox(GOAL_EMS, goalPx)]);
    const placed = placeParts(area, pair, avoid, {
      x: boardX,
      y: into.y - SPOT_CLEAR_PX - pair.size.height / 2,
    });
    if (placed === null) continue;
    const [count, goal] = placed as [Rect, Rect];
    const middle = goal.x + goal.width / 2;
    if (left ? middle > area.viewport.width / 2 : middle < area.viewport.width / 2) continue;
    if (!pathClear(goal, into, base)) continue;
    const counted = {
      sizeClass: 'computer' as const,
      count,
      goal,
      numberPx,
      goalPx,
      tip: null,
      tipPx: step(sizes.tip, 0),
      capPx: 0,
      tipShape: 'line' as const,
      tipTextWidth: 0,
      tipWaits: false,
    };
    return tipped === null ? counted : { ...tipped, count, goal, numberPx, goalPx };
  }
  return null;
}

/**
 * The count, the goal and the tip for `show`. On a computer with the scoreboard shown, first as
 * `besideBoard` says. While the count shows, the number and the goal go as
 * the first `ARRANGEMENTS` entry that leaves the tip a place too, at the largest sizes that do;
 * after it the tip alone stays at `keepTip` (where it stood, also beside the count) while that is
 * clear and 8 px off the sides, else goes nearest the top centre as spec 056 orders the searches.
 */
function layoutIn(area: StartArea, show: StartShow, keepTip: Rect | null): StartLayout {
  const cls = sizeClass(area.viewport);
  const sizes = CLASS_SIZES[cls];
  const base = [...area.avoid, horizonLine(area)];
  const top = area.safe.top;
  const none = (k: number): StartLayout => ({
    sizeClass: cls,
    count: null,
    goal: null,
    tip: null,
    numberPx: step(sizes.number, k),
    goalPx: step(sizes.goal, k),
    tipPx: step(sizes.tip, k),
    capPx: 0,
    tipShape: 'line',
    tipTextWidth: 0,
    tipWaits: false,
  });
  /** The size steps, on one line first, then wrapped on two beside the controls, then under them. */
  const forms: [number, TipShapeForm][] = [];
  for (const shape of TIP_SHAPES) {
    for (let k = 0; k <= SIZE_STEPS; k++) forms.push([k, shape]);
  }

  if (!show.count) {
    if (show.tip === null) return none(0);
    const at = (
      k: number,
      box: NonNullable<ReturnType<typeof tipBox>>,
      tip: Rect,
      shape: TipShapeForm,
    ): StartLayout => ({
      ...none(k),
      tip,
      tipPx: step(sizes.tip, k),
      capPx: box.capPx,
      tipShape: shape,
      tipTextWidth: box.textWidth,
    });
    const inset = (gap: number): StartArea => ({
      ...area,
      safe: { ...area.safe, left: area.safe.left + gap, right: area.safe.right - gap },
    });
    const boxes = forms.flatMap(([k, shape]) => {
      const box = tipBox(show.tip!.id, show.tip!.form, show.tip!, step(sizes.tip, k), shape);
      return box === null ? [] : [{ k, shape, box }];
    });
    // The tip on screen stays, at its size, while its place is clear and off the sides.
    const off = inset(SIDE_GAP_PX).safe;
    if (keepTip !== null && keepTip.x >= off.left && keepTip.x + keepTip.width <= off.right) {
      const same = boxes.find(
        (b) => b.box.width === keepTip.width && b.box.height === keepTip.height,
      );
      const kept = same && keptSpot(area, base, keepTip);
      if (kept) return at(same.k, same.box, kept, same.shape);
    }
    // Else 8 px off the sides (spec 056 FR-005): first 8 px under the top and well clear of the sun
    // and the moon (40, then 20, then 10 px more), on one line, then wrapped, so the new place lasts
    // as they pass (FR-007); then every size and shape with spec 049's clearance and spec 050's top
    // rule; against a side only where no size or shape finds a place 8 px in. Above the car's sweep
    // a place against a side is never taken: the whole safe area is tried with the 8 px first
    // (`startLayout`).
    const calmLevels = [CALM_DISC_PX, CALM_DISC_PX / 2, CALM_DISC_PX / 4];
    const passes: { gap: number; calm: number; line: boolean | null }[] = [
      ...calmLevels.map((calm) => ({ gap: SIDE_GAP_PX, calm, line: true })),
      ...calmLevels.map((calm) => ({ gap: SIDE_GAP_PX, calm, line: false })),
      { gap: SIDE_GAP_PX, calm: 0, line: null },
    ];
    if (area.upper === undefined) passes.push({ gap: 0, calm: 0, line: null });
    for (const { gap, calm, line } of passes) {
      const { safe } = inset(gap);
      const within = {
        ...area,
        safe: calm > 0 ? { ...safe, top: safe.top + TOP_GAP_PX } : safe,
        discs: area.discs.map((disc) => ({ ...disc, r: disc.r + calm })),
      };
      for (const { k, shape, box } of boxes) {
        if (line !== null && line !== (shape === 'line')) continue;
        const size = { width: box.width, height: box.height };
        const prefer = { x: centreX(area), y: top + TOP_GAP_PX + size.height / 2 };
        const tip = placeTip(within, base, size, prefer, null);
        if (tip !== null) return at(k, box, tip, shape);
      }
    }
    return { ...none(SIZE_STEPS), tipWaits: true };
  }

  if (cls === 'computer' && area.into !== undefined) {
    const beside = besideBoard(area, base, show, keepTip);
    if (beside !== null) return beside;
  }

  let counted: StartLayout | null = null;
  for (const [k, shape] of show.tip === null ? forms.slice(0, SIZE_STEPS + 1) : forms) {
    const numberPx = step(sizes.number, k);
    const goalPx = step(sizes.goal, k);
    const tipPx = step(sizes.tip, k);
    const box =
      show.tip === null ? null : tipBox(show.tip.id, show.tip.form, show.tip, tipPx, shape);
    if (show.tip !== null && box === null) continue;
    for (const arrangement of ARRANGEMENTS) {
      const size = box === null ? null : { width: box.width, height: box.height };
      const group = placeGroup(area, base, arrangement, numberPx, goalPx, size);
      if (group === null) {
        // Where the tip finds no place, the count and the goal alone (the tip waits).
        if (size !== null && counted === null) {
          const alone = placeGroup(area, base, arrangement, numberPx, goalPx, null);
          if (alone !== null)
            counted = {
              ...none(k),
              count: alone.count,
              goal: alone.goal,
              numberPx,
              goalPx,
              tipWaits: true,
            };
        }
        continue;
      }
      const placed: StartLayout = {
        ...none(k),
        count: group.count,
        goal: group.goal,
        numberPx,
        goalPx,
      };
      if (box === null) return placed;
      if (group.tip !== null) {
        return {
          ...placed,
          tip: group.tip,
          tipPx,
          capPx: box.capPx,
          tipShape: shape,
          tipTextWidth: box.textWidth,
        };
      }
    }
  }
  return counted ?? { ...none(SIZE_STEPS), tipWaits: show.tip !== null };
}

/**
 * The count, the goal and the tip for `show` (see `layoutIn`): above the car's sweep where they all
 * fit there, else anywhere in the safe area.
 */
export function startLayout(
  area: StartArea,
  show: StartShow,
  keepTip: Rect | null = null,
): StartLayout {
  if (area.upper !== undefined) {
    const upper = layoutIn(area, show, keepTip);
    const placed =
      (show.count ? upper.count !== null : true) && (show.tip === null || upper.tip !== null);
    if (placed && !upper.tipWaits) return upper;
  }
  return layoutIn({ ...area, upper: undefined }, show, keepTip);
}
