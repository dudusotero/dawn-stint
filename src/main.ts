import './style.css';
import type { CarState } from './core/car';
import { createRace } from './core/race';
import { ROAD_LAYOUT, startCarPlace } from './core/road';
import { createRoadPath } from './core/road-path';
import { installDebugApi, type DebugSnapshot } from './debug/api';
import { readUrlFlags } from './debug/flags';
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

let stage: Stage | undefined;
if (hasWebGL2()) {
  try {
    stage = createStage(document.querySelector<HTMLCanvasElement>('#stage')!, { seed, path });
    const { distance, offset, heading } = race.car;
    stage.draw({ distance, offset, heading });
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
  installDebugApi((): DebugSnapshot => {
    if (!stage) return { scene: 'no-webgl', seed, language, ready: false };
    // Fresh objects on every call: the debug API freezes what it is given.
    const { viewport, renderer } = stage.info();
    return {
      scene: 'race',
      seed,
      language,
      ready: stage.isReady(),
      core: {
        road: { ...ROAD_LAYOUT },
        car: carSnapshot(race.car),
        sceneryCount: stage.drawnScenery().length,
      },
      camera: stage.camera(),
      viewport,
      renderer,
      view: stage.view(),
    };
  });
}
