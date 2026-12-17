import './style.css';
import {
  BARRIER_CONTACT,
  ROAD_EDGE,
  STEER_MAX,
  TICKS_PER_SECOND,
  TOP_SPEED,
  type CarState,
} from './core/car';
import { createRace, type RaceState } from './core/race';
import { ROAD_LAYOUT, startCarPlace } from './core/road';
import {
  MAX_HEADING_DEG,
  createRoadPath,
  curvesUntil,
  headingAt,
  roadAt,
  type RoadPath,
} from './core/road-path';
import {
  installDebugApi,
  type DebugControls,
  type DebugSnapshot,
  type RaceSnapshot,
} from './debug/api';
import { readUrlFlags } from './debug/flags';
import { createKeyboard } from './input/keyboard';
import { createLoop, raceDrive, type Loop } from './loop';
import { hasWebGL2 } from './render/probe';
import { createStage, type Stage } from './render/stage';
import { TEXT, pickLanguage } from './ui/text';

const flags = readUrlFlags(window.location.search);
// Randomness is picked here, in the adapter; the game rules only ever receive the seed.
const seed = flags.seed ?? crypto.getRandomValues(new Uint32Array(1))[0] ?? 0;
const language = pickLanguage(navigator.languages);
const text = TEXT[language];
document.documentElement.lang = language;

const path = createRoadPath(seed);
const race = createRace(seed);
const carSize = startCarPlace(ROAD_LAYOUT);

/** The car as the snapshot's `core.car` gives it: the lane its centre is in, x across, z along. */
function carSnapshot(car: CarState) {
  const { laneCount, laneWidth } = ROAD_LAYOUT;
  const nearest = Math.round((laneCount - 1) / 2 - car.offset / laneWidth);
  const lane = Math.min(laneCount - 1, Math.max(0, nearest));
  return { lane, x: car.offset, z: car.distance, width: carSize.width, length: carSize.length };
}

const DEG = 180 / Math.PI;
/** The curves the snapshot lists: those starting in the first 2000 m. */
const CURVES_UNTIL = 2000;

/** The snapshot's `race` block, in metres, metres per second and degrees. */
function raceSnapshot(state: RaceState, paused: boolean, road: RoadPath): RaceSnapshot {
  const { car, lastCommand } = state;
  const roadHeading = headingAt(road, car.distance);
  return {
    tick: state.tick,
    ticksPerSecond: TICKS_PER_SECOND,
    paused,
    car: {
      speed: car.speed,
      topSpeed: TOP_SPEED,
      distance: car.distance,
      offset: car.offset,
      surface: car.surface,
      angleToRoadDeg: (car.heading - roadHeading) * DEG,
      roadEdge: ROAD_EDGE,
      barrierContact: BARRIER_CONTACT,
    },
    input: { steer: lastCommand.steer, steerMax: STEER_MAX, brake: lastCommand.brake },
    road: {
      at: roadAt(road, car.distance),
      headingDeg: roadHeading * DEG,
      maxHeadingDeg: MAX_HEADING_DEG,
      curves: curvesUntil(road, CURVES_UNTIL).map(({ side, start, length }) => ({
        side,
        start,
        length,
      })),
    },
  };
}

let stage: Stage | undefined;
let loop: Loop | undefined;
if (hasWebGL2()) {
  try {
    stage = createStage(document.querySelector<HTMLCanvasElement>('#stage')!, {
      seed,
      path,
      frame: 'race',
    });
    const { distance, offset, heading } = race.car;
    stage.draw({ distance, offset, heading });
    // The loop steps the race on the same road object the stage draws.
    loop = createLoop({ stage, drive: raceDrive(race, path, createKeyboard(window)) });
    loop.start();
  } catch (error) {
    console.warn('3D is not available in this browser.', error);
  }
}

if (stage) {
  // Also fires on orientation changes and when a phone's browser bar changes height.
  window.addEventListener('resize', stage.resize);
} else {
  const message = document.querySelector<HTMLParagraphElement>('#message')!;
  message.textContent = text.noWebGL;
  message.hidden = false;
}

if (flags.debug) {
  const running = loop;
  const controls: DebugControls | undefined = running && {
    pause: () => running.pause(),
    resume: () => running.resume(),
    step: (ticks) => running.step(ticks),
  };
  const read = (): DebugSnapshot => {
    if (!stage || !loop) return { scene: 'no-webgl', seed, language, ready: false };
    // Fresh objects on every call: the debug API freezes what it is given.
    const { viewport, renderer } = stage.info();
    const state = loop.state() ?? race;
    return {
      scene: 'race',
      seed,
      language,
      ready: stage.isReady(),
      core: {
        road: { ...ROAD_LAYOUT },
        car: carSnapshot(state.car),
        sceneryCount: stage.drawnScenery().length,
      },
      race: raceSnapshot(state, loop.isPaused(), path),
      camera: stage.camera(),
      viewport,
      renderer,
      view: stage.view(),
    };
  };
  installDebugApi(read, controls);
}
