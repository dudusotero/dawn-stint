/**
 * The game loop adapter (research R12): reads the clock on each animation frame, gives the frame
 * hook the menu clock, turns the elapsed real time into fixed ticks of the drive running now (the
 * title drive or the race, `advanceClock`) and draws the car's pose between the last two ticks. The
 * rules stay in the core; this module only decides when the drive steps and what is drawn.
 */
import { NITRO_MAX } from './core/nitro';
import { advanceClock, createTickClock, TICK_MS, type TickClock } from './core/ticks';
import { hasControl } from './core/crash';
import { brakeLightsOn } from './render/lamps';
import { stepRace, type InputCommand, type RaceState } from './core/race';
import type { RoadPath } from './core/road-path';
import { stepTitleDrive, type TitleDrive } from './core/title-drive';
import { snowCover } from './core/weather';
import { pursuitUnderWay } from './core/police';
import { curvatureAt, headingAt } from './core/road-path';
import { bustCar, skipArrest, startArrest, stepArrest, type ArrestState } from './render/arrest';
import { sceneTraffic } from './render/arrest-traffic';
import { createLively, stepLively, type LivelyState } from './render/lively';
import {
  hitVehicleOf,
  officerPursuer,
  pursuerBetween,
  startPursuer,
  stepPursuer,
  type PursuerState,
} from './render/pursuer';
import type {
  ArrestPose,
  CarPose,
  MovedDraw,
  OfficerPose,
  PursuerPose,
  Stage,
} from './render/stage';
import { whiteAt } from './render/weather-look';
import { createRadarLook, radarLook, type RadarLook } from './render/radar-look';
import { closeStreakLook, createCloseStreakLook, type CloseStreakLook } from './render/close-look';
import { createOfficer, stepOfficer, type OfficerState } from './render/officer';

/**
 * What the loop steps: a race state on its road and the rule for one tick. The stage must draw the
 * same `path` (`stage.setPath`) while this drive runs.
 */
export interface Drive {
  readonly state: RaceState;
  readonly path: RoadPath;
  /** The next tick's state; called exactly once per tick. */
  step(state: RaceState): RaceState;
  /**
   * An online race's clock (spec 013 FR-006, research R7): the room's race tick now, fractional,
   * or null before tick 0. When set, each frame steps the drive up to it instead of counting the
   * frames' time, so nothing pauses it and a page shown again catches up; `pause` does not apply.
   */
  clock?(): number | null;
  /**
   * The race at the whole tick `tick`, for a clocked drive that is only watched (spec 014, research
   * R12): the loop then steps nothing and draws between the states of the clock's last two whole
   * ticks, as it draws a race. Before the race's first tick it answers that tick's state.
   */
  at?(tick: number): RaceState;
}

/**
 * The race steered by the keyboard: one `command()` per tick. `onTick` sees every tick's states
 * before and after it (the race's sounds, spec 012), also when many ticks run in one frame.
 */
export function raceDrive(
  state: RaceState,
  path: RoadPath,
  keyboard: { command(): InputCommand },
  onTick?: (before: RaceState, after: RaceState) => void,
): Drive {
  return {
    state,
    path,
    step: (current) => {
      const next = stepRace(current, keyboard.command(), path);
      onTick?.(current, next);
      return next;
    },
  };
}

/** The title screen's drive: the autopilot on its own road, pruned behind the car (`stepTitleDrive`). */
export function titleDriveOf(drive: TitleDrive): Drive {
  const { path } = drive;
  return { state: drive.race, path, step: (race) => stepTitleDrive({ race, path }).race };
}

export interface LoopOptions {
  readonly stage: Pick<Stage, 'draw' | 'redraw' | 'isReady'> & Partial<Pick<Stage, 'fitPursuer'>>;
  /**
   * Called on every animation frame before the drive ticks and the stage draws, also while paused
   * or held: `elapsedMs` is the menu clock, the total time since the loop's first frame (an absolute
   * clock that never goes back, as `src/ui/screens.ts` expects).
   */
  readonly onFrame?: (elapsedMs: number) => void;
  /** The drive at start; none until `setDrive`. */
  readonly drive?: Drive;
}

export interface Loop {
  /** Starts requesting animation frames; ticks wait for `stage.isReady()`. Does nothing twice. */
  start(): void;
  /** Runs `drive` from its state on the next frame (no time caught up), or no drive. Keeps the pause. */
  setDrive(drive: Drive | undefined): void;
  /**
   * While held nothing ticks (Play's camera move). On release the drive ticks from its state with no
   * time caught up, also when released from `onFrame` on a frame that follows a hidden tab.
   */
  hold(on: boolean): void;
  /**
   * Stops ticking and draws the current tick exactly. Sticky: it applies to every drive, also one
   * set later (research R3). Frames, `onFrame` and drawing go on. Does nothing when already paused.
   */
  pause(): void;
  /**
   * Continues from the same state with no time caught up: the next frame only draws, ticks follow
   * from the frame after. Does nothing when running.
   */
  resume(): void;
  /** While paused, not held and with a drive: runs `ticks` ticks, then draws once. Else nothing. */
  step(ticks: number): void;
  /** The drive's current state, or undefined with no drive. */
  state(): RaceState | undefined;
  /**
   * The arrest scene after the drive's busting tick (spec 028 FR-005), or null: counted in the
   * loop's ticks (frozen while paused and on a hidden page, advanced by `step`), or by the room's
   * clock online.
   */
  arrest(): ArrestState | null;
  /** Ends the arrest scene at once (a key or a tap, spec 028 FR-006). Nothing without one. */
  skipArrest(): void;
  /** The pursuer as last stepped (spec 028), or null. */
  pursuer(): PursuerState | null;
  isPaused(): boolean;
  isHeld(): boolean;
}

/** The car's pose between two ticks, `t` from 0 (previous) to 1 (current), written into `out`. */
function poseBetween(
  previous: RaceState,
  current: RaceState,
  t: number,
  out: CarPose,
  lively: LivelyState | undefined,
  police: {
    pursuer: PursuerState | null;
    arrest: ArrestState | null;
    path: RoadPath | null;
    officer: OfficerState | null;
  },
): CarPose {
  const a = previous.car;
  const b = current.car;
  const pose = out as {
    tick: number;
    distance: number;
    offset: number;
    heading: number;
    shake: number;
    brakeLights: boolean;
    pursuit: RaceState['police']['pursuit'];
    outOfRace: readonly number[];
    pursuer: PursuerPose | null;
    arrest: ArrestPose | null;
    officer: OfficerPose | null;
    fine: RaceState['police']['lastFine'];
    lastTaken: number | null;
    nitroFull: boolean;
    radar: RadarLook | null;
    closeStreak: CloseStreakLook | null;
  };
  pose.tick = previous.tick + (current.tick - previous.tick) * t;
  pose.distance = a.distance + (b.distance - a.distance) * t;
  pose.offset = a.offset + (b.offset - a.offset) * t;
  pose.heading = a.heading + (b.heading - a.heading) * t;
  // Ticks since the last crash while it takes control away, else −1 (research R10).
  const crash = current.crash.last;
  const control = hasControl(current.crash, current.tick);
  pose.shake = crash !== null && !control ? pose.tick - crash.tick : -1;
  // The current tick's brake lights (spec 008 FR-005): its command braked and the car had control.
  pose.brakeLights = brakeLightsOn(current.lastCommand.brake, control);
  // The police pursuit (spec 026), drawn from the drawn tick, and the ids out of the race (spec 028).
  pose.pursuit = current.police.pursuit;
  pose.outOfRace = current.police.outOfRace;
  // The camera's flash follows the race's last fine (spec 031 FR-004).
  pose.fine = current.police.lastFine;
  pose.lastTaken = current.nitro?.lastTaken ?? null;
  // Both tanks full on the current tick (spec 035 FR-002): the canisters are drawn dimmed.
  pose.nitroFull = (current.nitro?.count ?? 0) >= NITRO_MAX;
  // The radar as seen (spec 037 plan D3): from the current state, written in place; races with
  // traffic only (never the title drive).
  if (current.traffic === null) {
    if (pose.radar !== null) pose.radar.shown = false;
  } else {
    pose.radar ??= createRadarLook();
    const { car, police } = current;
    radarLook(
      pose.radar,
      current.seed,
      car.distance,
      car.speed,
      current.result !== null,
      police.stretch,
      police.lastPass,
      current.tick,
    );
  }
  // The close pass's streak (spec 039 plan D11), from the drawn place and tick; the stage hides it
  // while watching and with Reduce effects.
  if (current.close === null || current.close.last === null) {
    if (pose.closeStreak !== null) pose.closeStreak.shown = false;
  } else {
    pose.closeStreak ??= createCloseStreakLook();
    closeStreakLook(pose.closeStreak, current.close, pose, pose.tick, current.result !== null);
  }
  // The officer's leap (spec 031 FR-007), between its last two loop ticks.
  const o = police.officer;
  if (o === null || o.officer === null) {
    pose.officer = null;
  } else {
    const view = (pose.officer ?? {}) as { -readonly [K in keyof OfficerPose]: OfficerPose[K] };
    const at = previous === current && police.arrest === null ? 1 : t;
    view.roadDay = o.officer.roadDay;
    view.offset = o.previousOffset + (o.offset - o.previousOffset) * at;
    view.rise = o.previousRise + (o.rise - o.previousRise) * at;
    view.turn = o.turn;
    view.pose = o.pose;
    view.everOverlapped = o.everOverlapped;
    pose.officer = view;
  }
  // The arrest scene (spec 028 FR-005): the car as the scene draws it, at the bust's tick plus its own.
  const arrest = police.arrest;
  if (arrest === null) {
    pose.arrest = null;
  } else {
    const at = arrest.over || arrest.k === 0 ? 1 : t;
    const a2 = arrest.previousCar;
    const b2 = arrest.car;
    const k = arrest.k - 1 + at;
    pose.tick = arrest.bustTick + Math.max(0, k);
    pose.distance = a2.place + (b2.place - a2.place) * at;
    pose.offset = a2.offset + (b2.offset - a2.offset) * at;
    // The car turns with the road as it rolls, its own angle at the bust fading out.
    if (police.path !== null) {
      const own = b.heading - headingAt(police.path, arrest.from.distance);
      pose.heading =
        headingAt(police.path, pose.distance) + own * Math.max(0, 1 - Math.max(0, k) / 120);
    }
    pose.brakeLights = b2.speed > 0;
    // The vehicles the scene moved (spec 054 FR-007), between their last two ticks.
    const moved: MovedDraw[] = [];
    const traffic = arrest.traffic;
    if (traffic !== null) {
      for (let q = 0; q < traffic.movedCount; q++) {
        const i = traffic.order[q] as number;
        const d = traffic.d[i] as number;
        const a = traffic.a[i] as number;
        const pd = traffic.previousD[i] as number;
        const pa = traffic.previousA[i] as number;
        moved.push({
          id: traffic.traffic.ids[i] as number,
          along: pd + (d - pd) * at,
          across: pa + (a - pa) * at,
          braking: traffic.braking[i] === 1,
        });
      }
    }
    pose.arrest = {
      k: Math.max(0, k),
      bustTick: arrest.bustTick,
      aim: arrest.aim,
      speed: b2.speed,
      moved,
    };
  }
  const p = police.pursuer;
  if (p === null) {
    pose.pursuer = null;
  } else {
    const view = (pose.pursuer ?? {}) as {
      -readonly [K in keyof PursuerPose]: PursuerPose[K];
    };
    const at =
      previous === current && arrest === null ? 1 : arrest !== null ? (arrest.over ? 1 : t) : t;
    const between = pursuerBetween(p, at);
    view.id = p.id;
    view.stage = p.stage;
    view.place = between.place;
    view.offset = between.offset;
    view.speed = between.speed;
    view.lean = between.lean;
    view.shake = pose.tick - p.hitTick;
    view.flashes =
      p.stage === 'arrest' ||
      (p.stage !== 'leaving' && pursuitUnderWay(current.police.pursuit, pose.tick));
    pose.pursuer = view;
  }
  // The lively details between the two ticks (spec 010): the tick before's values at t = 0.
  if (lively) {
    const view = out.lively as {
      speed: number;
      rolled: number;
      lean: number;
      lateralAccel: number;
      state: LivelyState;
    };
    const p = lively.previous;
    const at = previous === current ? 1 : t;
    view.speed = p.speed + (lively.speed - p.speed) * at;
    view.rolled = p.rolled + (lively.rolled - p.rolled) * at;
    view.lean = p.lean + (lively.lean - p.lean) * at;
    view.lateralAccel = lively.lateralAccel;
    view.state = lively;
  }
  return pose;
}

export function createLoop(options: LoopOptions): Loop {
  const { stage, onFrame } = options;
  let drive: Drive | undefined;
  let previous: RaceState | undefined;
  let current: RaceState | undefined;
  // The lively details stepped beside the drive, never inside it (spec 010 FR-007).
  let lively: LivelyState | undefined;
  let clock: TickClock = createTickClock();
  let paused = false;
  let held = false;
  let running = false;
  // The time of the last frame; undefined until the first frame.
  let last: number | undefined;
  // The menu clock: the sum of the frames' elapsed times.
  let elapsedMs = 0;
  // Set when ticking (re)starts (a new drive, a release, a resume): the next frame that may tick
  // starts from the drive's state with none of the time before it caught up, also when that frame
  // comes after a hidden tab or the restart happens inside its `onFrame`.
  let restart = true;
  const pose: CarPose = {
    tick: 0,
    distance: 0,
    offset: 0,
    heading: 0,
    shake: -1,
    brakeLights: false,
    pursuit: null,
    outOfRace: [],
    pursuer: null,
    arrest: null,
    officer: null,
    fine: null,
    lastTaken: null,
    nitroFull: false,
    radar: null,
    closeStreak: null,
    lively: { speed: 0, rolled: 0, lean: 0, lateralAccel: 0, state: undefined },
  };
  // The trap's officer stepped beside the player's own race (spec 031 FR-007), never a watched one.
  let officer: OfficerState | null = null;
  /** One loop tick of the officer with the car at `car`, moved `across` metres on the last tick. */
  function stepOfficerWith(
    race: RaceState,
    car: { distance: number; offset: number; speed: number },
    across: number,
    tick: number,
  ): void {
    if (race.traffic === null) return;
    officer ??= createOfficer();
    stepOfficer(officer, race.seed, { ...car, across }, tick);
  }
  // The pursuer and the arrest scene stepped beside the drive, never inside it (spec 028).
  let pursuer: PursuerState | null = null;
  let arrest: ArrestState | null = null;
  const fit = (place: number, offset: number): number =>
    stage.fitPursuer ? stage.fitPursuer(place, offset) : offset;

  /** The pursuer after the race stepped to `after` (spec 028 FR-002 to FR-004). */
  function stepPolice(after: RaceState): void {
    if (after.traffic === null) return;
    if (after.result !== null) {
      if (after.result.reason === 'busted' && arrest === null) {
        // Busted by a trap's officer with no pursuit under way: the trap's police car pulls out of
        // its parked place as the scene's pursuer (spec 031 FR-007).
        pursuer = officerPursuer(after) ?? pursuer;
        // The scene's traffic is read once here, at the bust (spec 054 plan D3).
        const traffic = sceneTraffic(after, pursuer?.id ?? null);
        arrest = startArrest(after.tick, bustCar(after), pursuer, traffic);
      }
      return;
    }
    const pursuit = after.police.pursuit;
    const car = after.car;
    if (pursuit !== null && pursuit.start === after.tick) {
      const hit = hitVehicleOf(after);
      pursuer = hit === null ? null : startPursuer(hit, car, pursuit);
      return;
    }
    if (pursuer === null || !drive) return;
    stepPursuer(pursuer, {
      tick: after.tick,
      car,
      pursuit,
      curvature: curvatureAt(drive.path, pursuer.place),
      fit,
    });
    if (!pursuer.shown) pursuer = null;
  }

  /** One loop tick of the arrest scene, with the car's wheels rolling on (spec 028 FR-005). */
  function stepScene(): void {
    if (arrest === null || arrest.over || current === undefined) return;
    stepArrest(arrest, fit);
    // The officer's leap goes on through the scene, with the car as the scene draws it.
    if (officer !== null) {
      const across = arrest.car.offset - arrest.previousCar.offset;
      const car = {
        distance: arrest.car.place,
        offset: arrest.car.offset,
        speed: arrest.car.speed,
      };
      stepOfficerWith(current, car, across, arrest.bustTick + arrest.k);
    }
    if (lively && drive) {
      const car = {
        ...current.car,
        distance: arrest.car.place,
        offset: arrest.car.offset,
        speed: arrest.car.speed,
        heading: headingAt(drive.path, arrest.car.place),
      };
      stepLively(lively, car, arrest.bustTick + arrest.k, false);
    }
  }

  function setDrive(next: Drive | undefined): void {
    drive = next;
    previous = next?.state;
    current = next?.state;
    lively = next ? createLively(next.state.car, next.state.tick) : undefined;
    pursuer = null;
    arrest = null;
    officer = null;
    clock = createTickClock();
    restart = true;
  }
  setDrive(options.drive);

  function tick(count: number): void {
    if (!drive || current === undefined) return;
    for (let i = 0; i < count; i++) {
      // An ended race no longer changes (spec 007): its ticks count the arrest scene instead.
      if (current.result !== null) {
        previous = current;
        stepScene();
        continue;
      }
      previous = current;
      current = drive.step(current);
      if (lively) {
        const white = whiteAt(snowCover(current.weather, current.tick));
        stepLively(lively, current.car, current.tick, white);
      }
      stepPolice(current);
      const across = current.car.offset - previous.car.offset;
      stepOfficerWith(current, current.car, across, current.tick);
    }
  }

  function drawAt(t: number): void {
    if (previous === undefined || current === undefined) stage.redraw();
    else {
      const police = { pursuer, arrest, path: drive?.path ?? null, officer };
      stage.draw(poseBetween(previous, current, t, pose, lively, police));
    }
  }

  function frame(now: number): void {
    requestAnimationFrame(frame);
    const raw = last === undefined ? 0 : now - last;
    last = now;
    // A clock that jumps back or gives no number never freezes, rewinds or races ahead.
    const elapsed = Number.isFinite(raw) && raw > 0 ? raw : 0;
    elapsedMs += elapsed;
    onFrame?.(elapsedMs);
    // An online race follows the room's clock, also while paused (spec 013 FR-006).
    if (drive?.clock && !held && stage.isReady()) {
      const target = drive.clock();
      if (target !== null && current !== undefined) {
        const whole = Math.floor(target);
        if (drive.at) {
          previous = drive.at(whole - 1);
          current = drive.at(whole);
        } else if (current.result !== null) {
          // The arrest scene follows the room's clock (spec 028 research R7).
          const scene: ArrestState | null = arrest;
          if (scene !== null) {
            const target = Math.min(scene.length, whole - scene.bustTick);
            while (!scene.over && scene.k < target) stepScene();
          }
        } else if (whole > current.tick) tick(whole - current.tick);
        drawAt(whole === current.tick ? Math.min(target - whole, 1) : 1);
      } else {
        drawAt(1);
      }
      return;
    }
    // Nothing ticks before the scene is ready, while paused or held; that time is not caught up.
    if (paused || held || !drive || !stage.isReady()) {
      clock = createTickClock();
      drawAt(1);
      return;
    }
    const counted = restart ? 0 : elapsed;
    restart = false;
    const advanced = advanceClock(clock, counted);
    clock = advanced.clock;
    tick(advanced.ticks);
    drawAt(Math.min(clock.carryMs / TICK_MS, 1));
  }

  return {
    start() {
      if (running) return;
      running = true;
      requestAnimationFrame(frame);
    },
    setDrive,
    hold(on) {
      held = on;
      previous = current;
      clock = createTickClock();
      restart = true;
    },
    pause() {
      if (paused) return;
      paused = true;
      previous = current;
      if (stage.isReady()) drawAt(1);
    },
    resume() {
      if (!paused) return;
      paused = false;
      clock = createTickClock();
      restart = true;
    },
    step(ticks) {
      if (!paused || held || !drive) return;
      tick(ticks);
      previous = current;
      drawAt(1);
    },
    state: () => current,
    arrest: () => arrest,
    skipArrest() {
      if (arrest !== null) skipArrest(arrest);
    },
    pursuer: () => pursuer,
    isPaused: () => paused,
    isHeld: () => held,
  };
}
