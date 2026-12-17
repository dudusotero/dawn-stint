/**
 * The game loop adapter: reads the clock on each animation frame, turns the elapsed real time into
 * fixed ticks of the race (`advanceClock`), gives each tick one input command from the keyboard and
 * draws the car's pose between the last two ticks. The race itself stays in the core; this module
 * only decides when it steps and what is drawn.
 */
import { advanceClock, createTickClock, TICK_MS, type TickClock } from './core/ticks';
import { stepRace, type InputCommand, type RaceState } from './core/race';
import type { RoadPath } from './core/road-path';
import type { CarPose, Stage } from './render/stage';

export interface LoopOptions {
  /** The race at its start (`createRace(seed)`). */
  readonly race: RaceState;
  /** The race's road: the same object the stage draws, so both see the same lazily built road. */
  readonly path: RoadPath;
  /** Gives the command of one tick; called exactly once per tick. */
  readonly keyboard: { command(): InputCommand };
  readonly stage: Pick<Stage, 'draw' | 'isReady'>;
}

export interface Loop {
  /** Starts requesting animation frames; the first tick waits for `stage.isReady()`. */
  start(): void;
  /** Stops ticking and draws the current tick exactly. Does nothing when already paused. */
  pause(): void;
  /** Continues from the same state with the clock restarted from now. Does nothing when running. */
  resume(): void;
  /** While paused: runs `ticks` ticks, then draws once. While running: does nothing. */
  step(ticks: number): void;
  /** The current race state. */
  state(): RaceState;
  isPaused(): boolean;
}

/** The car's pose between two ticks, `t` from 0 (previous) to 1 (current). */
function poseBetween(previous: RaceState, current: RaceState, t: number): CarPose {
  const a = previous.car;
  const b = current.car;
  return {
    distance: a.distance + (b.distance - a.distance) * t,
    offset: a.offset + (b.offset - a.offset) * t,
    heading: a.heading + (b.heading - a.heading) * t,
  };
}

export function createLoop(options: LoopOptions): Loop {
  const { path, keyboard, stage } = options;
  let previous = options.race;
  let current = options.race;
  let clock: TickClock = createTickClock();
  let paused = false;
  let running = false;
  // The time of the last frame that ticked (or waited); undefined until the first frame.
  let last: number | undefined;

  function tick(count: number): void {
    for (let i = 0; i < count; i++) {
      previous = current;
      current = stepRace(current, keyboard.command(), path);
    }
  }

  function drawExact(): void {
    stage.draw(poseBetween(current, current, 1));
  }

  function frame(now: number): void {
    requestAnimationFrame(frame);
    if (paused) return;
    if (!stage.isReady()) {
      // Nothing ticks before the scene is ready; the time spent loading is not caught up.
      last = now;
      return;
    }
    const raw = last === undefined ? 0 : now - last;
    last = now;
    // A clock that jumps back or gives no number never freezes or rewinds the race.
    const elapsed = Number.isFinite(raw) && raw > 0 ? raw : 0;
    const advanced = advanceClock(clock, elapsed);
    clock = advanced.clock;
    tick(advanced.ticks);
    stage.draw(poseBetween(previous, current, Math.min(clock.carryMs / TICK_MS, 1)));
  }

  return {
    start() {
      if (running) return;
      running = true;
      requestAnimationFrame(frame);
    },
    pause() {
      if (paused) return;
      paused = true;
      previous = current;
      if (stage.isReady()) drawExact();
    },
    resume() {
      if (!paused) return;
      paused = false;
      clock = createTickClock();
      last = performance.now();
    },
    step(ticks) {
      if (!paused) return;
      tick(ticks);
      previous = current;
      drawExact();
    },
    state: () => current,
    isPaused: () => paused,
  };
}
