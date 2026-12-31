/**
 * The tips of a first race (spec 049 FR-003, FR-004, research R11; replacing spec 007's two timed
 * tips): steer, brake, nitro and, online, the quick messages, one at a time, each until it is done,
 * then a check for 30 ticks. A page-level state stepped once per tick of the player's own race,
 * beside the race and never in it; the done list lives in the page and is never saved. Pure:
 * `tips-dom.ts` draws them and `start-layout.ts` places them.
 */
import { COUNT_TICKS } from '../core/count';
import { hasControl } from '../core/crash';
import { nitroUnderWay } from '../core/nitro';
import type { InputCommand, RaceState } from '../core/race';
import { ROAD_LAYOUT, startCarPlace } from '../core/road';
import { trafficBetween, vehicleOffset } from '../core/traffic';
import type { BrakeSide } from './settings';
import { TEXT, type Language } from './text';

export type TipId = 'steer' | 'brake' | 'nitro' | 'quick';

/** The tip on screen: since which tick, the tick its check began (null before), the brake tip's lane. */
export interface ShownTip {
  readonly id: TipId;
  readonly since: number;
  readonly checkFrom: number | null;
  /** The lane the car was in when the tip showed (the brake tip is done by leaving it). */
  readonly lane: number;
}

export interface TipsState {
  /** The page's tips done, in the order done; never saved. */
  readonly done: readonly TipId[];
  readonly shown: ShownTip | null;
  /** A nitro or quick messages tip that stepped back for the brake tip. */
  readonly stepped: 'nitro' | 'quick' | null;
  /** Ticks the quick messages tip has been on screen (it goes at `QUICK_TIP_TICKS`). */
  readonly quickTicks: number;
  /** The lane the race started in. */
  readonly startLane: number;
  /** A steering command (steer not 0, by key or joystick) was given in this race. */
  readonly steered: boolean;
}

export interface TipInputs {
  /** No saved best when the race was created. */
  readonly due: boolean;
  readonly online: boolean;
  readonly watching: boolean;
  /** A quick message was sent from this page (the lobby included). */
  readonly quickSent: boolean;
}

const CAR = startCarPlace(ROAD_LAYOUT);
const CAR_LENGTH_M = CAR.length;
const CAR_WIDTH_M = CAR.width;

/** The check's ticks after a tip is done. */
export const CHECK_TICKS = 30;
/** The brake tip's closing time, ticks (2 s). */
export const BRAKE_TIP_TICKS = 120;
/** The overtakes made in the race before the nitro tip (counted from spec 005's passes). */
export const NITRO_TIP_OVERTAKES = 5;
/** The quick messages tip's ticks on screen (8 s), message or not. */
export const QUICK_TIP_TICKS = 480;
/** How far ahead the brake tip looks, metres. */
export const BRAKE_LOOK_AHEAD = 80;

/** The lane whose centre is nearest `offset` (0 the leftmost). */
export function laneOf(offset: number): number {
  const { laneCount, laneWidth } = ROAD_LAYOUT;
  const lane = Math.round((laneCount - 1) / 2 - offset / laneWidth);
  return Math.min(laneCount - 1, Math.max(0, lane));
}

/** The tips at a race's start: the page's done list carried over, nothing shown. */
export function createTips(done: readonly TipId[], race: RaceState): TipsState {
  return {
    done,
    shown: null,
    stepped: null,
    quickTicks: 0,
    startLane: laneOf(race.car.offset),
    steered: false,
  };
}

const isDone = (tips: TipsState, id: TipId): boolean => tips.done.includes(id);

/**
 * The player's own pursuit is under way (ticks `start` to `end − 1` of a race still on): the nitro
 * and quick messages tips are not due then (spec 050 FR-002, refining spec 049 FR-003 and FR-004).
 */
export function pursuing(race: RaceState): boolean {
  const pursuit = race.police.pursuit;
  return (
    race.result === null &&
    pursuit !== null &&
    race.tick >= pursuit.start &&
    race.tick < pursuit.end
  );
}

/**
 * True when a vehicle ahead whose footprint overlaps the car's across, slower than the car, would be
 * reached within `BRAKE_TIP_TICKS` at the present closing speed (bumper gap ÷ closing speed).
 */
export function closing(race: RaceState): boolean {
  if (race.traffic === null) return false;
  const { car } = race;
  const nose = car.distance + CAR_LENGTH_M / 2;
  const vehicles = trafficBetween(race.traffic, race.tick, car.distance, nose + BRAKE_LOOK_AHEAD);
  const out = race.police.outOfRace;
  return vehicles.some((v) => {
    if (out.includes(v.id)) return false;
    const gap = v.place - v.length / 2 - nose;
    if (gap < 0) return false;
    if (Math.abs(car.offset - vehicleOffset(v)) >= (CAR_WIDTH_M + v.width) / 2) return false;
    const closingSpeed = car.speed - v.speed;
    return closingSpeed > 0 && (gap / closingSpeed) * 60 < BRAKE_TIP_TICKS;
  });
}

/**
 * The tips after a tick of the player's own race, from the states before and after it and the
 * command given (data-model.md, Tips: the actions first, then the checks, then what shows).
 */
export function stepTips(
  tips: TipsState,
  before: RaceState,
  after: RaceState,
  command: InputCommand,
  inputs: TipInputs,
): TipsState {
  const tick = after.tick;
  if (!inputs.due || inputs.watching) return tips.shown === null ? tips : { ...tips, shown: null };
  let { done, shown, stepped, quickTicks } = tips;
  const add = (id: TipId) => {
    if (!done.includes(id)) done = [...done, id];
  };
  const lane = laneOf(after.car.offset);
  // The player steered in this race: the curve alone carries an untouched car into another lane.
  const steered = tips.steered || command.steer !== 0;

  // 1. The actions, also before a tip is due (a tip whose action came first never shows).
  // Steering: a steering command given and the car nearest another lane, in either order.
  if (steered && lane !== tips.startLane) add('steer');
  if (command.brake) add('brake');
  if (shown?.id === 'brake' && shown.checkFrom === null && lane !== shown.lane) add('brake');
  const started =
    after.nitro !== null && after.nitro.start === tick && before.nitro?.start !== tick;
  if (started) add('nitro');
  if (inputs.quickSent) add('quick');

  // The race's end clears the screen.
  if (after.result !== null) {
    return { ...tips, done, shown: null, stepped: null, quickTicks, steered };
  }

  // A pursuit drops a nitro or quick messages tip on screen at once, with no check; it is due again
  // from the pursuit's end by its own rule (spec 050 FR-002). Before the control rule: a pursuit
  // starts on a crash tick, which also takes control away.
  const chased = pursuing(after);
  if (chased && shown !== null && shown.checkFrom === null) {
    if (shown.id === 'nitro' || shown.id === 'quick') shown = null;
  }
  const control = hasControl(after.crash, tick);
  // The quick messages tip goes after its ticks on screen, without a check (nothing was done).
  if (shown?.id === 'quick' && shown.checkFrom === null && control && !done.includes('quick')) {
    quickTicks += 1;
    if (quickTicks >= QUICK_TIP_TICKS) {
      add('quick');
      shown = null;
    }
  }
  // 2. A tip done goes to its check; a check over frees the screen.
  if (shown !== null && shown.checkFrom === null && done.includes(shown.id)) {
    shown = { ...shown, checkFrom: tick };
  }
  if (shown !== null && shown.checkFrom !== null && tick - shown.checkFrom >= CHECK_TICKS) {
    shown = null;
  }
  if (stepped !== null && done.includes(stepped)) stepped = null;

  // 3. With no control nothing new shows; the tip on screen is kept and shows again with control.
  if (!control) return { ...tips, done, shown, stepped, quickTicks, steered };
  const state = { ...tips, done, steered };

  // 4. The brake tip first: over a nitro or quick messages tip (or its check), never over steering.
  const brakeMay =
    !isDone(state, 'brake') &&
    isDone(state, 'steer') &&
    (shown === null || shown.id === 'nitro' || shown.id === 'quick');
  if (brakeMay && closing(after)) {
    if (shown !== null && shown.checkFrom === null && shown.id !== 'brake') {
      stepped = shown.id as 'nitro' | 'quick';
    }
    shown = { id: 'brake', since: tick, checkFrom: null, lane };
    return { ...tips, done, shown, stepped, quickTicks, steered };
  }

  // 5. Else, on a free screen: steering, a tip stepped back, the nitro, the quick messages.
  if (shown === null) {
    const next = nextTip(state, after, inputs, chased ? null : stepped, chased);
    if (next !== null) {
      if (next === stepped) stepped = null;
      shown = { id: next, since: tick, checkFrom: null, lane };
    }
  }
  return { ...tips, done, shown, stepped, quickTicks, steered };
}

function nextTip(
  tips: TipsState,
  race: RaceState,
  inputs: TipInputs,
  stepped: 'nitro' | 'quick' | null,
  chased = false,
): TipId | null {
  if (!isDone(tips, 'steer')) return 'steer';
  if (chased) return null;
  if (stepped !== null) return stepped;
  const nitro = race.nitro;
  if (
    !isDone(tips, 'nitro') &&
    race.tick >= COUNT_TICKS &&
    race.overtakes.passes >= NITRO_TIP_OVERTAKES &&
    nitro !== null &&
    nitro.count >= 1 &&
    !nitroUnderWay(nitro, race.tick)
  ) {
    return 'nitro';
  }
  if (inputs.online && isDone(tips, 'nitro') && !isDone(tips, 'quick')) return 'quick';
  return null;
}

/** The tip to draw: none while a crash takes control away. */
export function tipOnScreen(
  tips: TipsState,
  race: RaceState,
): { readonly id: TipId; readonly check: boolean } | null {
  if (tips.shown === null || race.result !== null) return null;
  if (!hasControl(race.crash, race.tick)) return null;
  return { id: tips.shown.id, check: tips.shown.checkFrom !== null };
}

/** Whether a crash hides the tip on screen now. */
export function hiddenByCrash(tips: TipsState, race: RaceState): boolean {
  return tips.shown !== null && race.result === null && !hasControl(race.crash, race.tick);
}

export type TipForm = 'keys' | 'touch';
export type TipControl = 'joystick' | 'nitro' | 'brake' | 'quick';

/** What a tip shows: its text, the keycaps (keys form) or the control drawn (touch form) and its side. */
export interface TipContent {
  readonly text: string;
  readonly keys: readonly string[];
  readonly control: TipControl | null;
  readonly side: 'left' | 'right' | null;
}

/** A tip's text, keycaps or control, for the player's form, language and brake side. */
export function tipContent(
  id: TipId,
  form: TipForm,
  language: Language,
  brakeSide: BrakeSide,
): TipContent {
  const text = TEXT[language];
  const other = brakeSide === 'left' ? 'right' : 'left';
  if (form === 'keys') {
    switch (id) {
      case 'steer':
        return { text: text.tipSteer, keys: ['←', '→', 'A', 'D'], control: null, side: null };
      case 'brake':
        return { text: text.tipBrake, keys: ['↓', 'S'], control: null, side: null };
      case 'nitro':
        return { text: text.tipNitro, keys: [text.keySpace], control: null, side: null };
      case 'quick':
        return { text: text.tipQuick, keys: ['1', '8'], control: null, side: null };
    }
  }
  switch (id) {
    case 'steer':
      return { text: text.tipSteerTouch, keys: [], control: 'joystick', side: other };
    case 'brake':
      return { text: text.tipBrakeTouch, keys: [], control: 'brake', side: brakeSide };
    case 'nitro':
      return { text: text.tipNitro, keys: [], control: 'nitro', side: brakeSide };
    case 'quick':
      return { text: text.tipQuickTouch, keys: [], control: 'quick', side: null };
  }
}

/**
 * Each tip's widest text in ems of the tips' typeface (Barlow Condensed 600), over both languages,
 * measured with the real typeface ("Teclas 1 a 8: mensagens rápidas" 11.39 em), so the box fits it.
 */
export const TIP_TEXT_EMS: Readonly<Record<TipForm, Readonly<Record<TipId, number>>>> = {
  keys: { steer: 1.95, brake: 2.1, nitro: 7.9, quick: 11.45 },
  touch: { steer: 6.4, brake: 6.3, nitro: 7.9, quick: 6.85 },
};

/**
 * Each tip's text wrapped on two lines (the wider line of the best split, both languages, measured:
 * "mensagens rápidas" 6.92 em), for a screen whose one-line tip finds no place; null for one word.
 */
export const TIP_TWO_LINE_EMS: Readonly<Record<TipForm, Readonly<Record<TipId, number | null>>>> = {
  keys: { steer: null, brake: null, nitro: 4.2, quick: 7.0 },
  touch: { steer: 3.6, brake: 3.65, nitro: 4.2, quick: 4.0 },
};
/** A tip's text line, as a share of its size. */
export const TIP_LINE = 1.2;

/** A keycap's label size as a share of the keycap's height, and its widest label ("Espaço", 2.56 em). */
export const KEY_LABEL_SHARE = 0.5;
const KEY_LABEL_EMS: Readonly<Record<string, number>> = { Space: 2.2, Espaço: 2.6 };

/** A tip box's padding, the gap between its controls and its text, and between keycaps, px. */
export const TIP_PAD_X = 12;
export const TIP_PAD_Y = 6;
export const TIP_GAP = 10;
export const KEY_GAP = 4;

/** The keycap or drawing height for a tip's text size: at least 28 px and 1.4 × the text (FR-003). */
export function capPxFor(textPx: number): number {
  return Math.max(28, Math.ceil(1.4 * textPx));
}

/** A keycap's width at `capPx`: square, or wider for a word. */
export function keyWidth(label: string, capPx: number): number {
  const ems = KEY_LABEL_EMS[label];
  if (ems === undefined) return capPx;
  return Math.max(capPx, Math.ceil(ems * KEY_LABEL_SHARE * capPx + 0.6 * capPx));
}

/** The controls' width at `capPx`: the keycaps in a row, or one drawing as wide as it is high. */
export function controlsWidth(
  content: { readonly keys: readonly string[] },
  capPx: number,
): number {
  if (content.keys.length === 0) return capPx;
  return (
    content.keys.reduce((sum, key) => sum + keyWidth(key, capPx), 0) +
    KEY_GAP * (content.keys.length - 1)
  );
}

/**
 * How a tip is laid out: its text on one line beside the controls, on two lines beside them, or on
 * two lines under them (for the narrowest places).
 */
export type TipShapeForm = 'line' | 'twoLines' | 'stacked';
export const TIP_SHAPES: readonly TipShapeForm[] = ['line', 'twoLines', 'stacked'];

/**
 * A tip's box at the text size `textPx` in `shape`, wide enough for its widest text in either
 * language, with the text's own width; null for a text that does not wrap and a shape that wraps it.
 */
export function tipBox(
  id: TipId,
  form: TipForm,
  content: { readonly keys: readonly string[] },
  textPx: number,
  shape: TipShapeForm = 'line',
): {
  readonly width: number;
  readonly height: number;
  readonly capPx: number;
  readonly textWidth: number;
} | null {
  const lines = shape === 'line' ? 1 : 2;
  const ems = lines === 1 ? TIP_TEXT_EMS[form][id] : TIP_TWO_LINE_EMS[form][id];
  if (ems === null) return null;
  const capPx = capPxFor(textPx);
  const textWidth = Math.ceil(ems * textPx);
  const controls = controlsWidth(content, capPx);
  const textHeight = Math.ceil(lines * TIP_LINE * textPx);
  if (shape === 'stacked') {
    return {
      width: 2 * TIP_PAD_X + Math.max(controls, textWidth),
      height: 2 * TIP_PAD_Y + capPx + KEY_GAP + textHeight,
      capPx,
      textWidth,
    };
  }
  const width = 2 * TIP_PAD_X + controls + TIP_GAP + textWidth;
  return { width, height: Math.max(capPx, textHeight) + 2 * TIP_PAD_Y, capPx, textWidth };
}
