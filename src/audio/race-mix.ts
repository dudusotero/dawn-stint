/**
 * The race's sounds as numbers (spec 012, research R2 to R4, data-model.md): from one race state, the
 * debug day offset, the volume and the mute, every sound's level but the engine's, which depends on the
 * ticks before (spec 020, `engine-drive.ts`); and the events between two consecutive race states. Pure: no Web Audio, no clock. It reads the rules' state
 * and never changes it; nothing in the core imports it.
 */
import { TOP_SPEED } from '../core/car';
import { hasControl } from '../core/crash';
import { DAY_TICKS, PHASE_STARTS, timeOfDay, type DayPhase } from '../core/day-clock';
import { pursuitUnderWay } from '../core/police';
import type { RaceState } from '../core/race';
import { snowCover } from '../core/weather';
import { fullPass } from '../ui/nitro-tanks';

/** The tyres' sound on a clear road, and with the snow's. */
export type DryTyreKind = 'asphalt' | 'shoulder' | 'none';
export type TyreKind = DryTyreKind | 'snow';

/** The four ambiences, in the day's order. */
export const AMBIENCE_PHASES: readonly DayPhase[] = ['sunrise', 'daylight', 'dusk', 'night'];

/** Levels at volume 100% (research R3). */
export const WIND_FULL = 0.35;
/** Below this speed (m/s) the wind is silent: a dead zone for the first ticks after rest. */
export const WIND_DEAD_ZONE = 1;
export const TYRES_FULL: Readonly<Record<Exclude<TyreKind, 'none'>, number>> = {
  asphalt: 0.3,
  shoulder: 0.35,
  snow: 0.3,
};
/** The tyres squeal under the brake only above this speed (m/s; 40 km/h, FR-003). */
export const SQUEAL_SPEED = 8;
export const SCRAPE_FULL = 0.4;
export const AMBIENCE_FULL = 0.2;
/** The ambience changes over the 6 s (360 ticks) before each phase begins (FR-005). */
export const AMBIENCE_FADE_TICKS = 360;
/** The collect cue's level, for a canister and for a radar's nitro (they share its gain). */
const COLLECT_LEVEL = 0.45;
/** One-shot cues' levels. */
export const CUE_LEVELS = {
  crash: 0.7,
  target: 0.5,
  dayTurn: 0.5,
  fine: 0.5,
  canister: COLLECT_LEVEL,
  /** A canister passed over with both tanks full (spec 035 FR-003): below the collect cue. */
  canisterFull: 0.2,
  /** A radar's nitro (spec 036 FR-002): the collect cue itself. */
  radarNitro: COLLECT_LEVEL,
  /** A fifth close pass's nitro (spec 039 FR-003): the collect cue itself. */
  closeNitro: COLLECT_LEVEL,
} as const;
/** A close pass's added wind level at its tick (spec 039 FR-005, the owner's 0.5). */
export const SWELL_LEVEL = 0.5;
/** The swell falls evenly to 0 over this many race ticks (0.3 s). */
export const SWELL_TICKS = 18;

/** The wind's added level from the last close pass on the state's tick (spec 039 FR-005). */
export function swellOf(state: RaceState): number {
  const last = state.close?.last ?? null;
  if (last === null || state.result !== null) return 0;
  const since = state.tick - last.tick;
  return since >= 0 && since < SWELL_TICKS ? SWELL_LEVEL * (1 - since / SWELL_TICKS) : 0;
}
/**
 * The siren's level at full (spec 026 FR-007): the lowest step of 0.05 at which the siren alone is
 * at least as loud at the output as the engine alone at top speed (tests/audio/siren.test.ts).
 */
export const SIREN_LEVEL = 0.2;
/** The siren fades out over the 2 s after a pursuit's clean end. */
export const SIREN_FADE_TICKS = 120;
/** The siren rises evenly over the pursuit's first second (spec 028 FR-002). */
export const SIREN_RISE_TICKS = 60;
/**
 * The arrest scene's ticks before the car's stop by which the siren falls silent, and the stop of
 * spec 028's scene (spec 030 FR-004: the engine, wind and tyres fall silent at the stop).
 */
export const SCENE_SIREN_BEFORE = 30;
export const SCENE_DRIVE_OUT = 120;

/** An arrest scene's tick and the tick its car stops (spec 030 FR-004). */
export interface SceneTick {
  readonly k: number;
  readonly stop: number;
}

export interface RaceMix {
  /** The wind's level, its close-pass swell included. */
  readonly wind: number;
  /** The close-pass swell inside `wind` (spec 039 FR-005). */
  readonly swell: number;
  /**
   * The snow's level and the clear road's sound, which trade places with the snow's cover (spec 018
   * FR-005); `kind` and `level` are those of the louder one, the snow's when equal.
   */
  readonly tyres: {
    readonly kind: TyreKind;
    readonly level: number;
    readonly snow: number;
    readonly dry: { readonly kind: DryTyreKind; readonly level: number };
  };
  readonly scrape: number;
  /** The police siren (spec 026). */
  readonly siren: number;
  readonly ambience: {
    readonly inForce: DayPhase;
    readonly levels: Readonly<Record<DayPhase, number>>;
  };
}

export interface RaceEvents {
  readonly crash: boolean;
  readonly barrier: boolean;
  readonly target: boolean;
  readonly dayTurn: boolean;
  readonly end: boolean;
  /** A speed trap fined the player (spec 026). */
  readonly fine: boolean;
  /** A nitro canister was collected (spec 033). */
  readonly canister: boolean;
  /** A canister passed over with both tanks full (spec 035 FR-003). */
  readonly canisterFull: boolean;
  /** A radar's line added a nitro (spec 036 FR-002). */
  readonly radarNitro: boolean;
  /** One or more close passes on the tick (spec 039 FR-001). */
  readonly closePass: boolean;
  /** A fifth close pass added a nitro (spec 039 FR-003). */
  readonly closeNitro: boolean;
}

/** The siren's share of its level at the bust on arrest scene tick `k`: 0 by `stop − 30` (spec 030). */
export function sceneSirenShare(k: number, stop = SCENE_DRIVE_OUT): number {
  return Math.max(0, 1 - k / (stop - SCENE_SIREN_BEFORE));
}

/** The engine's, the wind's and the tyres' share on arrest scene tick `k`: 0 by the car's stop. */
export function sceneDriveShare(k: number, stop = SCENE_DRIVE_OUT): number {
  return Math.max(0, 1 - k / stop);
}

/**
 * The siren's share of its full level at the state's tick (spec 026 FR-007, spec 028 FR-002): rising
 * evenly from 1/60 on the pursuit's first tick to 1 from its 60th, 1 while the pursuit is under way,
 * falling evenly to 0 over the 120 ticks after its clean end, 0 otherwise and on an ended race.
 */
export function sirenShare(state: Pick<RaceState, 'tick' | 'result' | 'police'>): number {
  const pursuit = state.police.pursuit;
  if (state.result !== null || pursuit === null || state.tick < pursuit.start) return 0;
  if (pursuitUnderWay(pursuit, state.tick)) {
    return Math.min(1, (state.tick - pursuit.start + 1) / SIREN_RISE_TICKS);
  }
  const since = state.tick - pursuit.end;
  return since < SIREN_FADE_TICKS ? 1 - since / SIREN_FADE_TICKS : 0;
}

/** The master gain for a volume of 0 to 100: squared, so 50 sounds about a quarter as strong; 0 when muted. */
export function masterGainFor(volume: number, muted: boolean): number {
  if (muted) return 0;
  const share = Math.min(Math.max(volume, 0), 100) / 100;
  return share * share;
}

/** The level a sound is heard at: its own level times the master gain (`(volume / 100)²`, 0 muted). */
export function reportedLevel(level: number, volume: number, muted: boolean): number {
  return level * masterGainFor(volume, muted);
}

function clampSpeed(speed: number): number {
  return Math.min(Math.max(speed, 0), TOP_SPEED);
}

/** The tyres' kind on a clear road (FR-003): the shoulder, else the asphalt under a hard brake. */
export function dryTyreKind(
  speed: number,
  surface: RaceState['car']['surface'],
  brakeWithControl: boolean,
): DryTyreKind {
  if (speed <= 0) return 'none';
  if (surface === 'shoulder') return 'shoulder';
  if (brakeWithControl && speed > SQUEAL_SPEED) return 'asphalt';
  return 'none';
}

/** The tyres' two sounds at a snow `cover` of 0 to 1 (spec 018 FR-005), `dryKind` from `dryTyreKind`. */
export function tyreMix(dryKind: DryTyreKind, share: number, cover: number): RaceMix['tyres'] {
  const snow = TYRES_FULL.snow * share * cover;
  const dry = dryKind === 'none' ? 0 : TYRES_FULL[dryKind] * share * (1 - cover);
  const snowLouder = snow > 0 && snow >= dry;
  return {
    kind: snowLouder ? 'snow' : dry > 0 ? dryKind : 'none',
    level: Math.max(snow, dry),
    snow,
    dry: { kind: dryKind, level: dry },
  };
}

const NO_TYRES = tyreMix('none', 0, 0);

/**
 * The four ambiences' levels at day tick `dayTick` (FR-005): the phase's own at full level, except in
 * the 360 ticks before the next phase begins, where the next one rises linearly to full on its first
 * tick and the ending one falls by as much.
 */
export function ambienceLevels(dayTick: number): Record<DayPhase, number> {
  const levels: Record<DayPhase, number> = { sunrise: 0, daylight: 0, dusk: 0, night: 0 };
  let index = 0;
  for (let i = 0; i < PHASE_STARTS.length; i++) {
    if (dayTick >= (PHASE_STARTS[i]?.tick ?? 0)) index = i;
  }
  const current = PHASE_STARTS[index]!.phase;
  const next = PHASE_STARTS[(index + 1) % PHASE_STARTS.length]!;
  const nextStart = index + 1 < PHASE_STARTS.length ? next.tick : DAY_TICKS;
  const left = nextStart - dayTick;
  if (left > AMBIENCE_FADE_TICKS) {
    levels[current] = AMBIENCE_FULL;
    return levels;
  }
  const incoming = AMBIENCE_FULL * (1 - left / AMBIENCE_FADE_TICKS);
  levels[next.phase] = incoming;
  levels[current] = AMBIENCE_FULL - incoming;
  return levels;
}

const SILENT_AMBIENCE: Readonly<Record<DayPhase, number>> = Object.freeze({
  sunrise: 0,
  daylight: 0,
  dusk: 0,
  night: 0,
});

/**
 * The race's sounds at the state's tick, at volume 100% (data-model.md `RaceMix`). `dayOffset` is the
 * debug day offset the sky also uses. An ended race is silent; a watched one (`watched`, spec 014)
 * keeps the ambience alone.
 */
export function raceMix(
  state: RaceState,
  dayOffset: number,
  watched = false,
  scene: SceneTick | null = null,
): RaceMix {
  // The arrest scene after a bust (spec 028 FR-005, spec 030 FR-004): the race's sounds as on the
  // busting tick, the siren falling to 0 by 30 ticks before the car's stop, the wind and the tyres by
  // the stop, the ambience on.
  if (scene !== null && !watched && state.result?.reason === 'busted') {
    const alive = raceMix({ ...state, result: null }, dayOffset);
    const drive = sceneDriveShare(scene.k, scene.stop);
    const { dayTick } = timeOfDay(state.tick + scene.k, dayOffset);
    return {
      wind: alive.wind * drive,
      swell: 0,
      tyres: {
        ...alive.tyres,
        level: alive.tyres.level * drive,
        snow: alive.tyres.snow * drive,
        dry: { ...alive.tyres.dry, level: alive.tyres.dry.level * drive },
      },
      scrape: alive.scrape * drive,
      siren: alive.siren * sceneSirenShare(scene.k, scene.stop),
      ambience: { inForce: alive.ambience.inForce, levels: ambienceLevels(dayTick) },
    };
  }
  const speed = clampSpeed(state.car.speed);
  const share = speed / TOP_SPEED;
  const { phase, dayTick } = timeOfDay(state.tick, dayOffset);
  if (watched || state.result !== null) {
    return {
      wind: 0,
      swell: 0,
      tyres: NO_TYRES,
      scrape: 0,
      siren: 0,
      ambience: { inForce: phase, levels: watched ? ambienceLevels(dayTick) : SILENT_AMBIENCE },
    };
  }
  const brake = state.lastCommand.brake && hasControl(state.crash, state.tick);
  const dryKind = dryTyreKind(speed, state.car.surface, brake);
  const windShare = speed <= WIND_DEAD_ZONE ? 0 : (speed - WIND_DEAD_ZONE) / (TOP_SPEED - 1);
  const swell = swellOf(state);
  return {
    wind: WIND_FULL * windShare * windShare + swell,
    swell,
    tyres: tyreMix(dryKind, share, snowCover(state.weather, state.tick)),
    scrape: state.car.surface === 'barrier' && speed > 0 ? SCRAPE_FULL * (0.4 + 0.6 * share) : 0,
    siren: SIREN_LEVEL * sirenShare(state),
    ambience: { inForce: phase, levels: ambienceLevels(dayTick) },
  };
}

/**
 * The events between two consecutive race states (FR-004, research R2). A target met on the sunrise
 * tick itself still counts, since a day only turns with its target met.
 */
export function raceEvents(before: RaceState, after: RaceState): RaceEvents {
  const crash = after.crash.last !== null && after.crash.last.tick === after.tick;
  const barrier = before.car.surface !== 'barrier' && after.car.surface === 'barrier';
  const a = before.day;
  const b = after.day;
  const dayTurn = a !== null && b !== null && b.number > a.number;
  const target = a !== null && b !== null && !a.met && (dayTurn || b.met);
  const end = before.result === null && after.result !== null;
  const fine = after.police.fines > before.police.fines;
  const canister =
    after.nitro !== null &&
    before.nitro !== null &&
    after.nitro.lastTaken !== before.nitro.lastTaken;
  const canisterFull = fullPass(before, after);
  const pass = after.police.lastPass;
  const radarNitro = pass !== null && pass !== before.police.lastPass && pass.reward > 0;
  const closePass = (after.close?.passes ?? 0) > (before.close?.passes ?? 0);
  const closeNitro = (after.close?.nitros ?? 0) > (before.close?.nitros ?? 0);
  return {
    crash,
    barrier,
    target,
    dayTurn,
    end,
    fine,
    canister,
    canisterFull,
    radarNitro,
    closePass,
    closeNitro,
  };
}
