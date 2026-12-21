/**
 * The game loop adapter (research R12): reads the clock on each animation frame, gives the frame
 * hook the menu clock, turns the elapsed real time into fixed ticks of the drive running now (the
 * title drive or the race, `advanceClock`) and draws the car's pose between the last two ticks. The
 * rules stay in the core; this module only decides when the drive steps and what is drawn.
 */
import { advanceClock, createTickClock, TICK_MS, type TickClock } from './core/ticks';
import { hasControl } from './core/crash';
import { brakeLightsOn } from './render/lamps';
import { stepRace, type InputCommand, type RaceState } from './core/race';
import type { RoadPath } from './core/road-path';
import { stepTitleDrive, type TitleDrive } from './core/title-drive';
import { snowCover } from './core/weather';
import { createLively, stepLively, type LivelyState } from './render/lively';
import type { CarPose, Stage } from './render/stage';
import { whiteAt } from './render/weather-look';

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
  readonly stage: Pick<Stage, 'draw' | 'redraw' | 'isReady'>;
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
  // The police pursuit (spec 026), drawn from the drawn tick.
  pose.pursuit = current.police.pursuit;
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
    lively: { speed: 0, rolled: 0, lean: 0, lateralAccel: 0, state: undefined },
  };

  function setDrive(next: Drive | undefined): void {
    drive = next;
    previous = next?.state;
    current = next?.state;
    lively = next ? createLively(next.state.car, next.state.tick) : undefined;
    clock = createTickClock();
    restart = true;
  }
  setDrive(options.drive);

  function tick(count: number): void {
    if (!drive || current === undefined) return;
    for (let i = 0; i < count; i++) {
      previous = current;
      current = drive.step(current);
      if (lively) {
        const white = whiteAt(snowCover(current.weather, current.tick));
        stepLively(lively, current.car, current.tick, white);
      }
    }
  }

  function drawAt(t: number): void {
    if (previous === undefined || current === undefined) stage.redraw();
    else stage.draw(poseBetween(previous, current, t, pose, lively));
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
    isPaused: () => paused,
    isHeld: () => held,
  };
}
