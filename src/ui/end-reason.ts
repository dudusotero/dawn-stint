/**
 * Why a race ended and the one tip for it (spec 050 FR-003, research R7), "New best!" only with a
 * best to beat (FR-005, research R9) and the wrap estimate the result panel and the out notice are
 * laid out with (research R8). Pure: read from the ended race state and the last day's crash count
 * kept beside the race (`main.ts`), never in `RaceState`.
 */
import type { RaceState } from '../core/race';
import { isBetterResult, type ResultScore } from '../core/days';
import { LANGUAGES, TEXT, type Language } from './text';

export type EndReason =
  | { readonly kind: 'pursuit' }
  | { readonly kind: 'officer' }
  | { readonly kind: 'target'; readonly missing: number; readonly day: number };

export type EndTipId = 'pursuit' | 'trap' | 'crashes' | 'nitro' | 'close';
export const END_TIPS: readonly EndTipId[] = ['pursuit', 'trap', 'crashes', 'nitro', 'close'];

/** Crashes on the race day under way (data-model.md CrashDay). */
export interface CrashDay {
  readonly day: number;
  readonly count: number;
}

/** The crashes on the last day from which the crash tip applies. */
export const CRASH_TIP_COUNT = 6;

export const NO_CRASHES: CrashDay = { day: 1, count: 0 };

type Ended = Pick<RaceState, 'result' | 'police' | 'day' | 'nitro' | 'close'>;

/** Why `state` ended: null with no result, or for a race stopped by 30 s with no command. */
export function endReason(state: Ended): EndReason | null {
  const { result } = state;
  if (result === null) return null;
  if (result.reason === 'busted') {
    return state.police.officerHit !== null ? { kind: 'officer' } : { kind: 'pursuit' };
  }
  if (result.reason === 'sunrise' && state.day !== null) {
    return { kind: 'target', missing: state.day.left, day: state.day.number };
  }
  return null;
}

/**
 * The crash count after a tick: a crash that cost speed (spec 005: one starts only outside the
 * protection) whose tick is in the race day under way; a new day starts again from 0.
 */
export function countCrashes(
  count: CrashDay,
  before: Pick<RaceState, 'crash'>,
  after: Pick<RaceState, 'crash' | 'day' | 'tick'>,
): CrashDay {
  const day = after.day?.number ?? count.day;
  const base = day === count.day ? count.count : 0;
  const started = after.crash.last?.tick === after.tick && before.crash.last?.tick !== after.tick;
  const next = base + (started ? 1 : 0);
  return next === count.count && day === count.day ? count : { day, count: next };
}

/** The first tip that applies to the ended `state` (FR-003's order), or null. */
export function endTip(state: Ended, crashes: CrashDay): EndTipId | null {
  const reason = endReason(state);
  if (reason === null) return null;
  if (reason.kind === 'pursuit') return 'pursuit';
  if (reason.kind === 'officer') return 'trap';
  const lastDay = state.day?.number ?? crashes.day;
  if (crashes.day === lastDay && crashes.count >= CRASH_TIP_COUNT) return 'crashes';
  if (state.nitro !== null && state.nitro.count >= 1) return 'nitro';
  if (state.close !== null && state.close.passes === 0) return 'close';
  return null;
}

/** The reason line in `language`. */
export function reasonText(reason: EndReason, language: Language): string {
  const text = TEXT[language];
  switch (reason.kind) {
    case 'pursuit':
      return text.reasonPursuit;
    case 'officer':
      return text.reasonOfficer;
    case 'target':
      return (reason.missing === 1 ? text.reasonTargetOne : text.reasonTarget)
        .replace('{n}', String(reason.missing))
        .replace('{d}', String(reason.day));
  }
}

const TIP_KEYS = {
  pursuit: 'endTipPursuit',
  trap: 'endTipTrap',
  crashes: 'endTipCrashes',
  nitro: 'endTipNitro',
  close: 'endTipClose',
} as const;

/** The tip's text in `language`. */
export function tipText(id: EndTipId, language: Language): string {
  return TEXT[language][TIP_KEYS[id]];
}

/** "New best!": a best existed before the race ended and the result beats it (FR-005). */
export function newBestFlag(before: ResultScore | null, result: ResultScore): boolean {
  return before !== null && isBetterResult(result, before);
}

/**
 * A character's width in ems of the text typeface (Barlow Condensed 600) for the wrap estimate:
 * generous (its letters average under 0.5 em), so the drawn text never takes more lines.
 */
export const WRAP_EM = 0.55;

/** The lines `text` takes at `px` in `width` px, wrapped greedily at its spaces. */
export function wrapLines(text: string, width: number, px: number): number {
  if (text === '') return 0;
  const perLine = Math.max(1, Math.floor(width / (WRAP_EM * px)));
  let lines = 1;
  let used = 0;
  for (const word of text.split(' ')) {
    const need = used === 0 ? word.length : used + 1 + word.length;
    if (need <= perLine || used === 0) {
      used = need;
    } else {
      lines += 1;
      used = word.length;
    }
  }
  return lines;
}

/** The longest reason in either language: "150 overtakes were missing on day 20" and the others. */
export const LONGEST_REASONS: readonly string[] = LANGUAGES.flatMap((language) => [
  TEXT[language].reasonPursuit,
  TEXT[language].reasonOfficer,
  TEXT[language].reasonTarget.replace('{n}', '150').replace('{d}', '20'),
]);

/** Every tip in either language. */
export const ALL_TIPS: readonly string[] = LANGUAGES.flatMap((language) =>
  END_TIPS.map((id) => tipText(id, language)),
);

/** The most lines any of `texts` takes at `px` in `width`. */
export function mostLines(texts: readonly string[], width: number, px: number): number {
  return texts.reduce((most, text) => Math.max(most, wrapLines(text, width, px)), 0);
}
