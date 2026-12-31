/**
 * The numbers the player reads, as text in the player's language (spec 007 FR-003, FR-005, FR-006):
 * the speedometer, the distance in km, the days, the scoreboard's lines, the result's rows and the
 * title screen's best result. Pure: the DOM adapters only write what these give.
 */
import { DAY_TICKS, timeOfDay } from '../core/day-clock';
import type { DayState } from '../core/days';
import type { NitroState } from '../core/nitro';
import type { CloseState } from '../core/close-passes';
import {
  closeFillTick,
  closeMarksView,
  createCloseMarksView,
  createTanksView,
  rewardFillTick,
  tanksView,
  type CloseMarksView,
  type TanksView,
} from './nitro-tanks';
import { SPEEDOMETER_FACTOR, speedShown, type PoliceState } from '../core/police';
import { warningSeconds } from '../core/idle';
import type { MissingLine } from '../net/closing';
import { shownNickname } from '../net/nickname';
import type { QuickId, Said } from '../net/quick';
import {
  dayOut,
  daysOf,
  raceOutcome,
  rowOrder,
  type Mark,
  winnerOf,
  type End,
  type Entry,
} from '../net/standings';
import { QUICK_TEXT, TEXT, type Language } from './text';

/** The speedometer reads the car's speed in metres per second times this: 200 km/h at 40 m/s. */
export { SPEEDOMETER_FACTOR };
/** Metres of road per km on screen: the distance the speedometer's reading gives over time. */
export const METRES_PER_KM = 720;

/** The speedometer's whole number. */
export function speedKmh(speed: number): number {
  return speedShown(speed);
}

/** The km on screen, rounded down to a tenth, with a decimal point (en) or comma (pt), and "km". */
export function distanceText(distance: number, language: Language): string {
  const tenths = Math.floor(Math.max(0, distance) / (METRES_PER_KM / 10));
  const mark = language === 'pt' ? ',' : '.';
  const value = `${Math.floor(tenths / 10)}${mark}${tenths % 10}`;
  return TEXT[language].km.replace('{value}', value);
}

/** "1 day", "2 days" / "1 dia", "2 dias". */
export function daysText(days: number, language: Language): string {
  const text = TEXT[language];
  return days === 1 ? text.oneDay : text.manyDays.replace('{n}', String(days));
}

/** What a best result shows: its days and its distance. */
export function bestValue(best: { days: number; distance: number }, language: Language): string {
  return `${daysText(best.days, language)} · ${distanceText(best.distance, language)}`;
}

/** The title screen's line: "Best: 2 days · 18.4 km". */
export function bestLine(best: { days: number; distance: number }, language: Language): string {
  return TEXT[language].bestLine
    .replace('{days}', daysText(best.days, language))
    .replace('{km}', distanceText(best.distance, language));
}

export interface ScoreboardTexts {
  /** "Day 2". */
  readonly day: string;
  /**
   * "Overtakes left"; on a met day of the own race "Target met" (spec 041 FR-003); '' on a met day
   * of a watched race.
   */
  readonly label: string;
  /**
   * The overtakes left (during the sunrise count-down, the number running down, spec 041 FR-004);
   * on a met day "+{surplus}" in the own race, "Target met" in a watched one.
   */
  readonly text: string;
  readonly met: boolean;
  /** The two small lines beside the number ("for" / "tomorrow"), '' when none (spec 041 FR-003). */
  readonly besideTop: string;
  readonly besideBottom: string;
  /**
   * "− 22" beside the number during the sunrise count-down, else '' (spec 041 FR-004): the part not
   * yet run down, so the number less the discount is the overtakes left at every tick.
   */
  readonly discount: string;
  /** The sunrise count-down: its race ticks left, the new target and the overtakes left at the sunrise. */
  readonly countdown: {
    readonly ticksLeft: number;
    readonly from: number;
    readonly to: number;
  } | null;
  /** "200 km/h". */
  readonly speed: string;
  /** "12.3 km". */
  readonly distance: string;
  /** The share of the day passed, from the race's tick (the rules' day, as the sky's). */
  readonly progress: number;
  /** The tanks' accessible text (spec 035 FR-005): "Nitro 1 of 2, 2.4 s left"; '' with no tanks. */
  readonly nitro: string;
  /** The nitro tanks as drawn (spec 035 FR-001), or null where no nitro shows. */
  readonly tanks: TanksView | null;
  /** "FULL" / "CHEIO" beside the tanks while 2 are kept (spec 035 FR-002), else ''. */
  readonly nitroFull: string;
  /** The word "FULL" / "CHEIO" in the player's language, which sizes the slot it shares with the marks. */
  readonly fullWord: string;
  /** The five close-pass marks (spec 039 FR-003), or null where no tanks show. */
  readonly marks: CloseMarksView | null;
}

/** The sunrise count-down's race ticks: about 1 s (spec 041 FR-004). */
export const COUNTDOWN_TICKS = 60;

/**
 * The sunrise count-down of `day` at `tick` (spec 041 FR-004), or null outside its 60 ticks or on a
 * day that carried nothing: the discount taken off (`target − left` at the sunrise) and the part of
 * it not yet run down, evenly in whole steps.
 */
export function sunriseCountdown(
  day: DayState,
  tick: number,
): { target: number; taken: number; remaining: number; elapsed: number } | null {
  if (day.carried <= 0) return null;
  const elapsed = tick - (day.number - 1) * DAY_TICKS;
  if (elapsed < 0 || elapsed >= COUNTDOWN_TICKS) return null;
  const taken = Math.min(day.carried, day.target - 1);
  if (taken <= 0) return null;
  const remaining = taken - Math.floor((taken * elapsed) / COUNTDOWN_TICKS);
  return { target: day.target, taken, remaining, elapsed };
}

/** The scoreboard's lines for a race state. */
export function scoreboardTexts(
  race: {
    readonly seed?: number;
    readonly tick: number;
    readonly car: { readonly speed: number; readonly distance: number };
    readonly day: DayState | null;
    readonly traffic?: unknown;
    readonly result?: unknown;
    readonly nitro?: NitroState | null;
    readonly police?: Pick<PoliceState, 'stretch' | 'lastPass'>;
    readonly close?: CloseState | null;
  },
  language: Language,
  /** False while another player's race is watched: the tanks are the driver's own. */
  own = true,
  /** The tick of the last full pass (spec 035 FR-003), or null. */
  lastPass: number | null = null,
  /** Reduce effects: a still highlight in place of the blink (spec 035 FR-004). */
  reduced = false,
  /** The tanks' view, written in place (made once by the caller; FR-008). */
  tanksOut: TanksView = createTanksView(),
  /** The marks' view, written in place (made once by the caller). */
  marksOut: CloseMarksView = createCloseMarksView(),
): ScoreboardTexts {
  const text = TEXT[language];
  const day = race.day;
  const met = day?.met ?? false;
  const ended = race.result !== undefined && race.result !== null;
  // The driver's own met day and sunrise count-down (spec 041 FR-003, FR-004).
  const ownMet = own && met;
  const countdown = own && day !== null && !ended ? sunriseCountdown(day, race.tick) : null;
  // The discount drains into the number, so the two always read as what is left; with Reduce effects
  // both stand still for the count-down's time (spec 041 FR-004).
  const left = day?.left ?? 0;
  const shown =
    countdown === null
      ? left
      : Math.min(countdown.target, left + (reduced ? countdown.taken : countdown.remaining));
  const nitro = own ? (race.nitro ?? null) : null;
  // A nitro added by a radar's line fills its tank (spec 036 FR-002).
  const close = race.close ?? null;
  const radarTick =
    race.seed === undefined
      ? null
      : rewardFillTick(race.seed, race.police?.lastPass ?? null, nitro);
  // A fifth close pass's nitro fills its tank as a radar's does (spec 039 FR-003): the newer fill.
  const closeTick =
    race.seed === undefined
      ? null
      : closeFillTick(race.seed, close, nitro, race.tick, race.car.distance);
  const rewardTick =
    closeTick === null
      ? radarTick
      : radarTick === null
        ? closeTick
        : Math.max(radarTick, closeTick);
  const tanks =
    nitro === null ? null : tanksView(tanksOut, nitro, race.tick, lastPass, reduced, rewardTick);
  const marks = nitro === null ? null : closeMarksView(marksOut, close, nitro, race.tick, reduced);
  return {
    nitro: tanks === null ? '' : nitroAria(tanks, language, close?.marks ?? 0),
    tanks,
    nitroFull: marks?.full === true ? text.nitroFull : '',
    fullWord: tanks === null ? '' : text.nitroFull,
    marks,
    day: text.day.replace('{n}', String(day?.number ?? 1)),
    label: ownMet ? text.targetMet : met ? '' : text.overtakesLeft,
    text: ownMet ? `+${day?.surplus ?? 0}` : met ? text.targetMet : String(shown),
    met,
    besideTop: ownMet ? text.forTomorrow1 : '',
    besideBottom: ownMet ? text.forTomorrow2 : '',
    discount: shown === left || met ? '' : text.discount.replace('{n}', String(shown - left)),
    countdown:
      countdown === null || met
        ? null
        : {
            ticksLeft: COUNTDOWN_TICKS - countdown.elapsed,
            from: countdown.target,
            to: countdown.target - countdown.taken,
          },
    speed: text.kmh.replace('{value}', String(speedKmh(race.car.speed))),
    distance: distanceText(race.car.distance, language),
    progress: timeOfDay(race.tick).share,
  };
}

/**
 * The tanks' accessible text in `language` (spec 035 FR-005), with the close-pass marks while fewer
 * than 2 are kept (spec 039 FR-003).
 */
export function nitroAria(tanks: TanksView, language: Language, marks = 0): string {
  const text = TEXT[language];
  const seconds = tanks.secondsLeft.toFixed(1);
  const template = tanks.full
    ? tanks.inUse
      ? text.nitroAriaFullLeft
      : text.nitroAriaFull
    : tanks.inUse
      ? text.nitroAriaLeft
      : text.nitroAria;
  const base = template
    .replace('{n}', String(tanks.count))
    .replace('{s}', language === 'pt' ? seconds.replace('.', ',') : seconds);
  return tanks.full ? base : base + text.closeAria.replace('{m}', String(marks));
}

export interface ResultRow {
  readonly label: string;
  readonly value: string;
}

/** The result screen's rows: days completed, distance, overtakes and the best result. */
export function resultRows(
  result: { days: number; distance: number; overtakes: number },
  best: { days: number; distance: number },
  language: Language,
  dailyBest?: { days: number; distance: number } | null,
): ResultRow[] {
  const text = TEXT[language];
  // The race of the day shows the day's best in the best's place (spec 043 FR-006).
  const fourth = dailyBest
    ? { label: text.bestOfDay, value: bestValue(dailyBest, language) }
    : { label: text.best, value: bestValue(best, language) };
  return [
    { label: text.daysCompleted, value: String(result.days) },
    { label: text.distance, value: distanceText(result.distance, language) },
    { label: text.overtakes, value: String(result.overtakes) },
    fourth,
  ];
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const twoDigits = (n: number): string => (n < 10 ? `0${n}` : String(n));

/**
 * What Share sends of the day's best, without the link (spec 043 FR-007): fixed month names and
 * dd/mm, never the browser's own date format, so every device writes the same text; the race day is
 * the days completed + 1 and the km are the result screen's.
 */
export function shareText(
  language: Language,
  date: { year: number; month: number; day: number },
  best: { days: number; distance: number; overtakes: number },
): string {
  const text = TEXT[language];
  const when =
    language === 'pt'
      ? `${twoDigits(date.day)}/${twoDigits(date.month)}`
      : `${MONTHS[date.month - 1] ?? ''} ${date.day}`;
  const overtakes =
    best.overtakes === 1
      ? text.oneOvertake
      : text.manyOvertakes.replace('{n}', String(best.overtakes));
  return text.shareDaily
    .replace('{date}', when)
    .replace('{n}', String(best.days + 1))
    .replace('{km}', distanceText(best.distance, language))
    .replace('{overtakes}', overtakes);
}

/** A row of an online race's standings (spec 014 FR-006). */
export interface StandingsRow {
  readonly place: number;
  readonly number: number;
  readonly nickname: string;
  readonly days: string;
  readonly distance: string;
  /** "1 overtake", "12 overtakes": the race's total (spec 047 FR-007). */
  readonly overtakes: string;
  /**
   * Why the race ended: "Winner" (with "· Busted" or "· Stopped driving" for a winner whose race
   * ended so), else "Busted", "Target missed", "Stopped driving" or "Left" (spec 047 FR-007).
   */
  readonly reason: string;
  /** What `reason` says, in order. */
  readonly kinds: readonly StandingsKind[];
  /** "Winner" on the winner's row, "Busted" on a row busted by the police (spec 026), else ''. */
  readonly winner: string;
  /** The row's mark: the winner, else busted, stopped or left, else ''. */
  readonly mark: 'winner' | 'busted' | 'stopped' | 'left' | '';
  /** The viewer's own row. */
  readonly own: boolean;
}

export type StandingsKind = 'winner' | 'busted' | 'missed' | 'stopped' | 'left';

/** "1 overtake", "{n} overtakes" / "1 ultrapassagem", "{n} ultrapassagens". */
export function overtakesText(count: number, language: Language): string {
  const text = TEXT[language];
  return count === 1 ? text.oneOvertake : text.manyOvertakes.replace('{n}', String(count));
}

/** The kinds a standings row's reason says (spec 047 FR-007). */
export function standingsKinds(kind: End['kind'], winner: boolean): StandingsKind[] {
  const own: StandingsKind | null =
    kind === 'busted'
      ? 'busted'
      : kind === 'stopped'
        ? 'stopped'
        : kind === 'released'
          ? 'left'
          : kind === 'out'
            ? 'missed'
            : null;
  if (!winner) return own ? [own] : [];
  return own === 'busted' || own === 'stopped' ? ['winner', own] : ['winner'];
}

/** A standings row's reason in the reader's language. */
export function reasonText(kinds: readonly StandingsKind[], language: Language): string {
  const text = TEXT[language];
  const word = (kind: StandingsKind): string =>
    kind === 'winner'
      ? text.winner
      : kind === 'busted'
        ? text.bustedMark
        : kind === 'stopped'
          ? text.stoppedReason
          : kind === 'left'
            ? text.leftReason
            : text.targetMissed;
  if (kinds[0] === 'winner' && kinds[1]) return text.winnerWith.replace('{reason}', word(kinds[1]));
  return kinds[0] ? word(kinds[0]) : '';
}

export interface StandingsTexts {
  /** "Ana wins!". */
  readonly heading: string;
  readonly rows: readonly StandingsRow[];
  /** The viewer's best line, or '' with no best. */
  readonly best: string;
  /** "New best!" when this race set it, else ''. */
  readonly newBest: string;
}

/**
 * The standings' texts from the race's table, seen by player `you`: the same rows in the same order
 * on every page (`raceOutcome`). Null while a player still races.
 */
export function standingsTexts(
  entries: readonly Entry[],
  you: number | null,
  best: { days: number; distance: number } | null,
  newBest: boolean,
  language: Language,
): StandingsTexts | null {
  const outcome = raceOutcome(entries);
  if (outcome.phase !== 'finished') return null;
  const text = TEXT[language];
  const winner = winnerOf(entries);
  const rows = outcome.order.flatMap((number, i) => {
    const entry = entries.find((e) => e.n === number);
    if (!entry?.end) return [];
    const kinds = standingsKinds(entry.end.kind, number === winner);
    const first = kinds[0];
    const mark: StandingsRow['mark'] = first === 'missed' || first === undefined ? '' : first;
    return {
      place: i + 1,
      number,
      nickname: shownNickname(entry.nick, number, you, text.driver, entry.name),
      days: daysText(daysOf(entry.end), language),
      distance: distanceText(entry.end.distance, language),
      overtakes: overtakesText(entry.end.overtakes, language),
      reason: reasonText(kinds, language),
      kinds,
      winner: mark === 'winner' ? text.winner : mark === 'busted' ? text.bustedMark : '',
      mark,
      own: number === you,
    };
  });
  return {
    heading: text.wins.replace('{nickname}', rows[0]?.nickname ?? ''),
    rows,
    best: best ? bestLine(best, language) : '',
    newBest: newBest ? text.newBest : '',
  };
}

/** A quick message in the reader's language. */
export function quickText(id: QuickId, language: Language): string {
  return QUICK_TEXT[language][id - 1] ?? '';
}

/** A row of an online race's scoreboard of every player (spec 014 FR-004). */
export interface PlayerRow {
  readonly place: number;
  readonly number: number;
  readonly nickname: string;
  /**
   * "48 left" (spec 047), or "Out · day 2", "Busted · day 2" (spec 026), "Stopped · day 2" or
   * "Left · day 2".
   */
  readonly text: string;
  readonly racing: boolean;
  /** The quick message the player is saying, or '' (spec 015). */
  readonly says: string;
  /** The viewer's own row. */
  readonly own: boolean;
  readonly distance: number;
}

/** A racing player's car for the rows: where it is, the overtakes left and the mark (spec 047). */
export interface RowCar {
  readonly distance: number;
  readonly left: number;
  readonly mark: Mark;
}

/**
 * The scoreboard's rows, seen by player `you`: everyone by their mark as the standings rank them,
 * those who left last (`rowOrder`). `cars` holds where each racing player is, their overtakes left
 * and their mark; `start` is
 * for one not heard from yet. `saidBy` gives what a number is saying: it goes on the row of a
 * player in the room (`players`) who took part only, since a newcomer may have the number of one who left.
 */
export function playerRows(
  entries: readonly Entry[],
  cars: ReadonlyMap<number, RowCar>,
  start: RowCar,
  you: number | null,
  language: Language,
  saidBy: (number: number) => Said | null = () => null,
  players: readonly { readonly n: number; readonly raced: boolean }[] = [],
): PlayerRow[] {
  const text = TEXT[language];
  const saysOf = (n: number): string => {
    const message = players.find((p) => p.n === n)?.raced ? saidBy(n) : null;
    return message ? quickText(message.id, language) : '';
  };
  const carOf = (n: number) => cars.get(n) ?? start;
  const marks = new Map(entries.map(({ n }) => [n, carOf(n).mark]));
  return rowOrder(entries, marks).flatMap((number, i) => {
    const entry = entries.find((e) => e.n === number);
    if (!entry) return [];
    const { end, nick, name } = entry;
    return {
      place: i + 1,
      number,
      nickname: shownNickname(nick, number, you, text.driver, name),
      text: end
        ? endRow(end.kind, language).replace('{n}', String(dayOut(end)))
        : text.leftCount.replace('{n}', String(carOf(number).left)),
      racing: end === null,
      says: saysOf(number),
      own: number === you,
      distance: end ? end.distance : carOf(number).distance,
    };
  });
}

/** An ended player's row template: out, busted, stopped driving or left (spec 047 FR-006). */
function endRow(kind: End['kind'], language: Language): string {
  const text = TEXT[language];
  if (kind === 'busted') return text.bustedRow;
  if (kind === 'stopped') return text.stoppedRow;
  if (kind === 'released') return text.leftRow;
  return text.outRow;
}

/** The out notice's texts (spec 014 FR-002). */
export interface NoticeTexts {
  /** "Out on day 2", "Busted on day 2" (spec 026) or "Stopped driving on day 2" (spec 047). */
  readonly text: string;
  /** "Days completed: 1". */
  readonly days: string;
  /** "Distance: 12.3 km". */
  readonly distance: string;
  /** "New best!" when this result set it, else ''. */
  readonly newBest: string;
  /** Why the player is out (spec 050 FR-006), '' for a player who stopped driving. */
  readonly reason: string;
  /** The tip for that race, '' when none applies. */
  readonly tip: string;
}

/** The out notice's length (spec 014's 4 s), and with a tip 8 s (spec 050 FR-006), from its first frame. */
export const NOTICE_MS = 4000;
export const NOTICE_TIP_MS = 8000;
/** How long the out notice of `texts` stays; the standings end it earlier (`stopWatching`). */
export function noticeLength(texts: NoticeTexts): number {
  return texts.tip !== '' ? NOTICE_TIP_MS : NOTICE_MS;
}

/**
 * The out notice's texts; `reason` and `tip` are spec 050's for the player's own race, and a player
 * who stopped driving keeps spec 047's notice with neither.
 */
export function noticeTexts(
  end: End,
  newBest: boolean,
  language: Language,
  reason = '',
  tip = '',
): NoticeTexts {
  const text = TEXT[language];
  const stopped = end.kind === 'stopped';
  return {
    reason: stopped ? '' : reason,
    tip: stopped ? '' : tip,
    text: (end.kind === 'busted'
      ? text.bustedNotice
      : end.kind === 'stopped'
        ? text.stoppedNotice
        : text.outNotice
    ).replace('{n}', String(dayOut(end))),
    days: `${text.daysCompleted}: ${daysOf(end)}`,
    distance: `${text.distance}: ${distanceText(end.distance, language)}`,
    newBest: newBest ? text.newBest : '',
  };
}

/** The warning after 20 s with no command (spec 047 FR-005), or '' before it. */
export function stillThereText(count: number, language: Language): string {
  const n = warningSeconds(count);
  return n === null ? '' : TEXT[language].stillThere.replace('{n}', String(n));
}

/** Shown km × 10 in the reader's decimal form with "km": 5 → "0.5 km" / "0,5 km". */
export function tenthsText(tenths: number, language: Language): string {
  const mark = language === 'pt' ? ',' : '.';
  const value = `${Math.floor(tenths / 10)}${mark}${tenths % 10}`;
  return TEXT[language].km.replace('{value}', value);
}

/**
 * The line of what the last one racing is missing (spec 047 FR-006): "0.5 km more to win" on their
 * page, "Ana needs 0.5 km more to win" while they drive and "Ana stopped driving: 17" while nobody does
 * elsewhere; `nickname` as the rows show it.
 */
export function missingLineText(line: MissingLine, nickname: string, language: Language): string {
  const text = TEXT[language];
  const km = tenthsText(line.tenths, language);
  if (line.kind === 'pass') return text.moreToWin.replace('{km}', km);
  if (line.kind === 'needs')
    return text.needsToWin.replace('{nickname}', nickname).replace('{km}', km);
  return text.stoppedDriving.replace('{nickname}', nickname).replace('{s}', String(line.seconds));
}

/**
 * The photo of the fine's texts (spec 037 FR-005): the fine's recorded speed, the overtakes really
 * added (0 when the target capped them) and what a screen reader reads.
 */
export function photoTexts(
  fine: { readonly shown: number; readonly added: number },
  language: Language,
): {
  readonly speed: string;
  readonly added: string;
  readonly accessible: string;
  readonly notice: string;
} {
  const text = TEXT[language];
  const fill = (template: string) =>
    template.replace('{speed}', String(fine.shown)).replace('{added}', String(fine.added));
  return {
    speed: fill(text.photoSpeed),
    added: fill(text.photoAdded),
    accessible: fill(text.photoRead),
    notice: fill(text.fineRead),
  };
}
