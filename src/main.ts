import './style.css';
import {
  BARRIER_CONTACT,
  ROAD_EDGE,
  STEER_MAX,
  TICKS_PER_SECOND,
  TOP_SPEED,
  type CarState,
} from './core/car';
import { DAY_TICKS, offsetForShare, timeOfDay } from './core/day-clock';
import { hasControl, isProtected } from './core/crash';
import { relationOf } from './core/overtakes';
import { createRace, type RaceState } from './core/race';
import { trafficBetween } from './core/traffic';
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
import { createAudio, type Audio } from './audio/audio';
import { createTitleDrive } from './core/title-drive';
import { createKeyboard } from './input/keyboard';
import { createMenuInput } from './input/menu-input';
import { createTouch, mergeCommands } from './input/touch';
import { createLoop, raceDrive, titleDriveOf, type Loop } from './loop';
import { frameBetween, frameFor, TITLE_CAMERA, titleAimSide } from './render/framing';
import { hasWebGL2 } from './render/probe';
import { createStage, type Stage } from './render/stage';
import { registerFonts } from './ui/fonts';
import { transitionAt, type TransitionFrame } from './ui/handover';
import { createMenuDom, type MenuDom } from './ui/menu-dom';
import { createScoreboard, type ScoreboardDom } from './ui/scoreboard-dom';
import { hitTest, menuLayout, type MenuScreen } from './ui/menu-layout';
import {
  createScreenState,
  reduceScreen,
  type MenuAction,
  type MenuCue,
  type MenuInput,
  type ScreenState,
} from './ui/screens';
import { loadSettings, saveSettings, type SettingsStorage } from './save/settings-store';
import { stepVolume, type Settings } from './ui/settings';
import { TEXT } from './ui/text';
import { createTouchDom, type TouchDom } from './ui/touch-dom';
import { brakeRect, type TouchArea } from './ui/touch-layout';

const flags = readUrlFlags(window.location.search);
// Randomness is picked here, in the adapter; the game rules only ever receive the seed.
const seed = flags.seed ?? crypto.getRandomValues(new Uint32Array(1))[0] ?? 0;
/** The browser's storage, or undefined where touching `localStorage` itself throws (research R10). */
function deviceStorage(): SettingsStorage | undefined {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}
const storage = deviceStorage();
// The settings kept on the device, read before the first screen is drawn; a first visit takes the browser's language.
let settings: Settings = loadSettings(storage, navigator.languages);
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

/** The vehicles the snapshot lists: centres from 40 m behind to 120 m ahead of the car's. */
const SNAPSHOT_WINDOW = Object.freeze({ behind: 40, ahead: 120 });

/** The snapshot's `race.traffic` block (spec 005 contract). */
function trafficSnapshot(state: RaceState): RaceSnapshot['traffic'] {
  const plan = state.traffic;
  if (plan === null) return { laneSpeeds: [0, 0, 0], vehicles: [] };
  const { car } = state;
  const half = carSize.length / 2;
  const vehicles = trafficBetween(
    plan,
    state.tick,
    car.distance - SNAPSHOT_WINDOW.behind,
    car.distance + SNAPSHOT_WINDOW.ahead,
  ).map((v) => {
    const relation = relationOf(v, car);
    const gap =
      relation === 'ahead'
        ? v.place - v.length / 2 - (car.distance + half)
        : relation === 'behind'
          ? car.distance - half - (v.place + v.length / 2)
          : 0;
    return { ...v, gap, relation };
  });
  return { laneSpeeds: [...plan.laneSpeeds], vehicles };
}

/** The snapshot's `race` block, in metres, metres per second and degrees. */
function raceSnapshot(state: RaceState, paused: boolean, road: RoadPath): RaceSnapshot {
  const { car, lastCommand, crash, overtakes } = state;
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
      control: hasControl(crash, state.tick),
      protected: isProtected(crash, state.tick),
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
    traffic: trafficSnapshot(state),
    overtakes: {
      count: overtakes.count,
      passes: overtakes.passes,
      passedBy: overtakes.passedBy,
    },
    crash: crash.last && { ...crash.last },
  };
}

let stage: Stage | undefined;
let loop: Loop | undefined;
let menuDom: MenuDom | undefined;
let scoreboard: ScoreboardDom | undefined;
/** Set on resize and when the race starts: the scoreboard is laid out in the next race frame. */
let scoreboardStale = true;
let screen: ScreenState = createScreenState();
/** The menu clock now: the loop's summed frame time, 0 until the title screen opens. */
let menuNow = 0;
let reducedMotion = false;
/** Menu-clock ms of Play's action, or null before Play. */
let playAt: number | null = null;
let handoverFrame: TransitionFrame = transitionAt(Number.POSITIVE_INFINITY, false);
/** The sound adapter; never created with `?race=1` nor without WebGL (nothing to listen to). */
let audio: Audio | undefined;
/** The road the race runs on: the one created at load with `?race=1`, a fresh one at Play. */
let racePath = path;
/**
 * The day's debug offset in ticks (spec 004 research R10): every drive (the first screen's picture,
 * the title drive at its opening, the race at Play or at load) starts at `dayStartOffset`, the one
 * that puts tick 0 at `?tod`'s share (0 without it); `__dawn.setTimeOfDay` changes `dayOffset` for
 * the drive on screen. Never part of the race's state.
 */
const dayStartOffset = flags.tod === undefined ? 0 : offsetForShare(0, flags.tod);
let dayOffset = dayStartOffset;

/** A new drive starts its day at `dayStartOffset`. */
function startDay(): void {
  dayOffset = dayStartOffset;
  stage?.setDayOffset(dayOffset);
}

const stageCanvas = document.querySelector<HTMLCanvasElement>('#stage')!;
const handoverCanvas = document.querySelector<HTMLCanvasElement>('#handover')!;
const menuRoot = document.querySelector<HTMLDivElement>('#menu')!;
const keyboard = createKeyboard(window);

/** The menu screen drawn last; the race keeps the title's layout while the menu leaves. */
const menuScreen = (): MenuScreen => (screen.screen === 'race' ? 'title' : screen.screen);
const aspect = (): number => Math.max(window.innerWidth, 1) / Math.max(window.innerHeight, 1);

/** The page has had its first finger touch (spec 006 FR-001); on until a reload. */
let touchOn = false;
let touchDom: TouchDom | undefined;
/** Set on resize, a new race and a side change: the touch controls are laid out in the next frame. */
let touchStale = true;
const isLandscape = (): boolean => window.innerWidth >= window.innerHeight;
let landscape = isLandscape();

/** The screen as the touch controls need it (research R6): the safe area and the race's horizon. */
function measureTouchArea(): TouchArea {
  const width = window.innerWidth;
  const height = window.innerHeight;
  const insets = touchDom?.insets() ?? { top: 0, right: 0, bottom: 0, left: 0 };
  return {
    width,
    height,
    safe: {
      left: insets.left,
      top: insets.top,
      right: width - insets.right,
      bottom: height - insets.bottom,
    },
    horizonY: frameFor(aspect()).horizonShare * height,
    side: settings.brakeSide,
  };
}
let touchArea: TouchArea = measureTouchArea();

/** Whether the race is on top with its camera, after Play's handover (or `?race=1`). */
const raceShown = (): boolean =>
  flags.race || (screen.screen === 'race' && handoverFrame.raceMayTick);

const touch = createTouch(window, {
  onFirstTouch: () => {
    touchOn = true;
    feed({ kind: 'touch' });
    menuDom?.setTouch(true);
    scoreboardStale = true;
    touchStale = true;
  },
  active: () => touchOn && raceShown(),
  area: () => touchArea,
});

/** The race's player: the keys and the fingers merged into one command per tick (FR-001). */
const controls = {
  command: () => mergeCommands(keyboard.command(), touch.command()),
};

/** The brake button's box for the scoreboard to keep clear of, while the touch controls are on. */
function brakeBox() {
  if (!touchOn) return undefined;
  const r = brakeRect(touchArea);
  return { left: r.x, top: r.y, right: r.x + r.width, bottom: r.y + r.height };
}

/** The touch controls on each frame: shown only on the race with touch on, drawn from the fingers. */
function updateTouch(): void {
  if (!touchDom) return;
  const on = touchOn && raceShown();
  touchDom.show(on);
  if (!on) return;
  if (touchStale) {
    touchArea = measureTouchArea();
    touch.relayout(false);
    touchDom.layout(brakeRect(touchArea));
    touchDom.setLabel(TEXT[settings.language].brake);
    touchStale = false;
  }
  touchDom.update(touch.state());
}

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
  const next = createRace(seed);
  loop.setDrive(raceDrive(next, racePath, controls));
  startDay();
  loop.hold(true);
  stage.setPath(racePath);
  stage.setTraffic(next.traffic);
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
      stage.setTraffic(null);
      loop.setDrive(drive);
      startDay();
      loop.start();
      audio?.startTheme();
      return;
    }
    case 'play':
      audio?.fadeOutTheme();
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
    case 'toggleSides':
      settings = { ...settings, brakeSide: settings.brakeSide === 'left' ? 'right' : 'left' };
      touchArea = measureTouchArea();
      touchStale = true;
      scoreboardStale = true;
      break;
  }
  audio?.setVolume(settings.volume);
  audio?.setMuted(settings.muted);
  saveSettings(storage, settings);
  menuDom?.setLabels(settings);
  touchStale = true;
}

function cue(kind: MenuCue): void {
  audio?.cue(kind === 'highlight' ? 'sound.highlight' : 'sound.press');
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

/**
 * The scoreboard on each frame: shown only while the race is on top with its camera (after Play's
 * handover), laid out again after a resize or a new race, its number written from the race state.
 */
function updateScoreboard(): void {
  if (!stage || !loop || !scoreboard) return;
  const onRace = raceShown();
  if (onRace !== scoreboard.isShown()) {
    scoreboard.show(onRace);
    scoreboardStale = true;
  }
  if (!onRace) return;
  if (scoreboardStale) {
    scoreboard.setLanguage(settings.language);
    scoreboard.layout(window.innerWidth, window.innerHeight, stage.view().carSweep, brakeBox());
    scoreboardStale = false;
  }
  scoreboard.setCount(loop.state()?.overtakes.count ?? 0);
}

function fitHandover(): void {
  handoverCanvas.width = stageCanvas.width;
  handoverCanvas.height = stageCanvas.height;
}

if (hasWebGL2()) {
  try {
    stage = createStage(stageCanvas, { seed, path, frame: flags.race ? 'race' : 'title' });
    const { distance, offset, heading } = race.car;
    startDay();
    // On the first screen this is the only picture until the press: it is drawn again once the car
    // has loaded and on resize, with no loop and no timer (FR-001), at the start of its day.
    stage.draw({ tick: race.tick, distance, offset, heading, shake: -1 });
    scoreboard = createScoreboard(document.body);
    touchDom = createTouchDom(document.body);
    touchArea = measureTouchArea();
    if (flags.race) {
      // The loop steps the race on the same road object the stage draws.
      stage.setTraffic(race.traffic);
      void registerFonts();
      loop = createLoop({
        stage,
        drive: raceDrive(race, path, controls),
        onFrame: () => {
          updateScoreboard();
          updateTouch();
        },
      });
      loop.start();
    } else {
      loop = createLoop({
        stage,
        onFrame: (elapsedMs) => {
          menuNow = elapsedMs;
          feed({ kind: 'time', ms: elapsedMs });
          stepHandover();
          menuDom?.update(screen, menuNow, reducedMotion);
          updateScoreboard();
          updateTouch();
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
  // Created now but silent: nothing is fetched or started before the first press's unlock().
  const sound = createAudio({ volume: settings.volume, muted: settings.muted });
  audio = sound;
  document.addEventListener('visibilitychange', () => {
    // Back from hidden, the next press resumes it (FR-005).
    if (document.visibilityState === 'hidden') sound.suspendForHidden();
  });
  createMenuInput(window, {
    onInput: feed,
    buttonAt: (x, y) =>
      screen.screen === 'race'
        ? null
        : hitTest(
            menuLayout(screen.screen, window.innerWidth, window.innerHeight, screen.touch),
            x,
            y,
          ),
    menuOnTop: () => screen.screen !== 'race',
    // Synchronously inside the gesture, before the input that may open the title screen.
    onActivate: () => sound.unlock(),
  });
}

if (stage) {
  const drawn = stage;
  // Also fires on orientation changes and when a phone's browser bar changes height.
  window.addEventListener('resize', () => {
    drawn.resize();
    scoreboardStale = true;
    // The touch controls follow the new area at once; a turned screen drops the joystick (R4).
    const turned = isLandscape() !== landscape;
    landscape = isLandscape();
    touchArea = measureTouchArea();
    touch.relayout(turned);
    touchStale = true;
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

/** The snapshot's `day` block: the rules' time of day of the drive on screen at its tick. */
function daySnapshot(tick: number) {
  const { share, seconds, phase, day } = timeOfDay(tick, dayOffset);
  return { share, seconds, phase, day, offsetShare: dayOffset / DAY_TICKS };
}

/** The snapshot's audio block where no audio is created (`?race=1`). */
const NO_AUDIO = {
  context: 'none',
  music: 'off',
  theme: 'not-fetched',
  lastCue: null,
  cueCount: 0,
} as const;

/** A fresh copy of the audio state: the debug API freezes what it is given. */
function audioSnapshot() {
  if (!audio) return { ...NO_AUDIO };
  const state = audio.state();
  return { ...state, lastCue: state.lastCue && { ...state.lastCue } };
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
    setTimeOfDay: (share) => {
      // The drive on screen keeps its tick; only its day moves (tick 0 on the first screen).
      const tick = running.state()?.tick ?? 0;
      dayOffset = offsetForShare(tick, share);
      stage?.setDayOffset(dayOffset);
      stage?.redraw();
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
      touch: {
        on: touchOn,
        side: settings.brakeSide,
        safeArea: touchDom?.insets() ?? { top: 0, right: 0, bottom: 0, left: 0 },
        ...(touchDom?.view() ?? { brake: null, joystick: null }),
        horizonY: touchArea.horizonY,
      },
      menu: {
        // [] on the race, also while the title's buttons leave after Play (contracts/debug-api.md).
        buttons: onRace
          ? []
          : rects.buttons.map((button) => ({ ...button, rect: { ...button.rect } })),
        logo: rects.logo && { ...rects.logo },
        reducedMotion,
        sinceOpenMs: menuNow - screen.openedAt,
      },
      audio: audioSnapshot(),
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
        ...(scoreboard && { scoreboard: scoreboard.view() }),
      }),
      // On every screen that draws the scene: [] on the title drive's empty road.
      drawnVehicles: stage.drawnVehicles(),
      camera: stage.camera(),
      viewport: { ...viewport, orientation: isLandscape() ? 'landscape' : 'portrait' },
      renderer,
      view: stage.view(),
      day: daySnapshot(state.tick),
      sky: stage.sky(),
    };
  };
  installDebugApi(read, controls);
}
