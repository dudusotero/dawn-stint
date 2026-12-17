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
import { SOUNDS, type SoundKey } from './assets/manifest';
import { createTitleDrive } from './core/title-drive';
import { createKeyboard } from './input/keyboard';
import { createMenuInput } from './input/menu-input';
import { createLoop, raceDrive, titleDriveOf, type Loop } from './loop';
import { frameBetween, frameFor, TITLE_CAMERA, titleAimSide } from './render/framing';
import { hasWebGL2 } from './render/probe';
import { createStage, type Stage } from './render/stage';
import { registerFonts } from './ui/fonts';
import { transitionAt, type TransitionFrame } from './ui/handover';
import { createMenuDom, type MenuDom } from './ui/menu-dom';
import { hitTest, menuLayout, type MenuScreen } from './ui/menu-layout';
import {
  createScreenState,
  reduceScreen,
  type MenuAction,
  type MenuCue,
  type MenuInput,
  type ScreenState,
} from './ui/screens';
import { defaultSettings, stepVolume, type Settings } from './ui/settings';
import { TEXT } from './ui/text';

const flags = readUrlFlags(window.location.search);
// Randomness is picked here, in the adapter; the game rules only ever receive the seed.
const seed = flags.seed ?? crypto.getRandomValues(new Uint32Array(1))[0] ?? 0;
// Settings for the visit (saved on the device from slice 3 on); the language starts from the browser's.
let settings: Settings = defaultSettings(navigator.languages);
document.documentElement.lang = settings.language;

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
let menuDom: MenuDom | undefined;
let screen: ScreenState = createScreenState();
/** The menu clock now: the loop's summed frame time, 0 until the title screen opens. */
let menuNow = 0;
let reducedMotion = false;
/** Menu-clock ms of Play's action, or null before Play. */
let playAt: number | null = null;
let handoverFrame: TransitionFrame = transitionAt(Number.POSITIVE_INFINITY, false);
/** The cues asked for (the audio adapter plays them from slice 3 on). */
let lastCue: { key: SoundKey; hasFile: boolean } | null = null;
let cueCount = 0;
/** The road the race runs on: the one created at load with `?race=1`, a fresh one at Play. */
let racePath = path;

const stageCanvas = document.querySelector<HTMLCanvasElement>('#stage')!;
const handoverCanvas = document.querySelector<HTMLCanvasElement>('#handover')!;
const menuRoot = document.querySelector<HTMLDivElement>('#menu')!;
const keyboard = createKeyboard(window);

/** The menu screen drawn last; the race keeps the title's layout while the menu leaves. */
const menuScreen = (): MenuScreen => (screen.screen === 'race' ? 'title' : screen.screen);
const aspect = (): number => Math.max(window.innerWidth, 1) / Math.max(window.innerHeight, 1);

function titleFrame() {
  const a = aspect();
  return frameFor(a, { ...TITLE_CAMERA, aimSide: titleAimSide(a) });
}

/** Play's action: the title's last picture over the race at rest, then the camera glide (research R4). */
function startHandover(): void {
  if (!stage || !loop) return;
  playAt = screen.now;
  const context = handoverCanvas.getContext('2d');
  if (context) {
    stage.copyTo(context);
    handoverCanvas.style.opacity = '1';
    handoverCanvas.hidden = false;
  }
  racePath = createRoadPath(seed);
  loop.setDrive(raceDrive(createRace(seed), racePath, keyboard));
  loop.hold(true);
  stage.setPath(racePath);
  handoverFrame = transitionAt(0, reducedMotion);
  stage.setFrame(reducedMotion ? 'race' : titleFrame());
}

/** Runs the handover's frame at the menu clock now; ends it once the race may tick. */
function stepHandover(): void {
  if (!stage || !loop || playAt === null || handoverFrame.raceMayTick) return;
  handoverFrame = transitionAt(menuNow - playAt, reducedMotion);
  const { overlayOpacity, cameraT, raceMayTick } = handoverFrame;
  handoverCanvas.style.opacity = String(overlayOpacity);
  if (overlayOpacity <= 0) handoverCanvas.hidden = true;
  if (raceMayTick) {
    stage.setFrame('race');
    loop.hold(false);
  } else if (!reducedMotion) {
    stage.setFrame(frameBetween(titleFrame(), frameFor(aspect()), cameraT));
  }
}

function act(action: MenuAction): void {
  switch (action) {
    case 'openTitle': {
      if (!stage || !loop) return;
      const drive = titleDriveOf(createTitleDrive(seed));
      stage.setPath(drive.path);
      loop.setDrive(drive);
      loop.start();
      return;
    }
    case 'play':
      startHandover();
      return;
    case 'openOptions':
    case 'back':
      return;
    case 'toggleLanguage':
      settings = { ...settings, language: settings.language === 'en' ? 'pt' : 'en' };
      document.documentElement.lang = settings.language;
      break;
    case 'volumeDown':
    case 'volumeUp':
      settings = {
        ...settings,
        volume: stepVolume(settings.volume, action === 'volumeUp' ? 1 : -1),
      };
      break;
    case 'toggleMute':
      settings = { ...settings, muted: !settings.muted };
      break;
  }
  menuDom?.setLabels(settings);
}

function cue(kind: MenuCue): void {
  const key: SoundKey = kind === 'highlight' ? 'sound.highlight' : 'sound.press';
  lastCue = { key, hasFile: SOUNDS[key].url !== null };
  cueCount += 1;
}

function feed(input: MenuInput): void {
  const fromFirst = screen.screen === 'first';
  const step = reduceScreen(screen, input);
  screen = step.state;
  if (step.cue) cue(step.cue);
  if (step.action) act(step.action);
  // The first screen has no loop: draw the menu's change at once, also the title screen's first frame.
  if (fromFirst) menuDom?.update(screen, menuNow, reducedMotion);
}

function fitHandover(): void {
  handoverCanvas.width = stageCanvas.width;
  handoverCanvas.height = stageCanvas.height;
}

if (hasWebGL2()) {
  try {
    stage = createStage(stageCanvas, { seed, path, frame: flags.race ? 'race' : 'title' });
    const { distance, offset, heading } = race.car;
    // On the first screen this is the only picture until the press: it is drawn again once the car
    // has loaded and on resize, with no loop and no timer (FR-001).
    stage.draw({ distance, offset, heading });
    if (flags.race) {
      // The loop steps the race on the same road object the stage draws.
      loop = createLoop({ stage, drive: raceDrive(race, path, keyboard) });
      loop.start();
    } else {
      loop = createLoop({
        stage,
        onFrame: (elapsedMs) => {
          menuNow = elapsedMs;
          feed({ kind: 'time', ms: elapsedMs });
          stepHandover();
          menuDom?.update(screen, menuNow, reducedMotion);
        },
      });
    }
  } catch (error) {
    console.warn('3D is not available in this browser.', error);
  }
}

if (stage && !flags.race) {
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  reducedMotion = motion.matches;
  motion.addEventListener('change', (event) => {
    reducedMotion = event.matches;
  });
  void registerFonts();
  menuDom = createMenuDom(menuRoot);
  menuDom.setLabels(settings);
  menuDom.layout(menuScreen(), window.innerWidth, window.innerHeight);
  menuDom.update(screen, menuNow, reducedMotion);
  fitHandover();
  createMenuInput(window, {
    onInput: feed,
    buttonAt: (x, y) =>
      screen.screen === 'race'
        ? null
        : hitTest(menuLayout(screen.screen, window.innerWidth, window.innerHeight), x, y),
    menuOnTop: () => screen.screen !== 'race',
    // The audio unlock comes with slice 3.
    onActivate: () => undefined,
  });
}

if (stage) {
  const drawn = stage;
  // Also fires on orientation changes and when a phone's browser bar changes height.
  window.addEventListener('resize', () => {
    drawn.resize();
    if (!menuDom) return;
    // Resizing the overlay clears it: keep the title's copied frame through the cross-fade.
    if (handoverFrame.phase !== 'crossfade') fitHandover();
    menuDom.layout(menuScreen(), window.innerWidth, window.innerHeight);
    if (screen.screen === 'first') {
      drawn.redraw();
      menuDom.update(screen, menuNow, reducedMotion);
    }
  });
} else {
  const message = document.querySelector<HTMLParagraphElement>('#message')!;
  message.textContent = TEXT[settings.language].noWebGL;
  message.hidden = false;
}

if (flags.debug) {
  const running = loop;
  const controls: DebugControls | undefined = running && {
    pause: () => running.pause(),
    resume: () => running.resume(),
    step: (ticks) => {
      // Nothing drives on the first screen, and the race holds during Play's handover.
      if (screen.screen === 'first' && !flags.race) return;
      if (playAt !== null && !handoverFrame.raceMayTick) return;
      running.step(ticks);
    },
  };
  const read = (): DebugSnapshot => {
    const { language } = settings;
    if (!stage || !loop) return { scene: 'no-webgl', seed, language, ready: false };
    // Fresh objects on every call: the debug API freezes what it is given.
    const { viewport, renderer } = stage.info();
    const scene = flags.race ? 'race' : screen.screen;
    const rects = menuDom?.rects() ?? { buttons: [], logo: null };
    const state = loop.state() ?? race;
    const onRace = scene === 'race';
    const titleOn = scene === 'title' || scene === 'options';
    return {
      scene,
      seed,
      language,
      ready: stage.isReady(),
      settings: { ...settings },
      menu: {
        // [] on the race, also while the title's buttons leave after Play (contracts/debug-api.md).
        buttons: onRace
          ? []
          : rects.buttons.map((button) => ({ ...button, rect: { ...button.rect } })),
        logo: rects.logo && { ...rects.logo },
        reducedMotion,
        sinceOpenMs: menuNow - screen.openedAt,
      },
      audio: { context: 'none', music: 'off', theme: 'not-fetched', lastCue, cueCount },
      ...(titleOn && {
        titleDrive: {
          tick: state.tick,
          distance: state.car.distance,
          speed: state.car.speed,
          offset: state.car.offset,
          surface: state.car.surface,
        },
      }),
      transition: {
        phase: handoverFrame.phase,
        sinceActionMs: playAt === null ? 0 : menuNow - playAt,
        overlayOpacity: handoverFrame.overlayOpacity,
        cameraT: handoverFrame.cameraT,
      },
      ...(onRace && {
        core: {
          road: { ...ROAD_LAYOUT },
          car: carSnapshot(state.car),
          sceneryCount: stage.drawnScenery().length,
        },
        race: raceSnapshot(state, loop.isPaused(), racePath),
      }),
      camera: stage.camera(),
      viewport,
      renderer,
      view: stage.view(),
    };
  };
  installDebugApi(read, controls);
}
