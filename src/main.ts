import { CARS, CAR_IDS, steppedCar, type CarId } from './assets/cars';
import { PALETTE, playerColor } from './assets/palette';
import './style.css';
import {
  BARRIER_CONTACT,
  ROAD_EDGE,
  STEER_MAX,
  TICKS_PER_SECOND,
  TOP_SPEED,
  type CarState,
  releaseRate,
  steerShare,
} from './core/car';
import {
  earnedByDays,
  trackRace,
  trackTick,
  type AchievementId,
  type Tracking,
} from './core/achievements';
import { DAY_TICKS, offsetForShare, timeOfDay } from './core/day-clock';
import { hasControl, isProtected } from './core/crash';
import { relationOf } from './core/overtakes';
import { vehicleRole } from './core/roles';
import { isBetterResult, resultNow } from './core/days';
import { IDLE_OUT_TICKS, WARN_TICKS, isDriven } from './core/idle';
import { dailyEarned, dailySeed, dateKey, nextDaily, sameDate, type DailyDate } from './core/daily';
import { placeAt, placeNow } from './core/places';
import { createRace, type RaceOptions, type RaceState } from './core/race';
import { difficulty, roadDayAt } from './core/difficulty';
import { PHASE_AT } from './core/lane-change';
import { canistersBetween, nitroTicksLeft } from './core/nitro';
import { STRETCH_LENGTH, nextTrap, officerOf, pursuitUnderWay, trapOf } from './core/police';
import { CHANGE_WINDOW_TICKS, changesInWindow, trafficBetween } from './core/traffic';
import {
  dayOf,
  dayStretches,
  nextStretch,
  snowCover,
  stretchTicks,
  weatherAt,
  type Stretch,
  type WeatherPlan,
} from './core/weather';
import { ROAD_LAYOUT, startCarPlace } from './core/road';
import {
  MAX_HEADING_DEG,
  createRoadPath,
  curvesUntil,
  ensureRoad,
  headingAt,
  roadAt,
  type RoadPath,
} from './core/road-path';
import {
  installDebugApi,
  type AchievementsSnapshot,
  type DebugControls,
  type DailySnapshot,
  type DebugSnapshot,
  type FullScreenSnapshot,
  type OnlineSnapshot,
  type RacePlaceSnapshot,
  type RaceSnapshot,
} from './debug/api';
import { readUrlFlags } from './debug/flags';
import { createAudio, type Audio } from './audio/audio';
import { createTitleDrive } from './core/title-drive';
import { createKeyboard } from './input/keyboard';
import { createMenuInput } from './input/menu-input';
import { createTouch, mergeCommands } from './input/touch';
import { createLoop, raceDrive, titleDriveOf, type Drive, type Loop } from './loop';
import {
  clearShare,
  endFade,
  ghostPlace,
  inDrawnStretch,
  ghostsToShow,
  GHOST_OPACITY,
  STALE_OPACITY,
  type Place,
} from './net/ghost';
import { createListSession } from './net/list-session';
import { MARKER_TALL, layoutMarkers, markerText, type Box } from './net/markers';
import { SHOW_MS, quickKey, type QuickId } from './net/quick';
import { isValidNickname, normalizeNickname, shownNickname } from './net/nickname';
import { isFull, listView } from './net/open-rooms';
import { statusOf, type RaceParams, type RoomView, type Status } from './net/protocol';
import { resumeOf, stepOnline, type Resume } from './net/resume';
import { MAX_PLAYERS, isRoomCode } from './net/room';
import {
  NEUTRAL,
  createSession,
  ghostStale,
  randomCode,
  savedRoom,
  type GhostState,
} from './net/session';
import {
  dayOut,
  daysOf,
  markOf,
  onlineEarned,
  raceOutcome,
  winnerOf,
  type End,
  type Entry,
  type Mark,
} from './net/standings';
import {
  followNext,
  followed,
  watchKey,
  watchRace,
  type WatchAction,
  type WatchedCar,
} from './net/watch';
import { MAX_GHOSTS, type GhostDraw } from './render/ghosts';
import { createOnlineDom, type Label, type Marker, type OnlineDom } from './ui/online-dom';
import { frameBetween, frameFor, TITLE_CAMERA, titleAimSide } from './render/framing';
import { hasWebGL2 } from './render/probe';
import { closedShare, momentsAt } from './render/closed-sky';
import { MENU_HOLD_TICKS, skyTick } from './render/menu-sky';
import { createStage, type CarPose, type Stage } from './render/stage';
import { registerFonts } from './ui/fonts';
import { transitionAt, type TransitionFrame } from './ui/handover';
import { createSpeedLinesDom, type SpeedLinesDom } from './ui/speed-lines-dom';
import { speedLines } from './render/nitro-look';
import { createMenuDom, type MenuButtonView, type MenuDom } from './ui/menu-dom';
import { createScoreboard, type ScoreboardDom } from './ui/scoreboard-dom';
import { createCloseMarksView, createTanksView, fullPass } from './ui/nitro-tanks';
import { hitTest, menuLayout, PANEL_PAD_PX, type MenuScreen } from './ui/menu-layout';
import {
  createScreenState,
  reduceScreen,
  type MenuAction,
  type MenuCue,
  type MenuInput,
  type ScreenState,
} from './ui/screens';
import { loadSettings, saveSettings, type SettingsStorage } from './save/settings-store';
import { createAchievementsStore } from './save/achievements-store';
import { loadBest, saveBest, type BestResult } from './save/best-store';
import {
  loadDaily,
  loadDailyText,
  parseDaily,
  saveDaily,
  serializeDaily,
  type DailyRecord,
} from './save/daily-store';
import {
  createRecorder,
  finish,
  record,
  trackAt,
  trackEnd,
  type GhostRecorder,
  type TrackPlace,
} from './save/ghost-track';
import { createAchievementsDom, type AchievementsDom } from './ui/achievements-dom';
import { MIN_ITEM_PX, achievementsLayout } from './ui/achievements-layout';
import {
  NO_AWARDS,
  AWARD_MS,
  addAwards,
  awardInSky,
  awardLayout,
  stepAwards,
  type AwardPlace,
} from './ui/award';
import { createAwardDom, type AwardDom } from './ui/award-dom';
import { createFineDom, type FineDom } from './ui/fine-dom';
import { createCloseWordDom, type CloseWordDom } from './ui/close-word-dom';
import { closeWordLayout, createCloseWordLayout, sizesFrom } from './ui/close-word-layout';
import {
  TOTAL_PX,
  closeTotalLook,
  closeWordLook,
  createCloseTotalLook,
  createCloseWordLook,
} from './render/close-look';
import { gapAcross } from './core/close-passes';
import { createRadarSignDom, type RadarSignDom } from './ui/radar-sign-dom';
import {
  RADAR_SIGN_FORMS,
  discCounts,
  nearDisc,
  radarSignLayout,
  type Disc,
} from './ui/radar-sign-layout';
import { createPhotoDom, type PhotoDom } from './ui/photo-dom';
import {
  photoLayout,
  photoPlaceFor,
  skyPhotoLayout,
  uprightPhone,
  type PhotoPlace,
} from './ui/photo-layout';
import { PHOTO_TICKS, createRadarLook, photoLook, radarLook } from './render/radar-look';
import {
  createSkipPointer,
  endStep,
  skipClick,
  skipPointerDown,
  skipPointerUp,
} from './ui/arrest-flow';
import { CAPTION_PX, captionLayout } from './ui/arrest-layout';
import { createArrestDom, type ArrestDom } from './ui/arrest-dom';
import { boardRace } from './ui/arrest-board';
import { captionOpacity, ownSide } from './render/arrest';
import { movedVehicles } from './render/arrest-traffic';
import {
  mainNoticePlace,
  noticeEntering,
  policeNotices,
  secondNoticePlace,
  type NoticePlace,
} from './ui/fine-layout';
import {
  NO_CRASHES,
  countCrashes,
  endReason,
  endTip,
  newBestFlag,
  reasonText,
  tipText,
  type CrashDay,
  type EndReason,
  type EndTipId,
} from './ui/end-reason';
import {
  SIGN_FACE_COLOUR,
  SIGN_TEXT,
  contrastRatio,
  createTrapSignDom,
  type TrapSignDom,
} from './ui/trap-sign-dom';
import { OFFICER_SIZE, type Trap } from './core/police';
import { CAMERA_FLASH_TICKS } from './render/police-look';
import type { Box as CssBox } from './ui/scoreboard-layout';
import {
  bestLine,
  missingLineText,
  noticeTexts,
  NOTICE_MS,
  noticeLength,
  playerRows,
  stillThereText,
  quickText,
  resultRows,
  shareText,
  photoTexts,
  scoreboardTexts,
  standingsTexts,
  type NoticeTexts,
} from './ui/format';
import {
  MIN_ROW_PX,
  MAX_ROWS_PX,
  MISSING_LINE_EMS,
  menuButtonLayout,
  missingLineLayout,
  stillThereLayout,
  noticeLayout,
  quickButtonLayout,
  raceMenuLayout,
  type RaceMenuLayout,
  quickChoiceLayout,
  rowsLayout,
  standingsLayout,
  stripAvoidList,
  watchLayout,
  type WatchLayout,
} from './ui/online-layout';
import { createResultDom, type ResultDom } from './ui/result-dom';
import { createOnlineLinesDom, type OnlineLinesDom } from './ui/online-lines-dom';
import { missingLine, type CarIdle, type MissingLine } from './net/closing';
import { createStandingsDom, type StandingsDom } from './ui/standings-dom';
import type { CountLineView } from './ui/count-line-dom';
import { createRaceQuickDom, type RaceQuickDom } from './ui/quick-dom';
import {
  MENU_CLOSED,
  reduceRaceMenu,
  type RaceMenuButton,
  type RaceMenuInput,
  type RaceMenuState,
} from './ui/race-menu';
import { createRaceMenuDom, type RaceMenuDom } from './ui/race-menu-dom';
import { createWatchDom, type ShownRow, type WatchDom } from './ui/watch-dom';
import { mayPause } from './ui/pause';
import { hasTrophy } from './ui/trophy';
import {
  createTips,
  hiddenByCrash,
  stepTips,
  tipContent,
  tipOnScreen,
  type TipForm,
  type TipId,
  type TipsState,
} from './ui/tips';
import { createTipsDom, type TipsDom } from './ui/tips-dom';
import { countLook, goalLook, goalText, markText, GOAL_END_TICK, COUNT_END_TICK } from './ui/count';
import { createCountDom, type CountDom } from './ui/count-dom';
import { sizeClass, startLayout, type StartLayout } from './ui/start-layout';
import { stepVolume, type Settings } from './ui/settings';
import { ACHIEVEMENT_TEXT, TEXT } from './ui/text';
import {
  countLine,
  countSeconds,
  joinedPlayers,
  lobbyStart,
  rematchButton,
  standingsLine,
  type RoomLine,
} from './ui/room-line';
import { countRoomRace, earnsBestOfThree, type RoomRaces } from './net/room-races';
import { drawFunny } from './net/funny';
import { drawAgain, openJoin, typedIn, type JoinState } from './ui/join-view';
import { pendingView } from './ui/online-pending';
import {
  afterSheet,
  aloneAfter,
  failedPath,
  inviteText,
  labelMsLeft,
  needsShare,
  pressedLabel,
  wasSent,
  type InviteFrom,
  type InvitePath,
  type InviteShare,
} from './ui/invite';
import { createTouchDom, type TouchDom } from './ui/touch-dom';
import { blockInstallPrompt, createFullScreen, type FullScreen } from './ui/full-screen-dom';
import { brakeRect, nitroRect, ringOverhang, type Rect, type TouchArea } from './ui/touch-layout';

const flags = readUrlFlags(window.location.search);
// Randomness is picked here, in the adapter; the game rules only ever receive the seed.
const randomSeed = (): number => crypto.getRandomValues(new Uint32Array(1))[0] ?? 0;
const seed = flags.seed ?? randomSeed();
/**
 * The seed of the race on top, or of the last one: the load's seed for the first race of the page,
 * a new one for every later race unless `?seed` fixes them all (spec 007 FR-005, research R8).
 */
let raceSeed = seed;
let racesCreated = 0;
/** Day 1's target with `?target` (debug only), else the rules' default. */
const raceOptions: RaceOptions = flags.target === undefined ? {} : { target: flags.target };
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
// No automatic install bar over a race (spec 040): from the page's load, on every page.
blockInstallPrompt(window);
document.documentElement.lang = settings.language;
/** The best result kept on the device, or for the visit where storage is blocked (spec 007 FR-006). */
let best: BestResult | null = loadBest(storage);
/** The achievements earned on the device; what the saved best already gives comes in silence (spec 021). */
const achievements = createAchievementsStore(storage);
if (best) achievements.earn(earnedByDays(best.days));
/** What the achievements' rules remember of the race this page drives, or null with none. */
let tracking: Tracking | null = null;
/** The tick of the last full pass of the race this page drives (spec 035 FR-003), or null. */
let lastFullPass: number | null = null;
/** The scoreboard's nitro tanks, written in place each frame (spec 035 FR-008). */
const tanksOut = createTanksView();
const marksOut = createCloseMarksView();
/** The notices waiting and the one showing. */
let awards = NO_AWARDS;
/** The tips are due on the race on top: no race had ended on the device when it started (FR-004). */
let tipsDue = false;
/** The page's tips done, in order (spec 049 FR-004): carried to every race of the page, never saved. */
let tipsDone: readonly TipId[] = [];
/** The tips of the race this page drives, stepped in `raceTick`, or null with none. */
let tips: TipsState | null = null;
/** The crashes on the race day under way of the race this page drives (spec 050 FR-003). */
let crashDay: CrashDay = NO_CRASHES;
/** This page sent a quick message (spec 049 FR-003): the quick messages tip is done. */
let quickSent = false;

/** The race of the day on top (spec 043), beside the race and never in it, or null for any other. */
interface DailyRun {
  /** The device's local date when it was created: its road and the day's best it belongs to. */
  readonly date: DailyDate;
  readonly seed: number;
  /** The day's best when it started, raced as its ghost (FR-004), or null on a date's first try. */
  readonly ghost: DailyRecord | null;
  /** This try's places (FR-003). */
  readonly recorder: GhostRecorder;
  readonly car: CarId;
  /** Its end was counted (once, FR-005). */
  ended: boolean;
}
let daily: DailyRun | null = null;
/** The day's best as this page last read or saved it, so blocked storage keeps it for the visit. */
let dailyBest: DailyRecord | null = parseDaily(loadDailyText(storage));
/** What the race of the day that just ended left for its result: the day's best, and whether it beat it. */
let dailyEnd: { readonly best: DailyRecord; readonly beat: boolean } | null = null;

/** The device's local calendar date now, read here in the adapter only (FR-001). */
function todayDate(): DailyDate {
  const now = new Date();
  return { year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate() };
}

/** The day's best of `date`: the saved one, or this visit's where storage kept nothing newer. */
function dailyOf(date: DailyDate): DailyRecord | null {
  const saved = loadDaily(storage, date);
  const kept = dailyBest !== null && sameDate(dailyBest.date, date) ? dailyBest : null;
  if (kept === null) return saved;
  return saved === null || kept.improvements >= saved.improvements ? kept : saved;
}

/**
 * The race of the day (FR-001): the date read now, its seed, the day's best as its ghost and a
 * recorder for this try. `?seed` and the debug start flags never change it.
 */
function newDailyRace(): { race: RaceState; path: RoadPath } {
  const date = todayDate();
  raceSeed = dailySeed(date);
  racesCreated += 1;
  tipsDue = best === null;
  const racePath = createRoadPath(raceSeed);
  const race = createRace(raceSeed, { path: racePath });
  const recorder = createRecorder();
  record(recorder, race.car, race.tick);
  const ghost = dailyOf(date);
  daily = { date, seed: raceSeed, ghost, recorder, car: chosenCar(), ended: false };
  dailyEnd = null;
  if (ghost) stage?.loadCars([ghost.car]);
  return { race, path: racePath };
}

/**
 * A new race at sunrise on its own road: its seed, its tips; never decides a rule. With `?day`
 * (debug only, spec 011 FR-007) it starts at that day's sunrise.
 */
function newRace(dailyOn = false): { race: RaceState; path: RoadPath } {
  if (dailyOn) return newDailyRace();
  daily = null;
  dailyEnd = null;
  raceSeed = racesCreated === 0 || flags.seed !== undefined ? seed : randomSeed();
  racesCreated += 1;
  tipsDue = best === null;
  const racePath = createRoadPath(raceSeed);
  const options = flags.day === undefined ? raceOptions : { ...raceOptions, startDay: flags.day };
  // `?close` (debug only, spec 039 FR-008): the start marks.
  const race = createRace(raceSeed, { ...options, path: racePath, closeMarks: flags.close });
  // `?nitro` (debug only, spec 035 FR-007): the start count, on the plain state before its first tick.
  const nitro =
    flags.nitro === undefined || race.nitro === null
      ? race.nitro
      : { ...race.nitro, count: flags.nitro };
  return { race: { ...race, nitro }, path: racePath };
}

// With `?race=1` this is the first race; otherwise only the first screen's picture, so Play's race
// is still the first of the page, on the load's seed.
const first = flags.race ? newRace() : null;
const path = first?.path ?? createRoadPath(seed);
const race = first?.race ?? createRace(seed, raceOptions);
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
/** The lane changes the snapshot lists as upcoming: vehicles up to 400 m ahead (spec 025). */
const UPCOMING_AHEAD = 400;

/** The snapshot's `race.traffic` block (spec 005 contract). */
function trafficSnapshot(state: RaceState): RaceSnapshot['traffic'] {
  const plan = state.traffic;
  if (plan === null) return { laneSpeeds: [0, 0, 0], vehicles: [], upcoming: [] };
  const { car } = state;
  const half = carSize.length / 2;
  // The ids out of the race are no longer part of it (spec 028 FR-001).
  const out = state.police.outOfRace;
  const vehicles = trafficBetween(
    plan,
    state.tick,
    car.distance - SNAPSHOT_WINDOW.behind,
    car.distance + SNAPSHOT_WINDOW.ahead,
  )
    .filter((v) => !out.includes(v.id))
    .map((v) => {
      const relation = relationOf(v, car);
      const gap =
        relation === 'ahead'
          ? v.place - v.length / 2 - (car.distance + half)
          : relation === 'behind'
            ? car.distance - half - (v.place + v.length / 2)
            : 0;
      return { ...v, gap, relation, role: vehicleRole(v), sideGap: gapAcross(car, v) };
    });
  // Spec 025: the changes about to signal, from the current window and the next.
  const upcoming = [];
  const window = Math.floor(state.tick / CHANGE_WINDOW_TICKS);
  for (const w of [window, window + 1]) {
    // Where the car would be at the window's first tick at its speed now.
    const at = car.distance + (car.speed * (w * CHANGE_WINDOW_TICKS - state.tick)) / 60;
    for (const c of changesInWindow(plan, w, at - SNAPSHOT_WINDOW.behind, at + UPCOMING_AHEAD)) {
      const signalAt = c.start + PHASE_AT.signal;
      if (signalAt <= state.tick) continue;
      upcoming.push({ id: c.id, from: c.from, to: c.to, start: c.start, signalAt });
    }
  }
  return { laneSpeeds: [...plan.laneSpeeds], vehicles, upcoming };
}

/** A stretch of day `day` for the snapshot. */
function stretchSnapshot(stretch: Stretch, day: number) {
  return { startSecond: stretch.start, endSecond: stretch.end, ...stretchTicks(stretch, day) };
}

/** The snapshot's `race.weather` block (specs 009 and 018 contracts). */
function weatherSnapshot(state: RaceState): RaceSnapshot['weather'] {
  const plan = state.weather;
  if (plan === null) return null;
  const { day } = dayOf(state.tick);
  const stretches = dayStretches(plan.seed, day);
  const now = weatherAt(plan, state.tick);
  const next = nextStretch(plan, state.tick);
  const cover = snowCover(plan, state.tick);
  return {
    now,
    cover,
    snow: stretchSnapshot(stretches.snow, day),
    fog: stretchSnapshot(stretches.fog, day),
    next: {
      ...next,
      ticksUntil: next.startTick - state.tick,
      secondsUntil: (next.startTick - state.tick) / TICKS_PER_SECOND,
    },
    sky: skyMomentsSnapshot(plan, state.tick),
    handling: {
      steerShare: steerShare(cover),
      release: 'turn',
      turnDegPerSecond: releaseRate(cover) * DEG,
      sliding: state.car.slideTo !== null,
    },
  };
}

/** The snapshot's `race.weather.sky` block (spec 053): the share at `tick` and the day's moments. */
function skyMomentsSnapshot(plan: WeatherPlan, tick: number) {
  const { moments, day } = momentsAt(plan, tick);
  const first = (day - 1) * DAY_TICKS;
  const at = (seconds: number) => ({ seconds, tick: first + seconds * TICKS_PER_SECOND });
  return {
    share: closedShare(plan, tick),
    closeStart: at(moments.closeStart),
    closed: at(moments.closed),
    openStart: at(moments.openStart),
    open: at(moments.open),
  };
}

/** The curves that start within `CURVES_UNTIL` metres ahead of `distance`, with their sharpest radius. */
function curvesAhead(road: RoadPath, distance: number): RaceSnapshot['curvesAhead'] {
  ensureRoad(road, distance + CURVES_UNTIL);
  const curves: RaceSnapshot['curvesAhead'][number][] = [];
  for (const seg of road.segments) {
    if (seg.start >= distance + CURVES_UNTIL) break;
    if (seg.kind !== 'curve' || seg.start < distance) continue;
    curves.push({
      side: seg.side === 1 ? 'left' : 'right',
      start: seg.start,
      length: seg.length,
      sharpestRadius: 1 / Math.abs(seg.peakCurvature),
    });
  }
  return curves;
}

/** The rules' place at the car (spec 042 contract, `race.place`); never `?place=`. */
function placeSnapshot(state: RaceState): RacePlaceSnapshot {
  const at = placeAt(state.seed, state.car.distance);
  const changing = at.from !== at.to;
  const toChange = changing ? 0 : at.nextChange - state.car.distance;
  return {
    now: placeNow(at),
    from: at.from,
    to: at.to,
    share: at.share,
    slot: at.slot,
    changing,
    toChange,
    ticksToChange: Math.ceil((toChange / TOP_SPEED) * TICKS_PER_SECOND),
    next: placeAt(state.seed, at.nextChange + 1).to,
  };
}

/** The Still there warning and the missing-km line as drawn (spec 047's contract). */
function linesSnapshot(): Pick<DebugSnapshot, 'stillThere' | 'missingLine'> {
  const drawn = onlineLinesDom?.view() ?? { warning: null, line: null };
  const rectOf = (r: Box) => ({ x: r.x, y: r.y, width: r.width, height: r.height });
  const warning = shownWarning;
  const line = shownLine;
  return {
    stillThere: warning && {
      shown: drawn.warning !== null,
      n: warning.n,
      text: warning.text,
      rect: drawn.warning ? rectOf(drawn.warning.rect) : { x: 0, y: 0, width: 0, height: 0 },
      px: drawn.warning?.px ?? 0,
      opacity: drawn.warning?.opacity ?? 0,
    },
    missingLine: line && {
      shown: drawn.line !== null,
      kind: line.line.kind,
      whose: line.line.whose,
      own: line.line.kind === 'pass',
      tenths: line.line.kind === 'stopped' ? null : line.line.tenths,
      seconds: line.line.kind === 'stopped' ? line.line.seconds : null,
      text: line.text,
      best: { ...line.line.best },
      rect: drawn.line ? rectOf(drawn.line.rect) : { x: 0, y: 0, width: 0, height: 0 },
      px: drawn.line?.px ?? 0,
      opacity: drawn.line?.opacity ?? 0,
      lines: drawn.line?.lines ?? 1,
      waitsForScene: lineWaits,
    },
  };
}

/** The idle count and the mark of an online race (spec 047's contract), else null. */
function idleSnapshot(state: RaceState): RaceSnapshot['idle'] {
  if (watch !== null) {
    // The followed player's, from their away car or their latest status.
    const car = watch.number === null ? null : session.carIdle(watch.number);
    if (car === null) return null;
    return {
      count: car.idle,
      ever: car.driven || car.mark.distance !== 0,
      driven: car.driven,
      mark: { ...car.mark },
      warnAt: WARN_TICKS,
      outAt: IDLE_OUT_TICKS,
    };
  }
  const { idle } = state;
  if (!idle) return null;
  return {
    count: idle.count,
    ever: idle.ever,
    driven: isDriven(idle),
    mark: { ...idle.mark },
    warnAt: WARN_TICKS,
    outAt: IDLE_OUT_TICKS,
  };
}

/** The snapshot's `race` block, in metres, metres per second and degrees. */
function raceSnapshot(state: RaceState, paused: boolean, road: RoadPath): RaceSnapshot {
  const { car, lastCommand, crash, overtakes } = state;
  const roadHeading = headingAt(road, car.distance);
  return {
    tick: state.tick,
    place: placeSnapshot(state),
    ticksPerSecond: TICKS_PER_SECOND,
    paused,
    playerPaused: screen.paused,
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
    input: {
      steer: lastCommand.steer,
      steerMax: STEER_MAX,
      brake: lastCommand.brake,
      nitro: lastCommand.nitro === true,
      held: lastHeld,
    },
    idle: idleSnapshot(state),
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
    weather: weatherSnapshot(state),
    crash: crash.last && { ...crash.last },
    day: state.day && { ...state.day },
    difficulty: state.day && { ...difficulty(state.day.number), target: state.day.target },
    roadDay: roadDayAt(car.distance),
    curvesAhead: curvesAhead(road, car.distance),
    police: policeRaceSnapshot(state),
    ...nitroSnapshot(state),
    close: state.close && {
      ...state.close,
      open: state.close.open.map((stretch) => ({ ...stretch })),
      last: state.close.last && { ...state.close.last },
      chain: { ...state.close.chain },
      ended: state.close.ended && { ...state.close.ended },
    },
    status: state.result === null ? 'running' : 'ended',
    result: state.result && { ...state.result },
  };
}

/** The nitro and the canisters near the car (spec 033's contract). */
function nitroSnapshot(state: RaceState): Pick<RaceSnapshot, 'nitro' | 'canisters'> {
  const { nitro, car } = state;
  if (nitro === null) return { nitro: null, canisters: [] };
  const left = nitroTicksLeft(nitro, state.tick);
  return {
    nitro: { ...nitro, active: left > 0, ticksLeft: left },
    canisters: canistersBetween(state.seed, car.distance - 20, car.distance + 300).map((c) => ({
      id: c.id,
      place: c.place,
      lane: c.lane,
      offset: c.offset,
      gap: c.place - car.distance,
      taken: c.id === nitro.lastTaken,
    })),
  };
}

/** The race's police in the snapshot (spec 026's contract). */
function policeRaceSnapshot(state: RaceState): RaceSnapshot['police'] {
  const { pursuit, fines, lastFine, lastPass, officerHit, stretch } = state.police;
  const busted = state.result?.reason === 'busted';
  const underWay = !busted && pursuitUnderWay(pursuit, state.tick);
  const trap = state.traffic === null ? null : nextTrap(state.seed, state.car.distance);
  return {
    pursuit: pursuit && {
      ...pursuit,
      ticksLeft: underWay ? pursuit.end - state.tick : 0,
      underWay,
    },
    nextTrap: trap && { ...trap, ahead: trap.place - state.car.distance },
    fines,
    lastFine: lastFine && { ...lastFine },
    outOfRace: [...state.police.outOfRace],
    lastPass: lastPass && { ...lastPass },
    stretch: trapStretchSnapshot(state, stretch),
    officerHit,
    nextOfficer: trap && officerSnapshot(trap, state.car.distance),
  };
}

/** The controlled stretch under way (spec 036's contract). */
function trapStretchSnapshot(
  state: RaceState,
  stretch: RaceState['police']['stretch'],
): RaceSnapshot['police']['stretch'] {
  const trap = stretch && trapOf(state.seed, stretch.roadDay);
  if (stretch === null || trap === null) return null;
  return {
    roadDay: stretch.roadDay,
    start: trap.place - STRETCH_LENGTH,
    top: stretch.top,
    over: stretch.top > trap.limit,
    toLine: trap.place - state.car.distance,
  };
}

/** The next trap's officer as the rules place it (spec 031's contract). */
function officerSnapshot(trap: Trap, distance: number) {
  const officer = officerOf(trap);
  return {
    roadDay: officer.roadDay,
    place: officer.place,
    offset: officer.offset,
    along: officer.size,
    across: officer.size,
    ahead: officer.place - distance,
  };
}

/** The police as drawn (spec 026's contract), or null on a drive with no traffic. */
function policeSnapshot(drawn: Stage): DebugSnapshot['police'] {
  const state = loop?.state();
  if (!state || state.traffic === null) return null;
  const view = drawn.police();
  const rect = (r: { left: number; top: number; right: number; bottom: number } | null) =>
    r && { x: r.left, y: r.top, width: r.right - r.left, height: r.bottom - r.top };
  const label = trapSignDom?.view() ?? null;
  const scene = loop?.arrest() ?? null;
  const caption = arrestDom?.view() ?? null;
  return {
    pursuer: { ...view.pursuer, rect: rect(view.pursuer.rect) },
    scene: scene && {
      tick: scene.k,
      stop: scene.stop,
      length: scene.length,
      bustTick: scene.bustTick,
      skipped: scene.skipped,
      over: scene.over,
      car: { ...scene.car },
      aim: scene.aim,
      caption: {
        text: TEXT[settings.language].busted,
        rect: caption && { ...caption.rect },
        opacity: caption?.opacity ?? 0,
        px: CAPTION_PX,
      },
      pursuerId: loop?.pursuer()?.id ?? null,
      plan: {
        wait: scene.wait,
        side: scene.side > 0 ? 'left' : 'right',
        otherShoulder: scene.side !== ownSide(scene.from),
      },
      moved:
        scene.traffic === null
          ? []
          : movedVehicles(scene.traffic).map((m) => ({
              id: m.id,
              along: m.d,
              across: m.a,
              kind: m.kind,
              braking: m.braking,
            })),
    },
    flashing: [...view.flashing],
    trapCar: { shown: view.trapCar.shown, rect: rect(view.trapCar.rect) },
    stretchMark: { ...view.stretchMark, rect: rect(view.stretchMark.rect) },
    sign: {
      shown: label !== null,
      ahead: view.sign?.ahead ?? null,
      rect: rect(view.sign?.rect ?? null),
      belowHorizon:
        view.sign !== null &&
        view.sign.rect.top > touchArea.horizonY &&
        view.sign.rect.bottom <= window.innerHeight &&
        view.sign.rect.left >= 0 &&
        view.sign.rect.right <= window.innerWidth,
      limit: { text: label?.limit.text ?? TEXT[settings.language].limit, px: label?.limit.px ?? 0 },
      plate: {
        text: label?.plate.text ?? TEXT[settings.language].radarPlate,
        px: label?.plate.px ?? 0,
      },
      contrast: label?.contrast ?? contrastRatio(SIGN_TEXT, SIGN_FACE_COLOUR),
      opacity: label?.opacity ?? 1,
    },
    officer: view.officer && {
      roadDay: view.officer.roadDay,
      place: view.officer.place,
      offset: view.officer.offset,
      footprint: { along: OFFICER_SIZE, across: OFFICER_SIZE },
      shown: view.officer.rect !== null,
      pose: view.officer.pose,
      drawnOffset: view.officer.drawnOffset,
      everOverlapped: view.officer.everOverlapped,
      heightPx: view.officer.rect ? view.officer.rect.bottom - view.officer.rect.top : 0,
      rect: rect(view.officer.rect),
    },
    flash: {
      count: view.flash.count,
      ticksLeft:
        state.police.lastFine === null
          ? 0
          : Math.max(0, state.police.lastFine.tick + CAMERA_FLASH_TICKS - state.tick),
      rect: rect(view.flash.rect),
      screenShare: view.flash.screenShare,
    },
  };
}

/**
 * The notice in the fine notice's place as drawn (spec 026's, 028's and 031's contracts): `fine`
 * gives whichever notice holds the place, `getaway` only spec 028's.
 */
function policeNoticeSnapshot(kind: 'fine' | 'getaway'): DebugSnapshot['fineNotice'] {
  const state = loop?.state();
  if (!state || !fineDom) return null;
  const { main, second } = policeNotices(state.police, state.result, state.tick);
  // During a pursuit the fine notice stands in the second place (spec 050 FR-001).
  const chased = main?.kind === 'pursuit';
  const shown = chased ? (kind === 'fine' ? second : null) : main;
  const view = chased ? fineDom.secondView() : fineDom.view();
  if (!view || shown === null || (kind === 'getaway' && shown.kind !== kind)) return null;
  const { text, rect, px } = view;
  return {
    kind: shown.kind as 'fine' | 'ok' | 'getaway',
    text,
    rect: { ...rect },
    ticksLeft: shown.ticksLeft,
    px,
  };
}

/** The result's reason as drawn (spec 050 contracts/debug-api.md). */
function resultReasonSnapshot(rect: Rect | null): NonNullable<DebugSnapshot['result']>['reason'] {
  const state = loop?.state();
  const reason = state ? endReason(state) : null;
  if (reason === null || rect === null) return null;
  return { kind: reason.kind, text: reasonText(reason, settings.language), rect };
}

/** The pursuit notice and its getaway as drawn (spec 050 contracts/debug-api.md). */
function pursuitNoticeSnapshot(): DebugSnapshot['pursuitNotice'] {
  const state = loop?.state();
  const view = fineDom?.view() ?? null;
  if (!state || !view || watch !== null) return null;
  const { main, second } = policeNotices(state.police, state.result, state.tick);
  if (main === null || (main.kind !== 'pursuit' && main.kind !== 'getaway')) return null;
  const drawnSecond = fineDom?.secondView() ?? null;
  return {
    kind: main.kind,
    text: view.text,
    seconds: main.kind === 'pursuit' ? (main as { seconds: number }).seconds : null,
    ticksLeft: main.ticksLeft,
    rect: { ...view.rect },
    px: view.px,
    opacity: view.opacity,
    entering: view.entering,
    second:
      second !== null && drawnSecond !== null
        ? { kind: second.kind, text: drawnSecond.text, rect: { ...drawnSecond.rect } }
        : null,
    secondWaits: second !== null && secondWaits,
  };
}

let stage: Stage | undefined;
let loop: Loop | undefined;
let menuDom: MenuDom | undefined;
/** Full screen (spec 040), with the menus. */
let fullScreen: FullScreen | undefined;
let scoreboard: ScoreboardDom | undefined;
let speedLinesDom: SpeedLinesDom | undefined;
let resultDom: ResultDom | undefined;
let tipsDom: TipsDom | undefined;
/** The rolling start's count and the day's goal (spec 049 FR-002). */
let countDom: CountDom | undefined;
/** Set on resize and when a race starts: the count, the goal and the tip are laid out again. */
let tipStale = true;
/** The race tick of the last pose drawn: the count, the goal and the tip follow it. */
let drawnTick = 0;
/** The last start layout, its key, and why the tip is hidden now (for the snapshot). */
let startPlaced: StartLayout | null = null;
let startKey = '';
let tipHidden: 'crash' | 'notice' | null = null;
let awardDom: AwardDom | undefined;
/** The police (spec 026): the fine's notice and the text of a speed trap's sign. */
let fineDom: FineDom | undefined;
/** The Still there warning and the missing-km line over an online race (spec 047). */
let onlineLinesDom: OnlineLinesDom | undefined;
/** What they show now, for the snapshot. */
let shownWarning: { readonly n: number; readonly text: string } | null = null;
let shownLine: { readonly line: MissingLine; readonly text: string } | null = null;
let closeWordDom: CloseWordDom | undefined;
/** The radar as seen (spec 037): the large warning in the sky and the photo of the fine. */
let radarSignDom: RadarSignDom | undefined;
let photoDom: PhotoDom | undefined;
/** The radar's state as the warning last read it, written in place. */
const radarNow = createRadarLook();
/** The photo's place, laid out when a photo appears and after a resize. */
let photoPlace: PhotoPlace | null = null;
let photoFor: object | null = null;
let photoStale = true;
/** The bottom of the sky notice the photo was placed under, or null (#211). */
let photoUnder: number | null = null;
/** The fine whose photo has no room anywhere: the written notice stands in its stead (spec 038 FR-005). */
let photoNone: object | null = null;
/**
 * Which place holds the fine's written notice (spec 038 FR-006: the strips keep clear of it): the
 * main one, or the second one during a pursuit (spec 050 FR-001).
 */
let fineNoticeIn: 'main' | 'second' | null = null;
/** The photo shows: an achievement's notice waits for it (spec 037 plan D12). */
let photoOn = false;
/** The sun's and the moon's discs on screen, rewritten in place. */
const discs: { x: number; y: number; r: number }[] = [
  { x: 0, y: 0, r: 0 },
  { x: 0, y: 0, r: 0 },
];
let trapSignDom: TrapSignDom | undefined;
/** The arrest scene's caption (spec 028 FR-005). */
let arrestDom: ArrestDom | undefined;
/** What waits for the arrest scene's end: the result, or online the notice and watching (FR-007). */
let afterScene: (() => void) | null = null;
/** The ended race whose best was saved (once per race, on the frame after its end, FR-006). */
let savedEnd: object | null = null;
/** Keys that skipped the arrest scene: their repeats and release reach nothing (FR-006). */
const skipKeys = new Set<string>();
/** Keys held now, from the window's own events, so a key held since the bust never skips. */
const heldKeys = new Set<string>();
let heldAtBust: ReadonlySet<string> = new Set();
/** The pointer that skipped the scene: its release and click reach nothing. */
const skipPointer = createSkipPointer();
/** The scene was skipped by a pointer: the result takes the tap guard (spec 017). */
let skippedByTap = false;
let achievementsDom: AchievementsDom | undefined;
/** The list of achievements is on screen. */
let achievementsOn = false;
/** Whether the race on top set a new best, for the result screen's mark. */
let newBest = false;
/** Set on resize and when the race starts: the scoreboard is laid out in the next race frame. */
let scoreboardStale = true;
/** The car's sweep on screen, as the scoreboard was laid out for it last. */
let raceSweep: Box = { x: 0, y: 0, width: 0, height: 0 };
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

/**
 * Spec 053: the sky's hold, `MENU_HOLD_TICKS` from the title screen's opening (the menu stays at
 * dawn), null once a race's weather is set. The stage holds the same value.
 */
let skyHold: number | null = null;

/** Holds the sky at the menu's look, or lets it follow the drive (a race). */
function holdSky(hold: number | null): void {
  skyHold = hold;
  stage?.setSkyHold(hold);
}

/** A new drive starts its day at `dayStartOffset`. */
function startDay(): void {
  dayOffset = dayStartOffset;
  stage?.setDayOffset(dayOffset);
}

const stageCanvas = document.querySelector<HTMLCanvasElement>('#stage')!;
const handoverCanvas = document.querySelector<HTMLCanvasElement>('#handover')!;
const menuRoot = document.querySelector<HTMLDivElement>('#menu')!;
// Space is the nitro only while the player's race is on screen with no menu over it (spec 033).
const keyboard = createKeyboard(
  window,
  () => raceShown() && watch === null && raceMenu.view === null,
);

/** The menu screen drawn last; the race keeps its layout while that menu leaves. */
let lastMenu: MenuScreen = 'first';
const menuScreen = (): MenuScreen =>
  screen.screen === 'race' || screen.screen === 'online' ? lastMenu : screen.screen;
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
const raceShown = (): boolean => flags.race || screen.screen === 'race';

const touch = createTouch(window, {
  onFirstTouch: () => {
    touchOn = true;
    feed({ kind: 'touch' });
    menuDom?.setTouch(true);
    scoreboardStale = true;
    touchStale = true;
  },
  active: () => touchOn && raceShown() && watch === null,
  area: () => touchArea,
  // During an online race the pause button is the Menu button (spec 023 FR-006).
  onPause: () =>
    onlineRaceOnTop() ? void menuInput({ kind: 'toggle' }) : feed({ kind: 'pause', by: 'button' }),
});

/** Whether the player may pause the race on top now (spec 017 FR-001), read live. */
const canPause = (): boolean =>
  mayPause({
    onTop: screen.screen === 'race',
    online: onlineRace,
    noMenu: flags.race,
    ended: loop?.state()?.result != null,
  });

/** The race's player: the keys and the fingers merged into one command per tick (FR-001). */
const controls = {
  command: () => {
    const command = mergeCommands(keyboard.command(), touch.command());
    // A control held, as the adapters gave it, for the snapshot (spec 047); never in the state.
    lastHeld = command.held === true;
    // While the online race menu is open its buttons take the presses, never the nitro (spec 033).
    return raceMenu.view !== null && command.nitro ? { ...command, nitro: false } : command;
  },
};
/** The last tick's command held a steering, brake or nitro control (spec 047's `race.input.held`). */
let lastHeld = false;

/**
 * The brake button and the nitro button above it (spec 033), one box for the scoreboard, the
 * notices and the markers to keep clear of, while the touch controls are on.
 */
function brakeBox() {
  if (!touchOn || watch !== null) return undefined;
  const r = brakeRect(touchArea);
  const n = nitroRect(touchArea);
  return {
    left: Math.min(r.x, n.x),
    top: n.y,
    right: Math.max(r.x + r.width, n.x + n.width),
    bottom: r.y + r.height,
  };
}

/** The pause button's place by the brake (spec 017 FR-002), clear of what the race shows. */
function pausePlace(area: TouchArea): Rect {
  const avoid = [ringOverhang(area)];
  if (stage) avoid.push(toRect(stage.view().carSweep));
  if (scoreboard) avoid.push(toRect(scoreboard.view().rect));
  return quickButtonLayout(area, avoid);
}

/** The touch controls on each frame: shown only on the race with touch on, drawn from the fingers. */
function updateTouch(): void {
  if (!touchDom) return;
  const on = touchOn && raceShown() && watch === null;
  touchDom.show(on);
  if (!on) return;
  if (touchStale) {
    const area = measureTouchArea();
    const pause = flags.race ? null : onlineRace ? menuPlace(area) : pausePlace(area);
    touchArea = { ...area, pause };
    touch.relayout(false);
    touchDom.layout(brakeRect(touchArea), pause, onlineRace, nitroRect(touchArea));
    const text = TEXT[settings.language];
    touchDom.setLabels(text.brake, onlineRace ? text.menu : text.pause, text.nitro);
    touchStale = false;
  }
  touchDom.setNitroKept(loop?.state()?.nitro?.count ?? 0);
  touchDom.update(touch.state());
}

function titleFrame() {
  const a = aspect();
  return frameFor(a, { ...TITLE_CAMERA, aimSide: titleAimSide(a) });
}

/** Play's action: the title's last picture over the race at rest, then the camera glide (research R4). */
function startHandover(dailyOn = false): void {
  if (!stage || !loop) return;
  playAt = screen.now;
  const context = handoverCanvas.getContext('2d');
  if (context) {
    stage.copyTo(context);
    handoverCanvas.style.opacity = '1';
    handoverCanvas.hidden = false;
  }
  // The race ticks from the press: the car rolls under the fading picture (spec 049 FR-002).
  startRace(dailyOn);
  handoverFrame = transitionAt(0, reducedMotion);
  stage.setFrame(reducedMotion ? 'race' : titleFrame());
}

/** A new race on a fresh road, at sunrise, drawn from the next frame (Play and Race again). */
function startRace(dailyOn = false): void {
  if (!stage || !loop) return;
  const { race: next, path: nextPath } = newRace(dailyOn);
  racePath = nextPath;
  tracking = trackRace(next);
  lastFullPass = null;
  awards = NO_AWARDS;
  tips = createTips(tipsDone, next);
  crashDay = NO_CRASHES;
  loop.setDrive(raceDrive(next, racePath, controls, raceTick));
  startDay();
  stage.setPath(racePath);
  stage.setTraffic(next.traffic);
  stage.setWeather(next.weather);
  holdSky(null);
  stage.setCarShown(true);
  scoreboardStale = true;
  touchStale = true;
  tipStale = true;
  // The race of the day's result has Share (spec 043 FR-006).
  feed({ kind: 'daily', on: daily !== null });
}

/**
 * Every tick of a race this page drives reaches the race's sounds (spec 012 FR-004) and the
 * achievements' rules (spec 021 FR-002), which read it and change nothing of it.
 */
function raceTick(before: RaceState, after: RaceState): void {
  audio?.raceTick(before, after);
  // The ghost's record of this try (spec 043 FR-003): places, never keys.
  if (daily !== null && !daily.ended) record(daily.recorder, after.car, after.tick);
  if (fullPass(before, after)) lastFullPass = after.tick;
  crashDay = countCrashes(crashDay, before, after);
  if (tips !== null) {
    const inputs = { due: tipsDue, online: onlineRace, watching: watch !== null, quickSent };
    tips = stepTips(tips, before, after, after.lastCommand, inputs);
    tipsDone = tips.done;
  }
  if (tracking === null) return;
  const step = trackTick(tracking, before, after);
  tracking = step.tracking;
  earn(step.earned);
}

/** Saves what was just earned, at once, and announces what is new (spec 021 FR-003, FR-004). */
function earn(ids: readonly AchievementId[]): void {
  if (ids.length > 0) awards = addAwards(awards, achievements.earn(ids));
}

/** What the room's table gives this player once their own race is over (spec 021 FR-002). */
function earnOnline(): void {
  const you = session.you();
  const room = session.room();
  if (ownRacing || room === null || !room.players.find((p) => p.n === you)?.raced) return;
  const entries = session.entries() ?? [];
  earn(onlineEarned(entries, you));
  // "Best of three" (spec 051 FR-008): the room's races this page raced to an end that counts.
  const kind = entries.find((entry) => entry.n === you)?.end?.kind ?? null;
  if (room.race !== null)
    roomRaces = countRoomRace(roomRaces, room.code, room.race.id, kind, room.seed);
  if (earnsBestOfThree(roomRaces)) earn(['bestOfThree']);
}

/** Where an achievement's notice can show now, or null while it has to wait (spec 021 FR-004). */
function awardPlace(): AwardPlace | null {
  if (awards.queue.length === 0 || isHidden()) return null;
  if (screen.screen === 'result') return standingsOn ? 'standings' : 'result';
  if (screen.screen !== 'race' || !raceShown() || photoOn || notice !== null) return null;
  // The count and the goal hold the screen's middle first (spec 049 research R13).
  if (startOn()) return null;
  if (watch) return 'watch';
  // In the sky (the small upright phones) it waits while the radar warning holds that band, as it
  // does for the photo (spec 041 plan D10); the warning was placed on the frame before.
  if (radarHeld !== null && awardSky()) return null;
  // A fine's text or "Radar: OK" on the sky's second line holds the band under the first (#211).
  if (skySecond !== null && awardSky()) return null;
  return 'race';
}

/** Whether the race's notice goes in the sky now (spec 041 FR-005, plan D9). */
function awardSky(): boolean {
  if (!scoreboard) return false;
  const width = awardDom?.rect()?.width;
  return awardInSky(touchArea, raceSweep, toRect(scoreboard.view().rect), awardAvoid(), width);
}

/** The touch buttons the race's notice keeps clear of. */
function awardAvoid(): Box[] {
  const avoid: Box[] = [];
  // The police notices are placed first in the frame and hold their places (spec 050 R5), then a
  // first race's tip, placed on this frame before the achievement's notice (#211).
  avoid.push(...noticeBoxes);
  const tip = tipsDom?.view()?.rect;
  if (tip) avoid.push(tip);
  const brake = brakeBox();
  if (brake) avoid.push(toRect(brake));
  const buttons = [touchArea.pause, onlineRace ? raceQuick?.view().button : null];
  for (const button of buttons) if (touchOn && button) avoid.push(button);
  return avoid;
}

/** The notice's box for its `width`, beside the road or in the out notice's place (FR-005). */
function awardRect(width: number): Box {
  if (watch) {
    const viewport = { width: window.innerWidth, height: window.innerHeight };
    const { x, y, ...out } = noticeLayout(
      viewport,
      touchArea.horizonY,
      shownRowsBox,
      touchArea.safe,
    );
    return { x: Math.round(x + (out.width - width) / 2), y, width, height: out.height };
  }
  const board = scoreboard ? toRect(scoreboard.view().rect) : raceSweep;
  const place = awardLayout(
    touchArea,
    width,
    raceSweep,
    board,
    awardAvoid(),
    visibleDiscs(),
    awardSkyX,
    skyLine,
  );
  awardSkyX = place.where === 'sky' ? place.x : null;
  return place;
}

/** The sky notice's x on the frame before, kept while it stays clear of the discs (spec 041). */
let awardSkyX: number | null = null;
let awardSkyId: string | undefined;

/** The achievements' notices on each frame, one at a time (spec 021 FR-004, FR-005). */
function updateAward(): void {
  awards = stepAwards(awards, menuNow, awardPlace());
  const { place, queue } = awards;
  const id = place === null ? undefined : queue[0];
  const name = id ? ACHIEVEMENT_TEXT[settings.language][id].name : '';
  if (id !== awardSkyId) awardSkyX = null; // each notice is placed afresh, then kept
  awardSkyId = id;
  awardDom?.set(place === 'race' || place === 'watch' ? name : '', awardRect);
  resultDom?.setAward(place === 'result' ? name : '');
  standingsDom?.setAward(place === 'standings' ? name : '');
}

/**
 * The main notice's place for its `width` (spec 026 FR-006, spec 050 FR-001, #211): beside the
 * scoreboard, else in the sky's first line on an upright screen; decided before the tips and an
 * achievement's notice, which keep clear of it.
 */
function mainPlace(width: number): NoticePlace {
  const board = scoreboard ? toRect(scoreboard.view().rect) : raceSweep;
  return mainNoticePlace(touchArea, width, raceSweep, board, fineAvoid(), visibleDiscs(), skyLineX);
}

/** The second place for a fine notice during a pursuit, clear of the main one, or null (R4). */
function secondPlace(width: number, main: Box | null): NoticePlace | null {
  const board = scoreboard ? toRect(scoreboard.view().rect) : raceSweep;
  const avoid = main ? [...fineAvoid(), main] : fineAvoid();
  // In the sky it goes under the lowest of the main notice and the photo (#211).
  const photo = photoOn && photoPlace?.where === 'sky' ? photoPlace.rect : null;
  const under = photo && (skyLine === null || photo.y > skyLine.y) ? photo : skyLine;
  return secondNoticePlace(touchArea, width, raceSweep, board, avoid, visibleDiscs(), under);
}

/**
 * What the notices beside the scoreboard keep clear of besides the sweep and the board: the brake
 * and nitro buttons, the pause or Menu and quick messages buttons and the photo (spec 050 FR-001).
 * A first race's tip and an achievement's notice are placed after them and keep clear of them.
 */
function fineAvoid(): Box[] {
  const avoid: Box[] = [];
  const brake = brakeBox();
  if (brake) avoid.push(toRect(brake));
  const buttons = [touchArea.pause, onlineRace ? raceQuick?.view().button : null];
  for (const button of buttons) if (touchOn && button) avoid.push(button);
  // The photo of the fine keeps its place (spec 037 FR-006).
  if (photoOn && photoPlace) avoid.push(photoPlace.rect);
  return avoid;
}

/** The main notice in the sky's first line this frame, else null (#211). */
let skyLine: Rect | null = null;
/** Its x, kept while it stays clear of the sun's and the moon's discs. */
let skyLineX: number | null = null;
/** The second place's notice in the sky's line under it this frame, else null. */
let skySecond: Rect | null = null;
/**
 * The police notices, the photo and the radar warning placed this frame, which the tips and an
 * achievement's notice keep clear of (#211).
 */
let noticeBoxes: Box[] = [];
/** The pursuit whose notice has entered (its fade played), or null. */
let enteredPursuit: number | null = null;
/** A fine notice due during a pursuit found no clear second place this frame. */
let secondWaits = false;

/** The sign's text shows while its board is this near, metres ahead of the car's centre. */
const SIGN_LABEL_AHEAD = 60;

/**
 * The police on each frame (spec 026): the fine's notice for 180 ticks of the race from the fine,
 * on the player's own race only, and the text of a speed trap's sign over its board as last drawn,
 * kept below the horizon line.
 */
/** The snapshot's `nitro` block (spec 033 contract): the look as last drawn. */
function nitroLookSnapshot(view: Stage): DebugSnapshot['nitro'] {
  const { flames, fovDeg, widen } = view.nitro();
  return { flames, fovDeg, widen, speedLines: speedLinesDom?.count() ?? 0 };
}

// The word of a close pass (spec 039 FR-004): its look and place, written in place each frame.
const closeLook = createCloseWordLook();
const closePlace = createCloseWordLayout();
// The chain's total (spec 052 FR-005) in the word's element, and which of the two it shows now.
const totalLook = createCloseTotalLook();
const TOTAL_SIZES: readonly number[] = [TOTAL_PX];
let closeShows: 'word' | 'total' | null = null;
/** The text drawn, made again only when its kind, number or language changes. */
const closeText = { key: '', text: '' };

function closeTextFor(kind: 'word' | 'total', n: number): string {
  const key = `${settings.language}:${kind}:${n}`;
  if (key !== closeText.key) {
    const text = TEXT[settings.language];
    closeText.key = key;
    closeText.text =
      kind === 'total'
        ? text.closeTotal.replace('{n}', String(n))
        : n >= 2
          ? text.closeChain.replace('{n}', String(n))
          : text.closeWord;
  }
  return closeText.text;
}
const closeAvoid: (CssBox | null)[] = [];
const boxOf = (r: Rect | null | undefined): CssBox | null =>
  r ? { left: r.x, top: r.y, right: r.x + r.width, bottom: r.y + r.height } : null;

/**
 * The word at the car on each frame (spec 039 FR-004, FR-006, plan D9, D10, D17): the player's own
 * race only, never while watching, gone at once once the race ended; beside the car on the passed
 * side, clear of the road ahead, the board, the touch buttons, the photo and the written notice.
 * Spec 052 (FR-004 to FR-006): the word carries the chain's ×n at its size, stepping down where it
 * has no place; with no word, a chain of 3 or more that ended by time shows its total there.
 */
function updateCloseWord(): void {
  if (!stage || !loop || !closeWordDom) return;
  const state = loop.state();
  const own = raceShown() && state !== undefined && watch === null;
  const ended = !own || state.result !== null;
  closeWordLook(
    closeLook,
    own ? state.close : null,
    own ? state.tick : 0,
    settings.reduceEffects,
    ended,
  );
  closeTotalLook(
    totalLook,
    own ? state.close : null,
    own ? state.tick : 0,
    settings.reduceEffects,
    ended,
  );
  closeShows = closeLook.shown ? 'word' : totalLook.shown ? 'total' : null;
  const side = closeShows === 'word' ? closeLook.side : totalLook.side;
  const car = own && side !== null ? stage.carRect(stage.nitro().distance, state.car.offset) : null;
  if (!own || side === null || car === null) {
    closeShows = null;
    closePlace.shown = false;
    closePlace.side = null;
    closeWordDom.place(null, 0);
    return;
  }
  closeAvoid.length = 0;
  if (scoreboard?.isShown()) closeAvoid.push(scoreboard.view().rect);
  closeAvoid.push(brakeBox() ?? null);
  if (touchOn) {
    closeAvoid.push(boxOf(touchArea.pause));
    if (onlineRace) closeAvoid.push(boxOf(raceQuick?.view().button));
  }
  if (photoOn && photoPlace) closeAvoid.push(boxOf(photoPlace.rect));
  // Every notice beside the scoreboard, the pursuit's and the second place's too (spec 050).
  closeAvoid.push(boxOf(fineDom?.view()?.rect), boxOf(fineDom?.secondView()?.rect));
  closeWordLayout(
    {
      width: window.innerWidth,
      height: window.innerHeight,
      safe: touchArea.safe,
      horizonY: touchArea.horizonY,
      car,
      side,
      word: closeWordDom.size(
        closeShows === 'word'
          ? closeTextFor('word', closeLook.chain)
          : closeTextFor('total', totalLook.chain),
      ),
      sizes: closeShows === 'word' ? sizesFrom(closeLook.px) : TOTAL_SIZES,
      road: stage.roadAheadBands(),
      avoid: closeAvoid,
      // One number per word and per total, so each keeps the place it was born at while it is clear.
      id: closeShows === 'word' ? (state.close?.last?.tick ?? 0) : -(state.close?.ended?.tick ?? 0),
    },
    closePlace,
  );
  const opacity = closeShows === 'word' ? closeLook.opacity : totalLook.opacity;
  closeWordDom.place(closePlace.shown ? closePlace : null, opacity, closePlace.px);
}

/** The snapshot's `closeWord` block (spec 039 contract). */
function closeWordSnapshot(): DebugSnapshot['closeWord'] {
  const shown = closeWordDom?.view() ?? null;
  const drawn = closeShows === 'word' ? shown : null;
  return {
    shown: drawn !== null,
    text: drawn?.text ?? '',
    side: drawn !== null ? closePlace.side : null,
    passedSide: closeLook.side,
    rect: drawn && {
      left: drawn.rect.x,
      top: drawn.rect.y,
      right: drawn.rect.x + drawn.rect.width,
      bottom: drawn.rect.y + drawn.rect.height,
    },
    px: drawn?.px ?? 0,
    chain: drawn !== null ? closeLook.chain : 0,
    ticksLeft: closeLook.ticksLeft,
    opacity: drawn?.opacity ?? 0,
  };
}

/** The snapshot's `closeTotal` block (spec 052 contract). */
function closeTotalSnapshot(): DebugSnapshot['closeTotal'] {
  const drawn = closeShows === 'total' ? (closeWordDom?.view() ?? null) : null;
  return {
    shown: drawn !== null,
    text: drawn?.text ?? '',
    chain: drawn !== null ? totalLook.chain : 0,
    side: drawn !== null ? closePlace.side : null,
    rect: drawn && {
      left: drawn.rect.x,
      top: drawn.rect.y,
      right: drawn.rect.x + drawn.rect.width,
      bottom: drawn.rect.y + drawn.rect.height,
    },
    px: TOTAL_PX,
    ticksLeft: drawn !== null ? totalLook.ticksLeft : 0,
    opacity: drawn?.opacity ?? 0,
  };
}

/** The nitro's speed lines (spec 033 FR-005), from the car as the stage last drew it. */
function updateNitroLook(): void {
  if (!stage || !speedLinesDom) return;
  const { speed, distance } = stage.nitro();
  const width = window.innerWidth;
  const height = window.innerHeight;
  const lines = raceShown()
    ? speedLines(speed, distance, width, height, touchArea.horizonY, settings.reduceEffects)
    : [];
  speedLinesDom.draw(lines, width, height);
}

/** Whether two boxes share any area. */
const overlapping = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

function updatePolice(): void {
  if (!stage || !loop) return;
  const state = loop.state();
  const onRace = raceShown() && state !== undefined;
  const text = TEXT[settings.language];
  // The fine's notice, "Radar: OK" or the getaway's, the newest in the same place (spec 028
  // FR-004, spec 031 FR-004, FR-005). The fine itself shows as the photo (spec 037 FR-005), or as
  // the written notice where the photo has no room (spec 038 FR-005). During the player's own
  // pursuit its countdown holds the place and a fine notice takes a second one (spec 050 FR-001).
  // The main notice is placed first in the frame; the photo, the second notice and the radar
  // warning go under it in the sky, and the tips and an achievement's notice after it (#211).
  const own = onRace && !watch;
  const notices = own ? policeNotices(state.police, state.result, state.tick) : null;
  const shown = notices?.main ?? null;
  const fine = own ? state.police.lastFine : null;
  // A fine of its own in the main place: the photo first, since the notice is its written form.
  const photoFirst = shown === null || shown.kind === 'fine';
  if (photoFirst) updatePhoto(own ? state : undefined, null);
  const fineText = (): string =>
    fine !== null && photoNone === fine ? photoTexts(fine, settings.language).notice : '';
  const noticeText =
    shown === null
      ? ''
      : shown.kind === 'pursuit'
        ? text.pursuitNotice.replace('{s}', String((shown as { seconds: number }).seconds))
        : shown.kind === 'fine'
          ? fineText()
          : shown.kind === 'ok'
            ? text.radarOk
            : text.gotAway;
  // The pursuit's box keeps one width for every second and for the getaway after it (research R2).
  const chase = shown?.kind === 'pursuit' || shown?.kind === 'getaway';
  const boxWidth = chase
    ? Math.max(
        fineDom?.measure(text.pursuitNotice.replace('{s}', '15')) ?? 0,
        fineDom?.measure(text.gotAway) ?? 0,
      )
    : null;
  const pursuitStart = shown?.kind === 'pursuit' ? (state!.police.pursuit?.start ?? null) : null;
  const entering = noticeEntering(
    pursuitStart !== null && pursuitStart !== enteredPursuit,
    settings.reduceEffects,
  );
  if (pursuitStart !== null) enteredPursuit = pursuitStart;
  else if (!chase) enteredPursuit = null;
  let main: NoticePlace | null = null;
  const setMain = (again: boolean): void =>
    fineDom?.set(
      noticeText,
      (width) => (main = mainPlace(width)).rect,
      shown?.kind === 'ok',
      boxWidth,
      entering && !again,
      shown?.kind === 'getaway',
    );
  setMain(false);
  if (noticeText === '') main = null;
  const placedMain = (): NoticePlace | null => main;
  skyLine = placedMain()?.sky ? placedMain()!.rect : null;
  skyLineX = skyLine?.x ?? null;
  if (!photoFirst) {
    updatePhoto(own ? state : undefined, skyLine);
    // A photo placed under the board on this frame: the notice beside the board keeps clear of it.
    const placed = placedMain();
    if (placed && !placed.sky && photoOn && photoPlace && overlapping(placed.rect, photoPlace.rect))
      setMain(true);
  }
  const mainRect = placedMain()?.rect ?? null;
  const second = notices?.second ?? null;
  const secondText = second === null ? '' : second.kind === 'fine' ? fineText() : text.radarOk;
  fineNoticeIn =
    shown?.kind === 'fine' && noticeText !== ''
      ? 'main'
      : second?.kind === 'fine' && secondText !== ''
        ? 'second'
        : null;
  secondWaits = false;
  skySecond = null;
  fineDom?.setSecond(
    secondText,
    (width) => {
      const place = secondPlace(width, mainRect);
      secondWaits = place === null;
      skySecond = place?.sky ? place.rect : null;
      return place?.rect ?? null;
    },
    second?.kind === 'ok',
  );
  if (secondText === '') skySecond = null;
  noticeBoxes = [];
  if (mainRect) noticeBoxes.push(mainRect);
  const secondRect = secondText === '' ? null : (fineDom?.secondView()?.rect ?? null);
  if (secondRect) noticeBoxes.push(secondRect);
  // The photo in the sky takes the warning's place from the fine's tick (spec 038 FR-003), and so
  // does a notice on the sky's second line (#211); else the warning goes under the first line.
  const skyTaken = (photoOn && photoPlace?.where === 'sky') || skySecond !== null;
  updateRadarSign(own && !skyTaken ? state : undefined, skyLine);
  // The photo and the warning hold their places too: a tip placed after them keeps clear of them.
  if (photoOn && photoPlace) noticeBoxes.push(photoPlace.rect);
  if (radarHeld) noticeBoxes.push(radarHeld);
  // The camera's flash keeps clear of the scoreboard (spec 031 FR-004).
  stage.setFlashAvoid(scoreboard?.isShown() ? scoreboard.view().rect : null);
  updateCaption(onRace);
  const sign = onRace ? stage.police().sign : null;
  const near = sign !== null && sign.ahead >= 0 && sign.ahead <= SIGN_LABEL_AHEAD;
  // The sign's top may rise over the horizon line far ahead: the texts keep under it.
  const under = (box: CssBox): CssBox => {
    const top = Math.max(box.top, touchArea.horizonY + 2);
    return { ...box, top, bottom: Math.max(box.bottom, top + 1) };
  };
  const face = near ? under(sign.face) : null;
  const plate = near ? under(sign.plate) : null;
  trapSignDom?.set(text.limit, text.radarPlate, face, plate, sign?.fog ?? 0);
}

/** The large warning as drawn (spec 037 contract). */
function radarSignSnapshot(): DebugSnapshot['radarSign'] {
  const view = radarSignDom?.view() ?? null;
  if (view === null) {
    return {
      shown: false,
      state: null,
      mark: null,
      text: '',
      metres: null,
      form: null,
      rect: null,
      abovePx: null,
      overDisc: false,
      px: null,
    };
  }
  const size = RADAR_SIGN_FORMS[view.form];
  return {
    shown: true,
    state: view.state,
    mark: view.mark,
    text: view.text,
    metres: view.metres,
    form: view.form,
    rect: view.rect,
    abovePx: touchArea.horizonY - (view.rect.y + view.rect.height),
    overDisc: visibleDiscs().some((disc) => nearDisc(view.rect, disc)),
    px: { number: size.numberPx, text: size.textPx },
  };
}

/** The photo of the fine as drawn (spec 037 contract). */
function photoSnapshot(): DebugSnapshot['photo'] {
  const view = photoDom?.view() ?? null;
  const state = loop?.state();
  const look = state ? photoLook(state.police.lastFine, state.tick, settings.reduceEffects) : null;
  const taken = stage?.photosTaken() ?? 0;
  if (view === null || look === null || !look.shown) {
    return {
      shown: false,
      ticksLeft: 0,
      rect: null,
      pictureRect: null,
      text: '',
      speed: '',
      added: '',
      moving: false,
      taken,
      where: null,
    };
  }
  return {
    shown: true,
    ticksLeft: look.ticksLeft,
    rect: view.rect,
    pictureRect: view.picture,
    text: view.text,
    speed: view.speed,
    added: view.added,
    moving: view.reveal < 1,
    taken,
    where: photoPlace?.where ?? null,
  };
}

/** The warning's place on the frame before, held until it hides (spec 037 FR-004). */
let radarHeld: Rect | null = null;

/** The sun's and the moon's discs as last drawn, on screen (px), the visible ones. */
function visibleDiscs(): Disc[] {
  const layout = stage?.skyDiscs();
  if (!layout) return [];
  const width = window.innerWidth;
  const height = window.innerHeight;
  const fog = stage?.skyFog() ?? 0;
  let n = 0;
  for (const place of [layout.sun, layout.moon]) {
    // A disc the fog hides does not count (spec 037 FR-004).
    if (!discCounts(place.visible, fog)) continue;
    const disc = discs[n++]!;
    disc.x = place.x * width;
    disc.y = place.y * height;
    disc.r = place.radius * height;
  }
  return discs.slice(0, n);
}

/**
 * The large radar warning in the sky (spec 037 FR-003, FR-004): from the sign to the line tick of the
 * player's own race, never while watching; it replaces the scoreboard's row.
 */
function updateRadarSign(state: RaceState | undefined, under: Rect | null): void {
  if (!radarSignDom) return;
  if (state === undefined || state.traffic === null) {
    radarHeld = null;
    radarSignDom.set(null, 0, '', '', 'full', { x: 0, y: 0, width: 0, height: 0 });
    return;
  }
  const { car, police } = state;
  radarLook(
    radarNow,
    state.seed,
    car.distance,
    car.speed,
    state.result !== null || sceneNow() !== null,
    police.stretch,
    police.lastPass,
    state.tick,
  );
  if (!radarNow.shown || radarNow.state === null || radarNow.metres === null) {
    radarHeld = null;
    radarSignDom.set(null, 0, '', '', 'full', { x: 0, y: 0, width: 0, height: 0 });
    return;
  }
  const text = TEXT[settings.language];
  const { form, rect } = radarSignLayout({
    width: window.innerWidth,
    safe: touchArea.safe,
    horizonY: touchArea.horizonY,
    discs: visibleDiscs(),
    held: radarHeld,
    under,
  });
  radarHeld = rect;
  const accessible = text.radarWarning.replace('{n}', String(radarNow.metres));
  radarSignDom.set(
    radarNow.state,
    radarNow.metres,
    text.radarSignWord,
    accessible,
    form,
    rect,
    !settings.reduceEffects,
  );
}

/**
 * The photo of the fine (spec 037 FR-005, FR-006): for `PHOTO_TICKS` race ticks from a fine of the
 * player's own race; laid out once per fine and after a resize, clear of the road ahead, the car's
 * sweep, the scoreboard and the touch buttons.
 */
function updatePhoto(state: RaceState | undefined, under: Rect | null): void {
  if (!photoDom || !stage) return;
  const fine = state?.police.lastFine ?? null;
  const look = state ? photoLook(fine, state.tick, settings.reduceEffects) : null;
  photoOn = look !== null && look.shown && fine !== null;
  if (!photoOn || fine === null || look === null) {
    photoDom.set(null, 0, null, '', '', '');
    return;
  }
  // Placed again when a notice comes to or leaves the sky's first line above it (#211).
  const underKey = under === null ? null : under.y + under.height;
  if (photoStale || photoFor !== fine || underKey !== photoUnder) {
    const view = stage;
    const below = (): PhotoPlace | null => {
      const avoid: Box[] = [];
      const brake = brakeBox();
      if (brake) avoid.push(toRect(brake));
      const buttons = [touchArea.pause, onlineRace ? raceQuick?.view().button : null];
      for (const button of buttons) if (touchOn && button) avoid.push(button);
      const board = scoreboard ? toRect(scoreboard.view().rect) : raceSweep;
      return photoLayout({
        area: touchArea,
        sweep: raceSweep,
        board,
        avoid,
        road: view.roadAheadBands(),
      });
    };
    const sky = (): PhotoPlace | null =>
      skyPhotoLayout({
        width: window.innerWidth,
        safe: touchArea.safe,
        horizonY: touchArea.horizonY,
        discs: discsOver(view, fine.tick),
        under,
      });
    photoPlace = photoPlaceFor(uprightPhone(window.innerWidth, window.innerHeight), sky, below);
    photoNone = photoPlace === null ? fine : null;
    photoFor = fine;
    photoUnder = underKey;
    photoStale = false;
  }
  if (photoPlace === null) {
    photoDom.set(null, 0, null, '', '', '');
    return;
  }
  const { speed, added, accessible } = photoTexts(fine, settings.language);
  photoDom.set(photoPlace, look.reveal, fine, speed, added, accessible);
}

/**
 * Every sun or moon disc that counts at any race tick of the photo's 2 s from `from` (spec 038 FR-002,
 * plan D3): the fog read at each tick, so a disc counts if it counts at any moment.
 */
function discsOver(view: Stage, from: number): Disc[] {
  const width = window.innerWidth;
  const height = window.innerHeight;
  const out: Disc[] = [];
  for (let tick = from; tick < from + PHOTO_TICKS; tick++) {
    const { layout, fog } = view.skyDiscsAt(tick);
    for (const place of [layout.sun, layout.moon]) {
      if (!discCounts(place.visible, fog)) continue;
      out.push({ x: place.x * width, y: place.y * height, r: place.radius * height });
    }
  }
  return out;
}

/** The arrest scene now (spec 028), or null when none runs on the race shown. */
const sceneNow = () => {
  const scene = loop?.arrest() ?? null;
  return scene !== null && !scene.over ? scene : null;
};

/**
 * The arrest scene's caption over the road ahead of the car (spec 028 FR-005), faded in from 60 ticks
 * before the car's stop (spec 030 FR-004); and the scene's tick and stop for the race's sounds.
 */
function updateCaption(onRace: boolean): void {
  // The scene's last picture keeps its caption until the result opens over it (or `?race=1`).
  const onTop = flags.race || screen.screen === 'race';
  const scene = onRace && !watch && onTop ? (loop?.arrest() ?? null) : null;
  audio?.raceScene(scene === null ? null : { k: scene.k, stop: scene.stop });
  if (!stage || scene === null) {
    arrestDom?.set('', 0, () => raceSweep);
    return;
  }
  const opacity = captionOpacity(scene.k, scene.stop);
  const drawn = stage.police();
  const car = stage.carRect(scene.car.place, scene.car.offset);
  const rectOf = (r: { left: number; top: number; right: number; bottom: number } | null) =>
    r && { x: r.left, y: r.top, width: r.right - r.left, height: r.bottom - r.top };
  const layout = (width: number) =>
    captionLayout(touchArea, width, rectOf(car), rectOf(drawn.pursuer.rect));
  arrestDom?.set(opacity > 0 ? TEXT[settings.language].busted : '', opacity, layout);
}

/** Runs what waited for the arrest scene once it is over (a skip or its last tick). */
function afterSceneCheck(): void {
  if (afterScene === null || sceneNow() !== null) return;
  const next = afterScene;
  afterScene = null;
  next();
}

/** Opens or closes the list of achievements with its screen (spec 021 FR-007). */
function updateAchievementsScreen(): void {
  const on = screen.screen === 'achievements';
  if (on === achievementsOn) return;
  achievementsOn = on;
  if (on) {
    layoutAchievements();
    achievementsDom?.open(achievements.earned(), settings.language);
  } else {
    achievementsDom?.close();
  }
}

function layoutAchievements(): void {
  const { innerWidth, innerHeight } = window;
  achievementsDom?.layout(achievementsLayout(innerWidth, innerHeight, touchArea.safe));
}

/**
 * The race's sounds on each frame (spec 012 FR-001): they follow the race while it is shown after
 * Play's handover, and stop on every other screen.
 */
function updateRaceSound(): void {
  if (!audio || !loop) return;
  const state = loop.state();
  if (screen.screen === 'race' && raceShown() && state) {
    // Starts them on the race's first frame after the handover (or Race again), before its first
    // tick, or on the first frame after the page's first press (spec 016); else does nothing.
    audio.raceBegin(state);
    if (watch) audio.raceWatch(state);
    audio.raceFrame(dayOffset);
  } else if (screen.paused) {
    // Already silent since the pause; kept off, so nothing above starts them again (spec 017).
    audio.raceHold(isHidden());
  } else {
    audio.raceStop();
  }
}

const isHidden = (): boolean => document.visibilityState === 'hidden';

/**
 * The player's pause (spec 017 FR-003): the race stays on its tick, beside its state. The fingers
 * down now are dropped, and no new one is taken until the race is back on top.
 */
function pauseRace(): void {
  // A pause during Play's handover ends it first (spec 049 research R7).
  endHandover();
  loop?.hold(true);
  touch.release();
  audio?.raceHold(isHidden());
}

/** The race goes on from its tick, with no key or finger from before (FR-003). */
function resumeRace(): void {
  keyboard.release();
  loop?.hold(false);
}

/** The paused race is given up (FR-005): it counts as one that ended at its tick. */
function giveUpRace(): void {
  const state = loop?.state();
  if (state) {
    const { days, distance, overtakes } = resultNow(state);
    saveIfBest({ days, distance, overtakes });
    endDaily({ days, distance, overtakes });
  }
  loop?.hold(false);
  openTitle();
}

/** The car this page plays with: in a room the one its list gives it, else the saved one (FR-004). */
const chosenCar = (): CarId =>
  session.room()?.players.find((p) => p.n === session.you())?.car ?? settings.car;

/** Puts the page's car on the road with its engine, and asks for the models the room's list names. */
function applyCar(): void {
  const car = chosenCar();
  stage?.setCar(car);
  audio?.setEngine(CARS[car].engine);
  stage?.loadCars(session.room()?.players.map((p) => p.car) ?? []);
}

/** The title screen's drive, camera and theme (the first screen's Start, and Menu after a race). */
function openTitle(): void {
  if (!stage || !loop) return;
  tracking = null;
  daily = null;
  dailyEnd = null;
  if (screen.daily) feed({ kind: 'daily', on: false });
  awards = NO_AWARDS;
  const drive = titleDriveOf(createTitleDrive(seed));
  stage.setPath(drive.path);
  stage.setTraffic(null);
  stage.setWeather(null);
  // Held before the drive and the frame are set, so no draw of the menu reads a later hour.
  holdSky(MENU_HOLD_TICKS);
  stage.setCarShown(true);
  stage.setFrame('title');
  loop.setDrive(drive);
  startDay();
  loop.start();
  audio?.startTheme();
}

/** The title screen's best line in the current language, or none. */
function showBest(): void {
  menuDom?.setBest(best && bestLine(best, settings.language), hasTrophy(best?.days));
}

/** The result screen's texts for the race that ended. */
function showResult(): void {
  const state = loop?.state();
  const ended = state?.result;
  if (!resultDom || !state || !ended || !best) return;
  const text = TEXT[settings.language];
  // Why it ended and one tip (spec 050 FR-003).
  const reason = endReason(state);
  const tip = endTip(state, crashDay);
  resultDom.set({
    // A race busted by the police says so (spec 026 FR-002).
    heading: ended.reason === 'busted' ? text.busted : text.raceOver,
    reason: reason ? reasonText(reason, settings.language) : '',
    tip: tip ? tipText(tip, settings.language) : '',
    // The race of the day shows the day's best and its own mark (spec 043 FR-006).
    rows: resultRows(ended, best, settings.language, dailyEnd?.best ?? null),
    newBest: dailyEnd?.beat ? text.newBestOfDay : newBest ? text.newBest : '',
  });
  const { panel, textPx, panelPad, side } = menuLayout(
    'result',
    window.innerWidth,
    window.innerHeight,
    false,
    false,
    false,
    touchArea,
    false,
    screen.daily,
  );
  if (panel) resultDom.layout(panel, textPx, panelPad ?? PANEL_PAD_PX, side);
}

/**
 * Saves the result as the best when it beats it (spec 007 FR-006), the first one too; "New best!"
 * only when a best was there to beat (spec 050 FR-005).
 */
function saveIfBest(result: BestResult): void {
  if (!isBetterResult(result, best)) return;
  newBest = newBestFlag(best, result);
  best = result;
  saveBest(storage, best);
  earn(earnedByDays(best.days));
  showBest();
}

/**
 * A try of the race of the day has ended, however it ended (spec 043 FR-005, FR-008): the day's best
 * after it is kept and saved when it changed, and the two achievements are decided from the best
 * before and after it. Once per try; a page closed in the middle of one saves nothing.
 */
function endDaily(result: BestResult): void {
  const run = daily;
  if (run === null || run.ended) return;
  run.ended = true;
  const track = finish(run.recorder);
  if (track === null) return;
  const before = dailyOf(run.date);
  const tried: DailyRecord = {
    date: run.date,
    days: result.days,
    distance: result.distance,
    overtakes: result.overtakes,
    end: trackEnd(track),
    car: run.car,
    improvements: 0,
    track,
  };
  const after = nextDaily(before, tried);
  if (after !== before) {
    dailyBest = after;
    saveDaily(storage, after);
  }
  dailyEnd = { best: after, beat: before !== null && after !== before };
  earn(dailyEarned(before, after, run.date));
}

/**
 * The race on top has ended (spec 007 FR-005, FR-006): its result is compared with the best and
 * saved when better, and the result screen opens over the race's last picture. With `?race=1`
 * (no menu) the ended race just stays on screen. A room's race ends by its table (`onOwnEnd`).
 */
function checkRaceEnd(): void {
  if (flags.race || onlineRace || screen.screen !== 'race' || !raceShown()) return;
  const ended = loop?.state()?.result;
  if (!ended) return;
  // The best is saved on the frame after the end, once, before any scene; a bust plays the arrest
  // scene first, and its end or a skip opens the result (spec 028 FR-005, FR-006).
  const scene = loop?.arrest() ?? null;
  const step = endStep(savedEnd === ended, scene, skippedByTap);
  if (step.save) {
    savedEnd = ended;
    newBest = false;
    saveIfBest({ days: ended.days, distance: ended.distance, overtakes: ended.overtakes });
    endDaily({ days: ended.days, distance: ended.distance, overtakes: ended.overtakes });
  }
  if (!step.open) return;
  feed({ kind: 'raceEnded', tap: step.tap });
  showResult();
  resultDom?.show(true, step.fade);
}

/**
 * A fresh key or any pointer press during the arrest scene ends it at once and does nothing else
 * (spec 028 FR-006): caught on the window before every other listener, with the key's repeats and
 * release and the pointer's release and click.
 */
function installSceneSkip(): void {
  const capture = { capture: true } as const;
  let scene: object | null = null;
  const running = (): boolean => {
    const now = sceneNow();
    if (now !== scene) {
      scene = now;
      if (now !== null) heldAtBust = new Set(heldKeys);
    }
    return now !== null;
  };
  const stop = (event: Event) => {
    event.stopImmediatePropagation();
    event.preventDefault();
  };
  window.addEventListener(
    'keydown',
    (event) => {
      if (skipKeys.has(event.code)) return stop(event);
      if (running() && !event.repeat && !heldAtBust.has(event.code)) {
        skipKeys.add(event.code);
        skippedByTap = false;
        loop?.skipArrest();
        return stop(event);
      }
      heldKeys.add(event.code);
    },
    capture,
  );
  window.addEventListener(
    'keyup',
    (event) => {
      heldKeys.delete(event.code);
      if (skipKeys.delete(event.code)) stop(event);
    },
    capture,
  );
  window.addEventListener(
    'blur',
    () => {
      heldKeys.clear();
      skipKeys.clear();
    },
    capture,
  );
  window.addEventListener(
    'pointerdown',
    (event) => {
      if (!skipPointerDown(skipPointer, event.pointerId, running())) return;
      skippedByTap = true;
      loop?.skipArrest();
      stop(event);
    },
    capture,
  );
  for (const type of ['pointerup', 'pointercancel'] as const) {
    window.addEventListener(
      type,
      (event) => {
        const cancelled = type === 'pointercancel';
        if (skipPointerUp(skipPointer, event.pointerId, event.timeStamp, cancelled)) stop(event);
      },
      capture,
    );
  }
  window.addEventListener(
    'click',
    (event) => {
      if (skipClick(skipPointer, event.timeStamp, event.detail)) stop(event);
    },
    capture,
  );
}

/**
 * Runs the handover's frame at the menu clock now; ends it at the race's frame. The race ticks under
 * it from Play's press (spec 049 FR-002), and a pause ends it at once (`endHandover`).
 */
function stepHandover(): void {
  if (!stage || playAt === null) return;
  handoverFrame = transitionAt(menuNow - playAt, reducedMotion);
  const { overlayOpacity, cameraT, phase } = handoverFrame;
  handoverCanvas.style.opacity = String(overlayOpacity);
  if (overlayOpacity <= 0) handoverCanvas.hidden = true;
  if (phase === 'none') endHandover();
  else if (!reducedMotion) stage.setFrame(frameBetween(titleFrame(), frameFor(aspect()), cameraT));
}

/** Ends Play's handover at once: the title's picture gone, the race's camera (spec 049 research R7). */
function endHandover(): void {
  if (playAt === null) return;
  playAt = null;
  handoverFrame = transitionAt(Number.POSITIVE_INFINITY, reducedMotion);
  handoverCanvas.hidden = true;
  stage?.setFrame('race');
}

function act(action: MenuAction): void {
  switch (action) {
    case 'openTitle':
      openTitle();
      return;
    case 'raceAgain':
      stopInviting();
      // Straight onto the race camera, which is already on screen: no handover (FR-005). The race of
      // the day reads the date again: after midnight it is the new date's race (spec 043 FR-002).
      resultDom?.show(false);
      startRace(daily !== null);
      return;
    case 'share':
    case 'invite':
      // The press already acted inside its gesture (`feed`).
      return;
    case 'menu':
      stopInviting();
      resultDom?.show(false);
      // Menu after an online race leaves the room (spec 014 FR-006).
      if (onlineRace || screen.online) leaveOnline();
      openTitle();
      return;
    case 'together':
      openOnline(null);
      return;
    case 'rematch':
      // The race that starts takes every page off the standings (spec 014 FR-007; spec 049: at once).
      startRoomRace();
      return;
    case 'open':
      session.setOpen(!(session.room()?.open ?? false));
      return;
    case 'play':
    case 'daily':
      // Asks again for the car's model when its request failed (spec 022 FR-008).
      stage?.setCar(chosenCar());
      audio?.fadeOutTheme();
      audio?.racePrepare();
      startHandover(action === 'daily');
      return;
    case 'pause':
      pauseRace();
      return;
    case 'resume':
      resumeRace();
      return;
    case 'giveUp':
      giveUpRace();
      return;
    case 'askGiveUp':
    case 'openOptions':
    case 'openAchievements':
      return;
    case 'openCar':
      stage?.loadCars(CAR_IDS);
      audio?.previewEngine(CARS[settings.car].engine);
      return;
    case 'back':
      audio?.stopPreview();
      return;
    case 'previousCar':
    case 'nextCar':
      settings = { ...settings, car: steppedCar(settings.car, action === 'nextCar' ? 1 : -1) };
      applyCar();
      audio?.previewEngine(CARS[settings.car].engine);
      break;
    case 'toggleLanguage':
      settings = { ...settings, language: settings.language === 'en' ? 'pt' : 'en' };
      document.documentElement.lang = settings.language;
      onlineDom?.setLanguage(settings.language);
      raceQuick?.setLanguage(settings.language);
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
    case 'toggleEffects':
      settings = { ...settings, reduceEffects: !settings.reduceEffects };
      stage?.setReduced(settings.reduceEffects);
      break;
    case 'toggleFullScreen':
      // The press already acted inside its gesture (`feed`); the change itself saves the choice.
      updateFullScreen();
      return;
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
  showBest();
  touchStale = true;
}

/**
 * The options' full-screen button on each frame (spec 040 FR-001, FR-002): shown unless the game runs
 * from the home screen, its label from the screen's real state, the home-screen line until Options
 * closes.
 */
function updateFullScreen(): void {
  if (!fullScreen || !menuDom) return;
  const offer = fullScreen.offer();
  const shown = offer !== 'none';
  if (screen.fullScreen !== shown) feed({ kind: 'fullScreen', shown });
  if (screen.screen !== 'options' && fullScreen.view().lineShown) fullScreen.hideLine();
  const text = TEXT[settings.language];
  if (offer === 'switch') {
    const on = fullScreen.active();
    menuDom.setFullScreen(on ? text.fullScreenOn : text.fullScreenOff, false, on);
  } else {
    const line = fullScreen.view().lineShown;
    menuDom.setFullScreen(line ? text.addToHome : text.fullScreen, line, null);
  }
}

/** The full-screen choice to keep (spec 040 FR-004), saved at once when it changes. */
function setFullScreenSaved(on: boolean): void {
  if (settings.fullScreen === on) return;
  settings = { ...settings, fullScreen: on };
  saveSettings(storage, settings);
}

function cue(kind: MenuCue): void {
  audio?.cue(kind === 'highlight' ? 'sound.highlight' : 'sound.press');
}

function feed(input: MenuInput): void {
  const fromFirst = screen.screen === 'first';
  const step = reduceScreen({ ...screen, racing: canPause() }, input);
  screen = step.state;
  if (screen.screen !== 'race' && screen.screen !== 'online') lastMenu = screen.screen;
  updateAchievementsScreen();
  if (step.cue) cue(step.cue);
  // Inside the gesture that fed it: a browser grants full screen only there (spec 040 plan D3).
  if (step.cue === 'press' && screen.pressed?.button === 'fullScreen') {
    fullScreen?.press();
    updateFullScreen();
  }
  // Also inside the gesture: a browser opens its share sheet or writes the clipboard only there.
  if (step.cue === 'press' && screen.pressed?.button === 'share') {
    stopInviting();
    shareDaily();
  }
  if (step.cue === 'press' && screen.pressed?.button === 'invite') pressInvite();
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
  // The race stopped at the bust: while the arrest scene runs, the speed is the drawn car's (spec 056).
  const state = boardRace(loop.state(), loop.arrest(), watch !== null);
  // A wider board may reach the messages button (spec 015 FR-007).
  // The speed trap's warning belongs to the race the player drives (spec 031 FR-002).
  if (
    state &&
    scoreboard.update(
      scoreboardTexts(
        state,
        settings.language,
        !watch,
        lastFullPass,
        settings.reduceEffects,
        tanksOut,
        marksOut,
      ),
    )
  ) {
    quickStale = true;
    touchStale = true;
  }
  if (scoreboardStale) {
    touchStale = true;
    const { carSweep } = stage.view();
    raceSweep = toRect(carSweep);
    scoreboard.layout(window.innerWidth, window.innerHeight, carSweep, brakeBox(), touchArea.safe);
    scoreboardStale = false;
  }
}

/** Whether the count or the goal shows on the player's own race at `tick` (spec 049 FR-002). */
function countsAt(state: RaceState, tick: number): boolean {
  return raceShown() && watch === null && state.day !== null && tick < COUNT_SHOWN_TICKS;
}
/** The count and the goal are drawn until both have gone. */
const COUNT_SHOWN_TICKS = Math.max(COUNT_END_TICK, GOAL_END_TICK);

/** The drawn race tick: the last pose's, never past the race's own. */
const drawnRaceTick = (state: RaceState): number => Math.min(drawnTick, state.tick);

/** The count or the goal shows now: an achievement's notice waits for them (research R13). */
function startOn(): boolean {
  const state = loop?.state();
  return state !== undefined && countsAt(state, drawnRaceTick(state));
}

/** The sun's and moon's discs that count at any tick of the count (spec 049 FR-008). */
function countDiscs(view: Stage): Disc[] {
  const width = window.innerWidth;
  const height = window.innerHeight;
  const out: Disc[] = [];
  for (let tick = 0; tick <= COUNT_SHOWN_TICKS; tick += 20) {
    const { layout, fog } = view.skyDiscsAt(tick);
    for (const place of [layout.sun, layout.moon]) {
      if (!discCounts(place.visible, fog)) continue;
      out.push({ x: place.x * width, y: place.y * height, r: place.radius * height });
    }
  }
  return out;
}

const discKey = (list: readonly Disc[]): string =>
  list.map((d) => `${Math.round(d.x / 4)},${Math.round(d.y / 4)},${Math.round(d.r / 4)}`).join(';');

/**
 * The rolling start's count, the day's goal and the first races' tips on each frame (spec 049 FR-002
 * to FR-004, FR-008), from the drawn race tick, placed together by `startLayout`.
 */
function updateStart(): void {
  if (!countDom || !tipsDom || !loop || !stage) return;
  const state = loop.state();
  if (state === undefined || !raceShown()) {
    countDom.set(null);
    tipsDom.set(null);
    tipHidden = null;
    return;
  }
  const tick = drawnRaceTick(state);
  const counting = countsAt(state, tick);
  const own = watch === null && tips !== null && tipsDue;
  const shown = own ? tipOnScreen(tips!, state) : null;
  tipHidden = own && hiddenByCrash(tips!, state) ? 'crash' : null;
  if (!counting && shown === null) {
    countDom.set(null);
    tipsDom.set(null);
    return;
  }
  const language = settings.language;
  const form: TipForm = touchOn ? 'touch' : 'keys';
  const content = shown ? tipContent(shown.id, form, language, settings.brakeSide) : null;
  const viewport = { width: window.innerWidth, height: window.innerHeight };
  const board = scoreboard?.isShown() ? toRect(scoreboard.view().rect) : null;
  const into = board !== null ? toRect(scoreboard!.numberRect()) : null;
  const brake = brakeBox();
  const pause = touchOn && watch === null ? (touchArea.pause ?? null) : null;
  const quick = onlineRace ? raceQuick?.view().button : null;
  const rows = onlineRace ? widestRows(touchArea) : null;
  const notice = awardDom?.rect() ?? null;
  // The police notices, placed first in the frame (#211).
  const police = noticeBoxes;
  const sweep = toRect(stage.view().carSweep);
  const skyDiscs = counting ? countDiscs(stage) : visibleDiscs();
  const key = [
    viewport.width,
    viewport.height,
    touchArea.horizonY,
    keyOf(board),
    keyOf(into),
    keyOf(brake && toRect(brake)),
    keyOf(pause),
    keyOf(quick),
    keyOf(rows),
    keyOf(notice),
    police.map(keyOf).join(';'),
    keyOf(sweep),
    discKey(skyDiscs),
    counting,
    shown?.id ?? '-',
    form,
    content?.keys.join(',') ?? '',
  ].join('|');
  if (tipStale || key !== startKey) {
    const avoid: Rect[] = [
      ...stage
        .roadAheadBands()
        .map((b) => ({ x: b.left, y: b.top, width: b.right - b.left, height: b.height })),
      sweep,
      ...(board ? [board] : []),
      ...(brake ? [toRect(brake)] : []),
      ...(pause ? [pause] : []),
      ...(quick ? [quick] : []),
      ...(rows ? [rows] : []),
      ...(notice ? [notice] : []),
      ...police,
    ];
    const tipShape = shown && content ? { id: shown.id, form, keys: content.keys } : null;
    // A tip shown keeps its place while that place is still clear.
    const keep = shown !== null && startPlaced?.tip ? startPlaced.tip : null;
    startPlaced = startLayout(
      {
        viewport,
        safe: touchArea.safe,
        horizonY: touchArea.horizonY,
        discs: skyDiscs,
        avoid,
        upper: sweep.y,
        ...(into ? { into } : {}),
      },
      { count: counting, tip: tipShape },
      keep,
    );
    startKey = key;
    tipStale = false;
  }
  const placed = startPlaced!;
  const reduced = settings.reduceEffects;

  if (counting && placed.count !== null) {
    const look = countLook(tick, reduced);
    const goal = goalLook(tick, reduced);
    const day = state.day!;
    countDom.set({
      mark: look.mark,
      markText: look.mark === null ? '' : markText(look.mark, language),
      opacity: look.opacity,
      rect: placed.count,
      px: placed.numberPx,
      goal:
        goal.phase === 'gone' || placed.goal === null
          ? null
          : {
              text: goalText(day.number, day.target, language),
              rect: placed.goal,
              px: placed.goalPx,
              share: goal.share,
              into: scoreboard?.isShown() ? scoreboard.numberRect() : null,
            },
    });
  } else {
    countDom.set(null);
  }

  if (shown === null || content === null || placed.tip === null) {
    // No place clear of the notice: the tip waits for it (spec 049 FR-003).
    if (shown !== null && placed.tip === null && notice !== null) tipHidden = 'notice';
    tipsDom.set(null);
    return;
  }
  const text = TEXT[language];
  const buttonLabel =
    content.control === 'brake' ? text.brake : content.control === 'nitro' ? text.nitro : '';
  tipsDom.set({
    id: shown.id,
    form,
    content,
    buttonLabel,
    check: shown.check,
    rect: placed.tip,
    px: placed.tipPx,
    capPx: placed.capPx,
    shape: placed.tipShape,
    textWidth: placed.tipTextWidth,
    reduced,
  });
}

/** The snapshot's `count` (spec 049 contracts/debug-api.md). */
function countSnapshot() {
  const state = loop?.state();
  const view = countDom?.view() ?? null;
  if (!state || view === null || !countsAt(state, drawnRaceTick(state))) return null;
  const tick = drawnRaceTick(state);
  const goal = goalLook(tick, settings.reduceEffects);
  return {
    mark: view.mark,
    text: view.text,
    rect: boxOf(view.rect),
    px: view.px,
    opacity: view.opacity,
    ticksLeft: countLook(tick, settings.reduceEffects).ticksLeft,
    goal:
      view.goal === null || goal.phase === 'gone'
        ? null
        : { ...view.goal, rect: boxOf(view.goal.rect)!, phase: goal.phase, share: goal.share },
    sizeClass: sizeClass({ width: window.innerWidth, height: window.innerHeight }),
    tipWaits: startPlaced?.tipWaits ?? false,
  };
}

/** The snapshot's `tips` (spec 049 contracts/debug-api.md). */
function tipsSnapshot() {
  const state = loop?.state();
  const view = tipsDom?.view() ?? null;
  const shown = tips !== null && state && tipsDue && watch === null ? tips.shown : null;
  const form: TipForm = touchOn ? 'touch' : 'keys';
  const content = shown ? tipContent(shown.id, form, settings.language, settings.brakeSide) : null;
  return {
    due: tipsDue,
    shown:
      shown === null || content === null
        ? null
        : {
            id: shown.id,
            form,
            text: content.text,
            keys: [...content.keys],
            control: content.control,
            side: content.side,
            rect: boxOf(view?.rect),
            px: view?.px ?? null,
            capPx: view?.capPx ?? null,
            check: shown.checkFrom !== null,
            hiddenBy: tipHidden,
          },
    stepped: tips?.stepped ?? null,
    quickTicks: tips?.quickTicks ?? 0,
    done: [...tipsDone],
  };
}

function fitHandover(): void {
  handoverCanvas.width = stageCanvas.width;
  handoverCanvas.height = stageCanvas.height;
}

// ---------------------------------------------------------------------------------------------
// Play together (spec 013): the room's session, its screen, the online race and the ghosts.
// ---------------------------------------------------------------------------------------------

let onlineDom: OnlineDom | undefined;
/** Play together has been opened on this page (the snapshot's `online` is null before). */
let onlineOpened = false;
/** The race on top belongs to a room: it follows the room's clock and cannot pause. */
let onlineRace = false;
/**
 * The page's own online race runs, from its start to its end: after it the state on screen is no
 * longer this player's (spec 014 research R15).
 */
let ownRacing = false;
/** How the page's own online race ended, or null. */
let ownEnd: End | null = null;
/** The standings of the room's last race are on screen (spec 014 FR-006). */
let standingsOn = false;
let standingsDom: StandingsDom | undefined;
/** The room's race at its first tick, from which the watched race is made (research R12). */
let raceStart: RaceState | null = null;
/**
 * The page watches the room's race instead of racing in it (FR-003): the player followed, and their
 * car as drawn last, for the moment before a new status of theirs arrives.
 */
let watch: { number: number | null; seen: Status | null } | null = null;
/** The last-player line is due but waits for the arrest scene on this page (spec 050 FR-007). */
let lineWaits = false;
/**
 * The out notice, how long it shows and when it goes (`performance.now()`, set on its first frame),
 * or null (FR-002).
 */
let notice: {
  readonly texts: NoticeTexts;
  readonly lengthMs: number;
  until: number | null;
} | null = null;
/** Why this page's own online race ended and its tip, read from its state at the end (spec 050). */
let ownWhy: { readonly reason: EndReason | null; readonly tip: EndTipId | null } = {
  reason: null,
  tip: null,
};
let watchDom: WatchDom | undefined;
/** `performance.now()` of this frame: the watched car and the ghosts are placed for the same moment. */
let frameNow = 0;
/** The rows, the notice and the watching view as drawn last, for the snapshot. */
let shownRows: { readonly rows: readonly ShownRow[]; readonly tick: number } = {
  rows: [],
  tick: 0,
};
/** The rows' box on screen, or null with none. */
let shownRowsBox: Box | null = null;
let shownNotice: {
  readonly texts: NoticeTexts;
  readonly rect: Box;
  readonly tipShown: boolean;
} | null = null;
let shownWatch: {
  readonly number: number;
  readonly nickname: string;
  readonly text: string;
  readonly color: string;
  readonly tick: number;
  readonly place: Place;
  readonly layout: WatchLayout;
} | null = null;
/** Set on resize and when a race starts: the rows are placed again in the next frame. */
let rowsStale = true;
/** The messages button and the open choice over an online race (spec 015 FR-007). */
let raceQuick: RaceQuickDom | undefined;
/** Set with `scoreboardStale` and when the scoreboard's width changes: both are placed again after. */
let quickStale = true;
/** The form's message (a refused join), or null. */
let onlineFormMessage: string | null = null;
/** The message shown alone (another tab took the seat), or null. */
let onlineAlone: string | null = null;
/** The list of open rooms is on screen, until this page is seated in a room (spec 015 FR-003). */
let listOn = false;
/** Why the last pick from the list was refused, or null. */
let listMessage: string | null = null;
const openRooms = createListSession();
/** The last invite's share (spec 051 FR-002, research R2). */
let lastInvite: InviteShare | null = null;
/** The code of the last room an invite went out for (copied, or taken by the sheet), or null. */
let invitedCode: string | null = null;
/**
 * The room an invite from a race alone's result is making (spec 051 FR-003): the result stays until
 * its welcome, then crossfades into its lobby.
 */
let inviting: { readonly code: string; readonly from: 'result' | 'daily' } | null = null;
/** The join view a room's link opens on (spec 051 FR-004), or null. */
let joinView: JoinState | null = null;
/** The nickname the form shows after a Join the room refused (it was never saved). */
let formNickname: string | null = null;
/** `performance.now()` of the crossfade from the result into the lobby, or null (research R3). */
let inviteFadeAt: number | null = null;
/** The lobby opens with Share highlighted: the invite reached nobody, or its code changed. */
let lobbyShareFirst = false;
/** `performance.now()` the page was hidden, or null while shown (spec 051 research R6). */
let hiddenAt: number | null = null;
/** The room's line as drawn last, for the snapshot (spec 051 FR-008). */
let roomLine: RoomLine | null = null;
/** The races counted in this room for "Best of three", in page memory only (spec 051 FR-008). */
let roomRaces: RoomRaces | null = null;
/** The crossfade's length: the result's own fade (spec 051 FR-003). */
const INVITE_FADE_MS = 300;

/** Opens or closes the list of open rooms, connected only while it is on screen. */
function showList(on: boolean): void {
  listOn = on;
  listMessage = null;
  if (on) openRooms.open();
  else openRooms.close();
}

const session = createSession({
  changed: () => {
    if (listOn && session.room() !== null) showList(false);
    applyCar();
    earnOnline();
    renderStandings();
  },
  started: (params) => startOnlineRace(params, null),
  resumed: (params, _elapsed, own, last) => startOnlineRace(params, own, last),
  ended: onOwnEnd,
  finished: openStandings,
  // Out of a race this page has no car in (a reload): straight to the watching view.
  watching: () => {
    const params = session.race();
    if (params === null || setUpOnlineRace(params) === null) return;
    saveTableEnd();
    startWatching();
  },
  dropped: () => {
    backToOnline();
  },
  seated: () => {
    // A nickname nobody typed is saved only now, once the room seats the player (spec 051 FR-004).
    saveNickname(session.nickname());
    joinView = null;
    formNickname = null;
    if (inviting !== null) enterLobbyFromInvite();
  },
  refused: (reason) => {
    const text = TEXT[settings.language];
    if (inviting !== null) {
      // The invite's room could not be made: the result stays as it was.
      inviting = null;
      return;
    }
    if (joinView !== null) {
      // Back to today's form with the nickname of the view, never saved (spec 051 FR-004).
      formNickname = joinView.nickname;
      joinView = null;
    }
    if (reason === 'replaced') {
      // Another tab took this seat: this page stops and says so (research R8).
      onlineAlone = text.replaced;
      backToOnline();
      return;
    }
    const why =
      reason === 'full' ? text.roomFull : reason === 'nickname' ? text.nicknameHint : text.noRoom;
    // A pick from the list leaves the player on it (spec 015 FR-004).
    if (listOn) listMessage = why;
    else onlineFormMessage = why;
  },
});

const roomLink = (code: string): string =>
  `${window.location.origin}${window.location.pathname}?room=${code}`;

function saveNickname(raw: string): string | null {
  const nickname = normalizeNickname(raw);
  if (!isValidNickname(nickname)) return null;
  if (nickname !== settings.nickname) {
    settings = { ...settings, nickname };
    saveSettings(storage, settings);
  }
  return nickname;
}

/** Off the race or its standings, onto the online screen over the title drive. */
function backToOnline(): void {
  endOnlineRace();
  resultDom?.show(false);
  openTitle();
  feed({ kind: 'openOnline' });
}

/** Opens Play together's screen: the form, or the room of `code` straight away with a nickname. */
function openOnline(code: string | null): void {
  onlineOpened = true;
  onlineFormMessage = null;
  onlineAlone = null;
  showList(false);
  feed({ kind: 'openOnline' });
  joinView = null;
  formNickname = null;
  if (code !== null && savedRoom() === code) {
    // A reload holding a seat there rejoins at once, making the room again if it ended (FR-004).
    const nickname = settings.nickname || drawFunny(settings.language, '', Math.random);
    session.connect(code, false, nickname, settings.car, { remake: true });
  } else if (code !== null) {
    // A room's link opens on one button (spec 051 FR-004).
    joinView = openJoin(code, settings.nickname, settings.language, Math.random);
  } else {
    onlineDom?.showForm(settings.nickname, '', null);
  }
}

/** The join view's Join: the room of the link, made again under its code if it is gone. */
function joinFromLink(raw: string): void {
  if (joinView === null) return;
  const nickname = normalizeNickname(raw);
  if (!isValidNickname(nickname)) return;
  joinView = { ...joinView, nickname };
  onlineFormMessage = null;
  session.connect(joinView.code, false, nickname, settings.car, { remake: true });
}

/**
 * "Invite a friend" (spec 051 FR-001 to FR-003), inside the press's gesture: on the standings the
 * room's message; after a race alone a private room under a code picked now, the message shared at
 * once, and the result kept until the room answers.
 */
function pressInvite(): void {
  if (screen.online) {
    const code = session.room()?.code;
    if (code) shareInvite('standings', code);
    return;
  }
  if (inviting !== null) return;
  const code = randomCode();
  const from = daily !== null ? 'daily' : 'result';
  const nickname = settings.nickname || drawFunny(settings.language, '', Math.random);
  shareInvite(from, code);
  inviting = { code, from };
  onlineOpened = true;
  onlineFormMessage = null;
  onlineAlone = null;
  joinView = null;
  showList(false);
  session.connect(code, true, nickname, settings.car);
}

/** Race again, Share or Menu on the result stops an invite still making its room (FR-003). */
function stopInviting(): void {
  if (inviting === null) return;
  inviting = null;
  session.leave();
}

/** The invite's room answered: one crossfade from the result into its lobby (research R3). */
function enterLobbyFromInvite(): void {
  const invite = inviting;
  inviting = null;
  if (invite === null || !stage) return;
  lobbyShareFirst = needsShare(lastInvite) || session.code() !== invite.code;
  // "Link copied" counts its 2 s from the lobby's arrival (FR-002).
  const now = performance.now();
  if (lastInvite?.path === 'copied') lastInvite.at = now;
  const context = handoverCanvas.getContext('2d');
  if (context && !reducedMotion) {
    stage.copyTo(context);
    handoverCanvas.style.opacity = '1';
    handoverCanvas.hidden = false;
    inviteFadeAt = now;
    resultDom?.fadeOut();
  } else {
    resultDom?.show(false);
  }
  openTitle();
  feed({ kind: 'openOnline' });
  onlineDom?.enter(now, !reducedMotion);
}

/** Whether `share` was this room's invite from its lobby or from a result, not the standings. */
function fromHere(share: InviteShare | null, code: string): boolean {
  return share !== null && share.from !== 'standings' && share.code === code;
}

/** The crossfade's picture on each frame, gone after its 300 ms. */
function stepInviteFade(): void {
  if (inviteFadeAt === null) return;
  const share = (performance.now() - inviteFadeAt) / INVITE_FADE_MS;
  handoverCanvas.style.opacity = String(Math.max(0, 1 - share));
  if (share < 1) return;
  inviteFadeAt = null;
  if (playAt === null) handoverCanvas.hidden = true;
}

/**
 * Sends the room's message (spec 051 FR-002, research R2) inside the press: the share sheet as one
 * text; else, or when it fails other than by a cancel, the clipboard; "Not shared" when neither.
 */
function shareInvite(from: InviteFrom, code: string): void {
  const text = inviteText(settings.language, code, roomLink(code));
  const share: InviteShare = { from, code, text, path: 'pending', at: performance.now() };
  lastInvite = share;
  const settle = (path: InvitePath) => {
    share.path = path;
    share.at = performance.now();
    if (wasSent(path)) invitedCode = code;
  };
  const copy = (sheetError: unknown) => {
    const clipboard = navigator.clipboard as Clipboard | undefined;
    if (!clipboard) {
      settle(failedPath(sheetError));
      return;
    }
    clipboard.writeText(text).then(
      () => settle('copied'),
      () => settle(failedPath(sheetError)),
    );
  };
  if (typeof navigator.share !== 'function') {
    copy(null);
    return;
  }
  navigator.share({ text }).then(
    () => settle('sheet'),
    (error: unknown) => {
      if (afterSheet(error) === 'cancelled') settle('cancelled');
      else copy(error);
    },
  );
}

/** Leaves the room and goes back to the title. */
function leaveOnline(): void {
  session.leave();
  roomRaces = null;
  joinView = null;
  lobbyShareFirst = false;
  showList(false);
  onlineAlone = null;
  endOnlineRace();
  onlineDom?.hide();
  feed({ kind: 'online', on: false });
  if (screen.screen === 'online') feed({ kind: 'leaveOnline' });
}

/** The online race and its standings leave the screen (Leave, Menu, a replaced page). */
function endOnlineRace(): void {
  menuInput({ kind: 'close' });
  standingsOn = false;
  standingsDom?.show(false);
  ownRacing = false;
  onlineRace = false;
  stopWatching();
  hideWatch();
  session.setPath(null);
  stage?.setGhosts([]);
}

/**
 * Puts the room's race on top (FR-003): on the room's seed and the host's debug flags, with its
 * road, traffic and weather. Returns it at its first tick, or null with no stage.
 */
function setUpOnlineRace(params: RaceParams): RaceState | null {
  if (!stage || !loop) return null;
  raceSeed = params.seed;
  racesCreated += 1;
  // Online too, the tips are due with no saved best (spec 049 FR-004).
  tipsDue = best === null;
  racePath = createRoadPath(raceSeed);
  const options: RaceOptions = {
    ...(params.target !== null && { target: params.target }),
    ...(params.day !== null && { startDay: params.day }),
    path: racePath,
    // Only distance someone drove counts online (spec 047 FR-002).
    idle: true,
  };
  const race = createRace(raceSeed, options);
  raceStart = race;
  tips = createTips(tipsDone, race);
  crashDay = NO_CRASHES;
  // A room's race is never a race of the day (spec 043 FR-002).
  daily = null;
  dailyEnd = null;
  feed({ kind: 'daily', on: false });
  // A new race ends an arrest scene under way at once (spec 028 research R8).
  afterScene = null;
  tracking = null;
  lastFullPass = null;
  awards = NO_AWARDS;
  onlineRace = true;
  ownRacing = false;
  ownEnd = null;
  stopWatching();
  newBest = false;
  standingsOn = false;
  standingsDom?.show(false);
  onlineAlone = null;
  session.setPath(racePath);
  startDay();
  stage.setPath(racePath);
  stage.setTraffic(race.traffic);
  stage.setWeather(race.weather);
  holdSky(null);
  stage.setCarShown(true);
  stage.setFrame('race');
  handoverCanvas.hidden = true;
  resultDom?.show(false);
  onlineDom?.hide();
  raceQuick?.close();
  menuInput({ kind: 'close' });
  audio?.fadeOutTheme();
  // A hidden page draws no frame between two races, so the last one's sounds, a watcher's ambience
  // alone included, end here and not only in `updateRaceSound` (spec 019).
  audio?.raceStop();
  applyCar();
  audio?.racePrepare();
  feed({ kind: 'online', on: true });
  feed({ kind: 'onlineRace' });
  scoreboardStale = true;
  touchStale = true;
  tipStale = true;
  rowsStale = true;
  return race;
}

/**
 * This player's race in the room (FR-006), stepped on the room's clock; `own` is their car as the
 * others stepped it while the page was away. A page that comes back with no away state (a reload)
 * passes `last`, the seat's last status, even when null: its catch-up holds the idle count and the
 * mark the room had (spec 047 FR-004).
 */
function startOnlineRace(params: RaceParams, own: RaceState | null, last?: Status | null): void {
  const start = setUpOnlineRace(params);
  if (start === null) return;
  const race = own ?? start;
  const clock = session.raceClock(performance.now());
  const resume =
    own === null && last !== undefined && clock !== null
      ? resumeOf(start, Math.floor(clock), last)
      : null;
  ownRacing = true;
  tracking = trackRace(race);
  session.noteOwn(race);
  loop?.setDrive(onlineDrive(race, racePath, resume));
  // A page already hidden gets no event for it: its car runs with no input from the first tick, or
  // nobody would step it and the race would never end (spec 014 research R7).
  if (document.visibilityState === 'hidden') session.setHidden(true, race);
}

/** This page's own car while it races in the room's race, else null. */
const ownState = (): RaceState | null => (ownRacing ? (loop?.state() ?? null) : null);

/**
 * This page's own online race is over (spec 014 FR-001, FR-005): its result counts for the best.
 * The winner's car stops where it is until the standings, which follow at once; anyone else reads
 * the notice over the view of the player now followed (FR-002).
 */
function onOwnEnd(end: End): void {
  menuInput({ kind: 'close' });
  // Read before anything moves the drive: the own race's end state (spec 050 FR-006).
  const own = ownRacing ? (loop?.state() ?? null) : null;
  ownWhy =
    own !== null && own.result !== null
      ? { reason: endReason(own), tip: endTip(own, crashDay) }
      : { reason: null, tip: null };
  ownRacing = false;
  ownEnd = end;
  saveOwnEnd(end);
  earnOnline();
  if (end.kind === 'won') {
    holdPicture();
    return;
  }
  // A bust plays the arrest scene first: the notice and the watching follow it (spec 028 FR-007).
  if (sceneNow() !== null) {
    afterScene = () => watchAfterEnd(end);
    return;
  }
  watchAfterEnd(end);
}

/** The out notice, then the watching view (spec 014 FR-002). */
function watchAfterEnd(end: End): void {
  startWatching();
  const { language } = settings;
  const reason = ownWhy.reason ? reasonText(ownWhy.reason, language) : '';
  const tip = ownWhy.tip ? tipText(ownWhy.tip, language) : '';
  const texts = noticeTexts(end, newBest, language, reason, tip);
  // 8 s with a tip, or until the standings show (spec 050 FR-006).
  notice = { texts, lengthMs: noticeLength(texts), until: null };
}

/** The race on screen stays as it is: an ended race's clock must not step it for ever. */
function holdPicture(): void {
  const state = loop?.state();
  if (state) loop?.setDrive({ state, path: racePath, step: (current) => current });
}

/** From now on the view follows another player at the room's tick (FR-003, research R12). */
function startWatching(): void {
  if (!stage || !loop || raceStart === null) return;
  const start = raceStart;
  watch = { number: null, seen: null };
  stage.setCarShown(false);
  loop.setDrive({
    state: ownEnd === null ? start : (loop.state() ?? start),
    path: racePath,
    step: (current) => current,
    // The frame's own moment, so the followed ghost does not shake against the camera.
    clock: () => session.raceClock(frameNow),
    at: (asked) => {
      const tick = Math.max(asked, start.tick);
      return watchRace(start, tick, watchedCar(tick, start));
    },
  });
  scoreboardStale = true;
  touchStale = true;
}

function stopWatching(): void {
  watch = null;
  notice = null;
}

/** The speed and the overtakes left of a ghost's player: from their away car or their last status. */
function carOfGhost({ kept, status }: GhostState): { speed: number; left: number; mark: Mark } {
  if (kept !== null) {
    const { latest } = kept;
    return { speed: latest.car.speed, left: latest.day?.left ?? 0, mark: markOf(latest) };
  }
  return {
    speed: status?.speed ?? 0,
    left: status?.left ?? 0,
    mark: { day: status?.markDay ?? 1, distance: status?.markDistance ?? 0 },
  };
}

/**
 * The followed player's car at `tick`, as their ghost is placed; with no word of them yet, the car
 * drawn last moved on, or the race's first one.
 */
function watchedCar(tick: number, start: RaceState): WatchedCar {
  const ghost = watch?.number == null ? undefined : session.ghosts().get(watch.number);
  const place = ghost ? session.placeOf(ghost, tick, frameNow) : null;
  if (watch && ghost && place) {
    const { speed, left } = carOfGhost(ghost);
    watch.seen = { ...(watch.seen ?? statusOf(start)), tick, ...place, speed, left, crash: false };
    return { place, speed, left };
  }
  const seen = watch?.seen ?? statusOf(start);
  return { place: ghostPlace(seen, tick), speed: seen.speed, left: seen.left };
}

/** The other racing players in the scoreboard's order, whom a watching page can follow. */
const othersRacing = (): number[] =>
  shownRows.rows.filter((row) => row.racing && !row.own).map((row) => row.number);

/** The watching view's keys and buttons, which wait for the notice to go; Esc does not. */
function watchInput(action: WatchAction | null): void {
  if (watch === null || action === null || !onlineRaceOnTop()) return;
  if (action === 'menu') {
    // The watching view's Menu opens the menu of the race (spec 023 FR-005).
    menuInput({ kind: 'toggle' });
  } else if (notice === null) {
    watch.number = followNext(othersRacing(), watch.number, action === 'next' ? 1 : -1);
  }
}

/** Sends a quick message, in the lobby or with an online race on top only, and closes the choice. */
function say(id: QuickId): void {
  const inLobby = screen.screen === 'online' && onlineDom?.view().view === 'lobby';
  if (!inLobby && !onlineRaceOnTop()) return;
  if (session.say(id, performance.now())) quickSent = true;
  onlineDom?.closeQuick();
  raceQuick?.close();
}

/** Whether a key pressed on `target` is typed there. */
const isTyping = (target: EventTarget | null): boolean =>
  target instanceof HTMLInputElement && !target.readOnly;

function saveOwnEnd(end: End): void {
  saveIfBest({
    days: daysOf(end),
    distance: Math.max(0, end.distance),
    overtakes: end.overtakes,
  });
}

/** The page's own end as the table has it counts too: its page may have been closed at the time. */
function saveTableEnd(): void {
  const end = session.entries()?.find((entry) => entry.n === session.you())?.end;
  if (end) saveOwnEnd(end);
}

/** Every player's race has ended: the standings, over the race's last picture or the title drive. */
function openStandings(): void {
  // A bust that ended the race: the standings follow its arrest scene (spec 028 FR-007).
  if (sceneNow() !== null) {
    afterScene = openStandings;
    return;
  }
  menuInput({ kind: 'close' });
  ownRacing = false;
  saveTableEnd();
  earnOnline();
  if (onlineRace) holdPicture();
  stopWatching();
  onlineDom?.hide();
  standingsOn = true;
  renderStandings();
  feed({ kind: 'raceEnded' });
  standingsDom?.show(true);
  audio?.startTheme();
}

/** The standings from the room's table and who is in the room, on every change of either. */
function renderStandings(): void {
  if (!standingsOn || !standingsDom) return;
  const room = session.room();
  const entries = session.entries();
  if (room === null || entries === null) return;
  const you = session.you();
  const texts = standingsTexts(entries, you, best, newBest, settings.language);
  if (texts === null) return;
  const text = TEXT[settings.language];
  const offered = startOffered(room);
  const withSwitch = switchOffered(room);
  feed({ kind: 'rematch', offered });
  feed({ kind: 'open', offered: withSwitch });
  menuDom?.setSwitch(room.open);
  // Rematch for everybody with 2 or more connected, pressed once ready (spec 051 FR-005).
  const button = rematchButton(room.players, you, room.rematch?.ready ?? [], room.host);
  menuDom?.setReady(offered && button === 'ready');
  let message = '';
  if (session.connection() !== 'open') message = text.unreachable;
  else if (!offered && button === 'alone') message = text.waitAlone.replace('{code}', room.code);
  // Who joined, or the count, in the panel (FR-001, FR-005); the waiting line in Rematch's place.
  const line = roomLineNow(room, performance.now());
  roomLine =
    message === ''
      ? line
      : {
          kind: button === 'alone' && message !== text.unreachable ? 'waitPlayers' : 'none',
          text: message,
        };
  standingsDom.set({
    ...texts,
    rows: texts.rows.map((row) => ({ ...row, color: hexOf(playerColor(row.number)) })),
    message,
    line: lineView(room, line),
    reduced: settings.reduceEffects,
  });
  standingsDom.layout(
    standingsLayout(window.innerWidth, window.innerHeight, withSwitch, touchArea.safe),
  );
}

/** The standings' room line on every frame: the count's seconds fall while nothing else changes. */
function updateStandingsLine(now: number): void {
  const room = session.room();
  if (!standingsOn || !standingsDom || room === null || roomLine === null) return;
  if (roomLine.kind !== 'count' && roomLine.kind !== 'joined' && roomLine.kind !== 'none') return;
  if (roomLine.text !== '' && roomLine.kind === 'none') return;
  const line = roomLineNow(room, now);
  if (line.text === roomLine.text) return;
  roomLine = line;
  standingsDom.setLine(lineView(room, line), settings.reduceEffects);
}

/** The host starts the room's race (the lobby's Start, the standings' Rematch): its seed and flags. */
function startRoomRace(): void {
  const room = session.room();
  const you = session.you();
  // A ready guest's Rematch does nothing more; the host's always starts at once (spec 051 FR-005),
  // also for a ready guest who has become the host.
  if (you !== null && room !== null && room.host !== you && room.rematch?.ready.includes(you))
    return;
  session.start({
    seed: flags.seed ?? randomSeed(),
    target: flags.target ?? null,
    day: flags.day ?? null,
  });
}

/** The online race's drive: no input while the page is away, the room's clock, every tick heard. */
function onlineDrive(state: RaceState, road: RoadPath, resume: Resume | null = null): Drive {
  return {
    state,
    path: road,
    step: (current) => {
      const command = session.isAway() ? NEUTRAL : controls.command();
      const next = stepOnline(current, command, road, resume);
      raceTick(current, next);
      session.noteOwn(next);
      return next;
    },
    clock: () => session.raceClock(performance.now()),
  };
}

/** An online race is on top (its count included): no pause, no step (FR-006). */
const onlineRaceOnTop = (): boolean => onlineRace && screen.screen === 'race';

function hexOf(color: number): string {
  return `#${color.toString(16).padStart(6, '0')}`;
}

function nameOf(room: RoomView, number: number): string {
  const player = room.players.find((p) => p.n === number);
  const driver = TEXT[settings.language].driver;
  return shownNickname(player?.nick ?? '', number, session.you(), driver, player?.name);
}

/**
 * Whether Rematch on the standings is offered to this page: to everybody with 2 or more connected
 * and nobody racing (spec 051 FR-005), shown as pressed once ready.
 */
function startOffered(room: RoomView | null): boolean {
  if (room === null || session.connection() !== 'open') return false;
  return (
    room.phase === 'lobby' &&
    !room.players.some((p) => p.racing) &&
    rematchButton(room.players, session.you(), []) === 'offered'
  );
}

/** The lobby's Start (the host's), or a guest's Rematch while a count runs (spec 051 FR-005). */
function lobbyButton(room: RoomView): ReturnType<typeof lobbyStart> {
  if (session.connection() !== 'open' || room.phase !== 'lobby') return null;
  return lobbyStart(room, session.you());
}

/** The rematch count's line at `now`, else who joined since the last race (spec 051). */
function roomLineNow(room: RoomView, now: number): RoomLine {
  const text = TEXT[settings.language];
  const ms = session.rematchMsLeft(now);
  const first = room.rematch?.ready[0];
  const count =
    ms !== null && first !== undefined
      ? countLine(text, nameOf(room, first), countSeconds(ms))
      : null;
  const joined = room.race === null ? [] : joinedPlayers(room.players);
  return standingsLine(
    text,
    count,
    joined.map((n) => nameOf(room, n)),
  );
}

/** The line as the count's DOM draws it: its text, the count and the ready players' marks. */
function lineView(room: RoomView, line: RoomLine): CountLineView {
  return {
    text: line.text,
    count: line.count ?? null,
    marks: (line.count ? (room.rematch?.ready ?? []) : []).map((number) => ({
      number,
      color: hexOf(playerColor(number)),
    })),
  };
}

/** Whether the switch "Open to everyone" is offered to this page: the host's only (spec 015). */
function switchOffered(room: RoomView): boolean {
  return session.connection() === 'open' && room.host === session.you();
}

/** The list of open rooms, or what it says instead (spec 015 FR-003). */
function renderList(dom: OnlineDom): void {
  const text = TEXT[settings.language];
  const rooms = openRooms.rooms();
  const view = listView(openRooms.state(), rooms);
  let message = listMessage;
  if (view === 'failed') message = text.listFailed;
  else if (view === 'connecting' || session.connection() === 'connecting')
    message = text.connecting;
  else if (view === 'empty') message ??= text.noOpenRooms;
  dom.showRooms({
    rooms: rooms.map((room) => {
      const full = isFull(room);
      const entry = full ? text.roomEntryFull : text.roomEntry;
      return {
        ...room,
        full,
        text: entry.replace('{code}', room.code).replace('{n}', String(room.players)),
      };
    }),
    message,
  });
}

/** What a player in the lobby is saying, or ''. */
function lineText(number: number, now: number): string {
  const said = session.quick(number, now);
  return said ? quickText(said.id, settings.language) : '';
}

/** The online screen's content from the session, once per frame while it is on top. */
function renderOnline(now: number): void {
  if (!onlineDom) return;
  if (screen.screen !== 'online') {
    if (onlineDom.view().view !== null) onlineDom.hide();
    // Neither the lobby nor the standings: no room line (the snapshot's).
    if (!standingsOn) roomLine = null;
    return;
  }
  const text = TEXT[settings.language];
  if (onlineAlone !== null) {
    onlineDom.showMessage(onlineAlone);
    return;
  }
  const room = session.room();
  const code = session.code();
  if (listOn) {
    renderList(onlineDom);
    return;
  }
  if (room === null || code === null) {
    roomLine = null;
    const pending = pendingView({
      code,
      joinView: joinView !== null,
      connection: session.connection(),
      failures: session.failures(),
      refusal: onlineFormMessage,
    });
    if (pending === 'join' && joinView !== null) {
      onlineDom.showJoin({
        code: joinView.code,
        heading: text.roomHeading.replace('{code}', joinView.code),
        nickname: joinView.nickname,
        draws: joinView.draws,
      });
      return;
    }
    if (pending === 'connecting' || pending === 'unreachable') {
      onlineDom.showMessage(pending === 'connecting' ? text.connecting : text.unreachable);
      return;
    }
    const nickname = formNickname ?? settings.nickname;
    onlineDom.showForm(nickname, code ?? flags.room ?? '', onlineFormMessage);
    return;
  }
  const you = session.you();
  const mine = room.players.find((p) => p.n === you);
  const connection = session.connection();
  let message = '';
  if (connection === 'closed' || connection === 'connecting') message = text.unreachable;
  else if (room.phase !== 'lobby' && !mine?.racing)
    message = mine?.raced ? text.waitRacing : text.nextRace;
  else if (
    room.players.length < 2 ||
    (room.host === you && room.players.filter((p) => p.connected).length < 2)
  )
    // Alone in a room this page made again, or once its invite went out (spec 051 FR-003).
    message =
      room.players.length === 1 && aloneAfter(session.again() > 0, invitedCode, room.code)
        ? text.aloneAgain
        : text.waitPlayers;
  // The rematch count in place of "Waiting for the host to start", never beside it (FR-005).
  const counting = message === '' && room.rematch !== null ? roomLineNow(room, now) : null;
  if (counting?.kind === 'count') message = counting.text;
  else if (message === '' && room.host !== you) message = text.waitHost;
  const kind =
    counting?.kind === 'count'
      ? 'count'
      : message === text.aloneAgain
        ? 'alone'
        : message === text.waitPlayers
          ? 'waitPlayers'
          : message === text.waitHost
            ? 'waitHost'
            : 'none';
  // The invite's confirmation, from the lobby's Share or from a result (spec 051 FR-002); the
  // count stays.
  // count stays. The snapshot reads the line drawn (PR #230's review).
  const copied =
    kind !== 'count' && fromHere(lastInvite, room.code) && labelMsLeft(lastInvite, now) > 0;
  if (copied) message = lastInvite?.path === 'copied' ? text.linkCopied : text.notShared;
  roomLine =
    kind === 'count' && counting ? counting : { kind: copied ? 'none' : kind, text: message };
  const button = lobbyButton(room);
  onlineDom.showLobby({
    heading: text.roomHeading.replace('{code}', room.code),
    link: roomLink(room.code),
    players: room.players.map((p) => ({
      number: p.n,
      says: lineText(p.n, now),
      text: `${p.n}. ${nameOf(room, p.n)}`,
      color: hexOf(playerColor(p.n)),
      marks: [
        p.n === room.host ? text.hostMark : '',
        p.n === you ? text.youMark : '',
        p.racing ? text.racingMark : '',
        p.away ? text.awayMark : '',
        p.connected ? '' : text.offlineMark,
      ]
        .filter((mark) => mark !== '')
        .join(' · '),
    })),
    message,
    count: counting?.kind === 'count' ? lineView(room, counting) : null,
    reduced: settings.reduceEffects,
    startOffered: button !== null,
    startLabel: button === 'start' ? 'start' : 'rematch',
    startPressed: button === 'ready',
    open: room.open,
    switchOffered: switchOffered(room),
    shareFirst: lobbyShareFirst || (fromHere(lastInvite, room.code) && needsShare(lastInvite)),
  });
}

/** One ghost as the snapshot and the drawing see it this frame. */
interface GhostFrame {
  readonly number: number;
  readonly nickname: string;
  readonly color: number;
  readonly car: CarId;
  readonly statusTick: number | null;
  readonly statusAgeMs: number | null;
  readonly distance: number;
  readonly offset: number;
  readonly heading: number;
  readonly gap: number;
  readonly away: boolean;
  readonly stale: boolean;
  readonly drawn: boolean;
  readonly opacity: number;
  readonly share: number;
  readonly marker: null | { side: 'ahead' | 'behind'; text: string; rect: Box | null };
  readonly label: { x: number; y: number } | null;
  /** The player's quick message, as on their row, or ''. */
  readonly says: string;
}
let ghostFrames: GhostFrame[] = [];

/**
 * What the messages button keeps clear of: the scoreboard and the touch brake button (spec 039 plan
 * D16: never the photo or the written notice, so a resize during a photo cannot move it).
 */
function markerAvoid(): Box[] {
  const avoid: Box[] = [];
  if (scoreboard?.isShown()) {
    avoid.push(toRect(scoreboard.view().rect));
  }
  const brake = brakeBox();
  if (brake) avoid.push(toRect(brake));
  return avoid;
}

/**
 * What the online strips keep clear of (spec 039 plan D15, D16): the board and the brake, the photo
 * of the fine or the written notice in its stead (spec 038 FR-006), and the Menu button with touch on.
 */
function stripsAvoid(): Box[] {
  const notice =
    fineNoticeIn === 'main'
      ? (fineDom?.view() ?? null)
      : fineNoticeIn === 'second'
        ? (fineDom?.secondView() ?? null)
        : null;
  const brake = brakeBox();
  return stripAvoidList({
    board: scoreboard?.isShown() ? toRect(scoreboard.view().rect) : null,
    brake: brake ? toRect(brake) : null,
    menu: touchOn ? (touchArea.pause ?? null) : null,
    photo: photoOn && photoPlace ? photoPlace.rect : null,
    notice: notice?.rect ?? null,
  });
}

function toRect(box: { left: number; top: number; right: number; bottom: number }): Box {
  const { left, top, right, bottom } = box;
  return { x: left, y: top, width: right - left, height: bottom - top };
}

/**
 * The messages button and the open choice (spec 015 FR-007), with touch on only. Placed clear of
 * the widest rows and, while watching, of the bar that comes after the notice, so they stay where they
 * are until the screen or the scoreboard changes. Returns the button's box for the markers.
 */
function updateQuick(): Box[] {
  if (!touchOn || !raceQuick || !stage || !scoreboard) return [];
  if (scoreboardStale) {
    // Laid out later in this frame.
    quickStale = true;
  } else if (quickStale) {
    raceQuick.place(quickPlace(touchArea), quickChoiceLayout(touchArea, stage.view().carSweep));
    quickStale = false;
  }
  const { button } = raceQuick.view();
  return button ? [button] : [];
}

/** The widest rows of an online race: 8 players with the longest texts. */
function widestRows(area: TouchArea): Box {
  const viewport = { width: window.innerWidth, height: window.innerHeight };
  return rowsLayout(viewport, area.horizonY, MAX_ROWS_PX, MAX_PLAYERS, area.safe);
}

/** The messages button's place over an online race, clear of the car, the rows and the bar. */
function quickPlace(area: TouchArea): Box {
  const viewport = { width: window.innerWidth, height: window.innerHeight };
  const sweep = stage ? [toRect(stage.view().carSweep)] : [];
  const bar =
    watch && scoreboard
      ? Object.values(watchLayout(viewport, scoreboard.view().rect, area.safe))
      : [];
  // The online race menu's first place too (spec 033: above the nitro button it could meet it).
  const panel = raceMenuLayout(area, []).panel;
  return quickButtonLayout(area, [...sweep, widestRows(area), ...markerAvoid(), ...bar, panel]);
}

/** The Menu button of an online race (spec 023 FR-006): above the messages button. */
function menuPlace(area: TouchArea): Box {
  // The panel's first place too, so that the open menu never covers its own button.
  const avoid = [widestRows(area), brakeRect(area), raceMenuLayout(area, []).panel];
  if (stage) avoid.push(toRect(stage.view().carSweep));
  if (scoreboard) avoid.push(toRect(scoreboard.view().rect));
  return menuButtonLayout(area, quickPlace(area), avoid);
}

// ---------------------------------------------------------------------------------------------
// The menu during an online race (spec 023): open over the race, which goes on for everyone.
// ---------------------------------------------------------------------------------------------

let raceMenu: RaceMenuState = MENU_CLOSED;
let raceMenuDom: RaceMenuDom | undefined;
/** The panel's place, worked out again when it opens and after a resize. */
let raceMenuPlace: RaceMenuLayout | null = null;
let raceMenuStale = true;

/** Feeds the menu one input and does its action; true when the input was the menu's. */
function menuInput(input: RaceMenuInput): boolean {
  if (input.kind !== 'close' && !onlineRaceOnTop()) return false;
  const opening = raceMenu.view === null;
  const step = reduceRaceMenu(raceMenu, input);
  raceMenu = step.state;
  if (opening && raceMenu.view !== null) {
    // Opening the menu closes the quick message panel (FR-002).
    raceQuick?.close();
    raceMenuStale = true;
  }
  if (step.action === 'leave') leaveRace();
  else if (step.action !== null) act(step.action);
  return step.used;
}

/**
 * Leave race, confirmed (FR-004): the page's own race counts for the best as one that ended now,
 * as spec 017's give up does; then the room is left for good and the title screen opens. A page
 * that watches has saved its end already.
 */
function leaveRace(): void {
  const own = ownState();
  if (own) {
    const { days, distance, overtakes } = resultNow(own);
    saveIfBest({ days, distance, overtakes });
  }
  // First, while the race on top is still a room's.
  feed({ kind: 'leaveOnline' });
  leaveOnline();
  openTitle();
}

/** What the panel avoids on a landscape screen: everything the race shows below the horizon. */
function raceMenuAvoid(): Box[] {
  const avoid = [widestRows(touchArea), ...stripsAvoid()];
  if (stage) avoid.push(toRect(stage.view().carSweep));
  const quick = raceQuick?.view().button;
  if (quick) avoid.push(quick);
  if (shownWatch) avoid.push(...Object.values(shownWatch.layout));
  return avoid;
}

/** The menu on each frame: closed off an online race, placed when stale, drawn from its state. */
function updateRaceMenu(): void {
  if (!raceMenuDom) return;
  if (raceMenu.view !== null && (!onlineRaceOnTop() || !raceShown())) menuInput({ kind: 'close' });
  const open = raceMenu.view !== null;
  watchDom?.setCovered(open && window.innerWidth < window.innerHeight);
  if (!open) {
    raceMenuDom.hide();
    return;
  }
  if (raceMenuStale || raceMenuPlace === null) {
    raceMenuPlace = raceMenuLayout(touchArea, raceMenuAvoid());
    raceMenuStale = false;
  }
  raceMenuDom.render(raceMenu, raceMenuPlace, raceMenuTexts());
}

/** The panel's texts in the player's language (FR-003). */
function raceMenuTexts() {
  const { language, muted, volume } = settings;
  const text = TEXT[language];
  const labels: Record<RaceMenuButton, string> = {
    continue: text.continueRace,
    volumeDown: '−',
    volumeUp: '+',
    mute: muted ? text.soundOff : text.soundOn,
    language: TEXT[language === 'en' ? 'pt' : 'en'].languageName,
    leave: text.leaveRace,
    back: text.back,
    confirm: text.leaveRace,
  };
  return {
    heading: raceMenu.view === 'question' ? text.askLeaveRace : text.menu,
    line: text.raceGoesOn,
    volume: text.volume.replace('{value}', String(volume)),
    volumeDownName: text.volumeDown,
    volumeUpName: text.volumeUp,
    labels,
  };
}

/** The menu as drawn, for the snapshot (contracts/debug-api.md). */
function raceMenuSnapshot() {
  const drawn = raceMenuDom?.view() ?? null;
  if (drawn === null) return null;
  const { volume, ...rest } = drawn;
  return {
    ...rest,
    volume: {
      value: settings.volume,
      text: volume?.text ?? '',
      rect: volume?.rect ?? null,
    },
    muted: settings.muted,
    language: settings.language,
  };
}

/** The race's table for the rows, with this page's own end also before the room has it. */
function raceEntries(): readonly Entry[] {
  const you = session.you();
  return (session.entries() ?? []).map((entry) =>
    entry.n === you && entry.end === null && ownEnd && ownEnd.kind !== 'won'
      ? { ...entry, end: ownEnd }
      : entry,
  );
}

type PlacedCar = WatchedCar & { readonly distance: number; readonly mark: Mark };

/** Every player's car at `tick`: the others' as their ghosts, this page's own moved on to it. */
function carsAt(tick: number, own: RaceState | null): Map<number, PlacedCar> {
  const cars = new Map<number, PlacedCar>();
  for (const ghost of session.ghosts().values()) {
    const place = session.placeOf(ghost, tick, frameNow);
    if (place) cars.set(ghost.number, { place, distance: place.distance, ...carOfGhost(ghost) });
  }
  const you = session.you();
  if (own !== null && you !== null) {
    const status = statusOf(own);
    const place = ghostPlace(status, tick);
    const { speed, left } = status;
    cars.set(you, { place, distance: place.distance, speed, left, mark: markOf(own) });
  }
  return cars;
}

/**
 * The rows of every player, the notice and the watching view's bar (FR-002 to FR-004) at `tick`;
 * returns their boxes, for the markers to keep clear of.
 */
function updateWatch(cars: ReadonlyMap<number, PlacedCar>, tick: number, start: RaceState): Box[] {
  if (!watchDom) return [];
  const { language } = settings;
  const text = TEXT[language];
  const viewport = { width: window.innerWidth, height: window.innerHeight };
  const { horizonY } = touchArea;
  const unheard = {
    distance: start.car.distance,
    left: start.day?.target ?? 0,
    mark: markOf(start),
  };
  const rows = playerRows(
    raceEntries(),
    cars,
    unheard,
    session.you(),
    language,
    (number) => session.quick(number, frameNow),
    session.room()?.players,
  ).map((row) => ({ ...row, color: hexOf(playerColor(row.number)) }));
  shownRows = { rows, tick };
  const rowsBox = watchDom.setRows(
    rows,
    (width) => rowsLayout(viewport, horizonY, width, rows.length, touchArea.safe),
    rowsStale,
  );
  shownRowsBox = rowsBox;
  rowsStale = false;

  // Timed from its first frame (spec 014's 4 s, 8 s with a tip, spec 050 FR-006).
  if (notice && notice.until === null) notice.until = frameNow + notice.lengthMs;
  if (notice && notice.until !== null && frameNow >= notice.until) notice = null;
  if (notice) {
    const { tipShown, ...rect } = noticeLayout(viewport, horizonY, rowsBox, touchArea.safe, {
      reason: notice.texts.reason,
      tip: notice.texts.tip,
      avoid: noticeAvoid(),
    });
    shownNotice = { texts: notice.texts, rect, tipShown };
  } else {
    shownNotice = null;
  }
  watchDom.setNotice(shownNotice);

  shownWatch = null;
  if (watch) {
    watch.number = followed(othersRacing(), watch.number);
    const row = rows.find((r) => r.number === watch?.number);
    if (row && notice === null && scoreboard) {
      const { number, nickname, color } = row;
      shownWatch = {
        number,
        nickname,
        color,
        text: text.watching.replace('{nickname}', nickname),
        tick,
        place: watchedCar(tick, start).place,
        layout: watchLayout(viewport, scoreboard.view().rect, touchArea.safe),
      };
    }
  }
  watchDom.setBar(
    shownWatch && {
      ...shownWatch,
      previous: text.previousPlayer,
      next: text.nextPlayer,
      menu: text.menu,
    },
  );
  return [
    ...(rowsBox ? [rowsBox] : []),
    ...(shownNotice ? [shownNotice.rect] : []),
    ...(shownWatch ? Object.values(shownWatch.layout) : []),
  ];
}

/** What the out notice keeps clear of: the touch buttons and the messages (spec 050 FR-006). */
function noticeAvoid(): Box[] {
  const avoid: Box[] = [];
  const brake = brakeRect(touchArea);
  if (touchOn) avoid.push(brake, nitroRect(touchArea));
  if (touchOn && touchArea.pause) avoid.push(touchArea.pause);
  const quick = raceQuick?.view();
  if (quick?.button) avoid.push(quick.button);
  if (quick?.choice) avoid.push(quick.choice.rect);
  return avoid;
}

/** No room's race on top: no rows, notice or watching view. */
function hideWatch(): void {
  shownRows = { rows: [], tick: 0 };
  shownRowsBox = null;
  shownNotice = null;
  shownWatch = null;
  watchDom?.hide();
  raceQuick?.hide();
  quickStale = true;
  hideLines();
}

/** No warning and no line. */
function hideLines(): void {
  shownWarning = null;
  shownLine = null;
  onlineLinesDom?.setWarning('', '', () => null, settings.reduceEffects);
  onlineLinesDom?.setLine('', '', () => null, settings.reduceEffects);
}

/** A rectangle as a key's part. */
const keyOf = (r: Box | null | undefined): string =>
  r ? `${Math.round(r.x)},${Math.round(r.y)},${Math.round(r.width)},${Math.round(r.height)}` : '-';

/**
 * The Still there warning on the page's own race (FR-005) and the line of what the last one racing
 * is missing (FR-006), each placed clear of the road ahead, the scoreboard, the rows, the touch
 * buttons and the messages (research R10), and of the car's sweep where they can be.
 */
function updateLines(state: RaceState): void {
  if (!onlineLinesDom || !stage) return;
  const { language, reduceEffects } = settings;
  const viewport = { width: window.innerWidth, height: window.innerHeight };
  const { horizonY } = touchArea;
  const board = scoreboard?.isShown() ? toRect(scoreboard.view().rect) : null;
  const rows = widestRows(touchArea);
  const brake = brakeBox();
  const quick = raceQuick?.view();
  const choice = quick?.choice?.rect ?? null;
  const menu = touchOn && watch === null ? (touchArea.pause ?? null) : null;
  const bar = shownWatch ? Object.values(shownWatch.layout) : [];
  const common = [
    viewport.width,
    viewport.height,
    horizonY,
    keyOf(board),
    keyOf(rows),
    keyOf(brake && toRect(brake)),
    keyOf(quick?.button),
    keyOf(choice),
    keyOf(menu),
    bar.map(keyOf).join(';'),
  ].join('|');
  const avoidNow = (): Box[] => [
    ...stage!
      .roadAheadBands()
      .map((b) => ({ x: b.left, y: b.top, width: b.right - b.left, height: b.height })),
    ...(board ? [board] : []),
    rows,
    ...(brake ? [toRect(brake)] : []),
    ...(quick?.button ? [quick.button] : []),
    ...(choice ? [choice] : []),
    ...(menu ? [menu] : []),
    ...bar,
  ];
  const soft = [toRect(stage.view().carSweep)];

  // The warning: the page's own car only (never while watching).
  const count = watch === null && state.result === null ? (state.idle?.count ?? 0) : 0;
  const warningText = stillThereText(count, language);
  shownWarning =
    warningText === '' ? null : { n: Math.ceil((IDLE_OUT_TICKS - count) / 60), text: warningText };
  onlineLinesDom.setWarning(
    warningText,
    `${common}|${language}`,
    () => stillThereLayout({ viewport, horizonY, avoid: avoidNow(), soft }),
    reduceEffects,
  );

  // The line: from the race's table and every racing car's idle count and mark.
  const entries = raceEntries();
  const cars = new Map<number, CarIdle>();
  for (const { n, end } of entries) {
    if (end !== null) continue;
    const car = session.carIdle(n);
    if (car) cars.set(n, car);
  }
  const line = missingLine(entries, session.you(), cars);
  const room = session.room();
  const lineText = line && room ? missingLineText(line, nameOf(room, line.whose), language) : '';
  // On a busted page the line waits for the arrest scene (spec 050 FR-007).
  lineWaits = lineText !== '' && sceneNow() !== null;
  shownLine = line && lineText !== '' ? { line, text: lineText } : null;
  const warningRect = onlineLinesDom.warningRect();
  // The box as wide as its own text (spec 050 FR-007).
  const forms = lineText === '' ? null : onlineLinesDom.measure(lineText);
  const outNotice = shownNotice?.rect ?? null;
  onlineLinesDom.setLine(
    lineWaits ? '' : lineText,
    `${common}|${keyOf(warningRect)}|${keyOf(outNotice)}|${forms?.one}|${forms?.two}`,
    () =>
      missingLineLayout(
        {
          viewport,
          horizonY,
          // Clear of the out notice too (spec 050, the reviewer's note).
          avoid: [
            ...avoidNow(),
            ...(warningRect ? [warningRect] : []),
            ...(outNotice ? [outNotice] : []),
          ],
          soft,
        },
        shownRowsBox ?? rows,
        forms?.one ?? MISSING_LINE_EMS,
        // While the player drives to win (no warning), never over their car.
        line?.kind === 'pass' && warningRect === null,
        forms?.two ?? null,
      ),
    reduceEffects,
  );
}

/** The online part of each frame: statuses, away cars, the ghosts and markers. */
function updateOnline(): void {
  const now = performance.now();
  frameNow = now;
  session.frame(now, ownState());
  // Read after the session, which may have ended this page's race.
  const state = onlineRace ? (loop?.state() ?? null) : null;
  renderOnline(now);
  updateStandingsLine(now);
  const room = session.room();
  const start = raceStart;
  if (!onlineRaceOnTop() || state === null || start === null || room === null || !raceShown()) {
    hideWatch();
    ghostFrames = [];
    // The day's ghost is placed again by the draw itself (`placeDailyGhost`); its label and marker here.
    stage?.setGhosts([]);
    showDailyGhost();
    return;
  }
  // While watching, the moment the loop draws: between the clock's last two whole ticks.
  const clock = session.raceClock(now) ?? state.tick;
  const tick = watch ? Math.max(clock - 1, start.tick) : Math.floor(clock);
  const cars = carsAt(tick, watch ? null : state);
  const avoid = [...stripsAvoid(), ...updateWatch(cars, tick, start), ...updateQuick()];
  updateLines(state);
  const viewport = { width: window.innerWidth, height: window.innerHeight };
  const viewerDistance = watch ? watchedCar(tick, start).place.distance : state.car.distance;
  const frames: GhostFrame[] = [];
  const draws: GhostDraw[] = [];
  const labelPoints = stage?.ghostLabels() ?? [];
  for (const { ghost, player, place, color, gap, drawn } of ghostsToShow(
    session.ghosts().values(),
    room.players,
    cars,
    session.you(),
    viewerDistance,
    MAX_GHOSTS,
  )) {
    const stale = ghostStale(ghost, now);
    const opacity = stale ? STALE_OPACITY : GHOST_OPACITY;
    const name = nameOf(room, ghost.number);
    const slot = draws.length;
    const speed = cars.get(ghost.number)?.speed ?? 0;
    // While watching there is no car of the player's own to keep clear.
    const share = watch ? 1 : clearShare(gap, place.offset - state.car.offset);
    if (drawn) draws.push({ ...place, color, car: player.car, opacity, speed, share });
    frames.push({
      number: ghost.number,
      nickname: name,
      color,
      car: player.car,
      statusTick: ghost.status?.tick ?? null,
      statusAgeMs: ghost.status ? now - ghost.arrivedAt : null,
      distance: place.distance,
      offset: place.offset,
      heading: place.heading,
      gap,
      away: ghost.kept !== null || player.away,
      stale,
      drawn,
      opacity: drawn ? opacity : 0,
      share,
      marker: drawn
        ? null
        : { side: gap > 0 ? 'ahead' : 'behind', text: markerText(name, gap), rect: null },
      label: drawn ? (labelPoints[slot] ?? null) : null,
      says: shownRows.rows.find((row) => row.number === ghost.number)?.says ?? '',
    });
  }
  stage?.setGhosts(draws);
  const labels: (Label | null)[] = frames
    .filter((f) => f.drawn && f.label !== null)
    .map((f) => ({
      number: f.number,
      x: f.label!.x,
      y: f.label!.y,
      text: f.nickname,
      says: f.says,
      color: hexOf(f.color),
      opacity: (f.opacity < 0.4 ? 0.6 : 1) * (f.says === '' ? f.share : 1),
    }));
  onlineDom?.setLabels(labels, viewport, touchArea.horizonY);
  const marked = frames.filter((f) => f.marker !== null);
  const boxes = layoutMarkers(
    marked.map((f) => ({ side: f.marker!.side, tall: f.says !== '' })),
    { ...viewport, horizonY: touchArea.horizonY, margin: 12, avoid },
  );
  const markers: (Marker | null)[] = marked.map((f, i) => {
    const box = boxes[i] ?? null;
    (f.marker as { rect: Box | null }).rect = box;
    if (box === null) return null;
    const says = box.height === MARKER_TALL ? f.says : '';
    return { number: f.number, box, text: f.marker!.text, says, color: hexOf(f.color) };
  });
  onlineDom?.setMarkers(markers);
  ghostFrames = frames;
}

/** The day's ghost as the last draw placed it (spec 043 FR-004), or null with none. */
interface DailyGhostFrame {
  /** The tick it was read at: the drawn tick, held at the race's own (the arrest scene runs on). */
  readonly tick: number;
  readonly place: TrackPlace;
  readonly gap: number;
  readonly end: number;
  readonly car: CarId;
  readonly share: number;
  readonly fade: number;
  /** Before its end and on the drawn stretch. */
  readonly drawn: boolean;
  /** Before its end: drawn, or told by its marker. */
  readonly shown: boolean;
}
let dailyGhost: DailyGhostFrame | null = null;
/** The day's ghost's label and marker as last written, for the snapshot. */
let dailyGhostMarks: {
  label: { text: string; x: number; y: number; opacity: number } | null;
  marker: { text: string; side: 'ahead' | 'behind'; rect: Box | null; opacity: number } | null;
} = { label: null, marker: null };
const DAILY_GHOST_COLOR = PALETTE.swatches.player2;

/**
 * Places the day's ghost for the draw of `pose` (spec 043 FR-004), right before it, so it is read at
 * the same tick as the drawn car: the moment drawn, held at the race's own tick, which stands still in
 * every pause and in the arrest scene. Nothing is drawn after its try's end. Called on every draw.
 */
function placeDailyGhost(pose: CarPose): void {
  dailyGhost = null;
  const run = daily;
  const state = loop?.state();
  // Also behind the pause's screens and the result, where the race stays drawn: the ghost stands still.
  if (!stage || run?.ghost == null || !state || onlineRace) return;
  const { track, end, car } = run.ghost;
  const tick = Math.min(pose.tick, state.tick);
  const place = trackAt(track, tick);
  const gap = place.distance - pose.distance;
  const share = clearShare(gap, place.offset - pose.offset);
  const fade = endFade(tick, end);
  const shown = tick < end;
  const drawn = shown && inDrawnStretch(gap);
  dailyGhost = { tick, place, gap, end, car, share, fade, drawn, shown };
  if (!drawn) return;
  const { distance, offset, heading, speed } = place;
  const opacity = GHOST_OPACITY * fade;
  stage.setGhosts([
    { distance, offset, heading, color: DAILY_GHOST_COLOR, car, opacity, speed, share },
  ]);
}

/** The day's ghost's label over its car, or its marker at the screen's edge, as the last draw left it. */
function showDailyGhost(): void {
  // Behind a menu only the car stays: a label or a marker would lie over the menu's buttons.
  const frame = dailyGhost !== null && raceShown() && !onlineRace ? dailyGhost : null;
  dailyGhostMarks = { label: null, marker: null };
  const viewport = { width: window.innerWidth, height: window.innerHeight };
  const text = TEXT[settings.language].dailyGhost;
  const color = hexOf(DAILY_GHOST_COLOR);
  if (frame === null || !frame.shown) {
    onlineDom?.setLabels([], viewport, 0);
    onlineDom?.setMarkers([]);
    return;
  }
  if (frame.drawn) {
    onlineDom?.setMarkers([]);
    const point = stage?.ghostLabels()[0] ?? null;
    if (point === null) {
      onlineDom?.setLabels([], viewport, 0);
      return;
    }
    const opacity = frame.share * frame.fade;
    dailyGhostMarks.label = { text, x: point.x, y: point.y, opacity };
    onlineDom?.setLabels(
      [{ number: 0, x: point.x, y: point.y, text, says: '', color, opacity }],
      viewport,
      touchArea.horizonY,
    );
    return;
  }
  onlineDom?.setLabels([], viewport, 0);
  const side = frame.gap > 0 ? 'ahead' : 'behind';
  const [box] = layoutMarkers([{ side, tall: false }], {
    ...viewport,
    horizonY: touchArea.horizonY,
    margin: 12,
    avoid: stripsAvoid(),
  });
  const marker = markerText(text, frame.gap);
  dailyGhostMarks.marker = { text: marker, side, rect: box ?? null, opacity: frame.fade };
  onlineDom?.setMarkers(
    box ? [{ number: 0, box, text: marker, says: '', color, opacity: frame.fade }] : [],
  );
}

/** How long Share's label reads "Copied" (spec 043 FR-007). */
const COPIED_MS = 2000;
/** The last Share press of this page, for its label and the snapshot. */
let lastShare: {
  readonly text: string;
  readonly url: string;
  path: 'sheet' | 'aborted' | 'copied' | 'failed' | 'pending';
  copiedAt: number;
} | null = null;

/** The race of the day's own link: the page's address with `?daily=1`, nothing else (FR-007). */
const dailyLink = (): string => `${location.origin}${location.pathname}?daily=1`;

/**
 * Shares the day's best (spec 043 FR-007), inside the press's gesture: the device's share sheet where
 * there is one (closing it does nothing), else, or when it fails otherwise, the text, a space and the
 * link on the clipboard, and "Copied" in the button for 2 s. Nothing leaves the device otherwise.
 */
function shareDaily(): void {
  const best = dailyEnd?.best;
  if (!best) return;
  const share = {
    text: shareText(settings.language, best.date, best),
    url: dailyLink(),
    path: 'pending' as 'sheet' | 'aborted' | 'copied' | 'failed' | 'pending',
    copiedAt: -Infinity,
  };
  lastShare = share;
  const copy = () => {
    const clipboard = navigator.clipboard as Clipboard | undefined;
    if (!clipboard) {
      share.path = 'failed';
      share.copiedAt = performance.now();
      return;
    }
    clipboard.writeText(`${share.text} ${share.url}`).then(
      () => {
        share.path = 'copied';
        share.copiedAt = performance.now();
      },
      () => {
        // Outside the press's gesture (after a failed share sheet) a browser may refuse: say so.
        share.path = 'failed';
        share.copiedAt = performance.now();
      },
    );
  };
  if (typeof navigator.share !== 'function') {
    copy();
    return;
  }
  navigator.share({ text: share.text, url: share.url }).then(
    () => {
      share.path = 'sheet';
    },
    (error: unknown) => {
      if (error instanceof Error && error.name === 'AbortError') share.path = 'aborted';
      else copy();
    },
  );
}

/** Ms left of "Copied" in Share's label. */
/** Share's label now: "Copied", or "Not shared" when neither the sheet nor the copy worked, for 2 s. */
function shareLabel(): string {
  const text = TEXT[settings.language];
  if (lastShare === null || copiedMsLeft() <= 0) return text.share;
  return lastShare.path === 'failed' ? text.notShared : text.copied;
}

const copiedMsLeft = (): number =>
  lastShare === null ? 0 : Math.max(0, COPIED_MS - (performance.now() - lastShare.copiedAt));

/** Share's label on each frame: "Copied" for 2 s after a copy, else "Share". */
function updateShareLabel(): void {
  menuDom?.setShareLabel(shareLabel());
  // The invite's label (spec 051 FR-001 to FR-003): "Connecting…" while its room is being made,
  // "Copied" or "Not shared" for 2 s on the standings.
  const text = TEXT[settings.language];
  const now = performance.now();
  if (inviting !== null) menuDom?.setInviteLabel(text.connecting, text.connecting);
  else {
    const standings = lastInvite?.from === 'standings' ? lastInvite : null;
    const label = pressedLabel(standings, now, settings.language, text.invite);
    menuDom?.setInviteLabel(label, label === text.invite ? text.inviteLines : label);
  }
  const unreachable = inviting !== null && session.failures() > 0;
  resultDom?.setStatus(unreachable ? text.unreachable : '');
}

/** The snapshot's `daily` block (spec 043's debug contract). */
function dailySnapshot(): DailySnapshot {
  const today = todayDate();
  const saved = dailyOf(today);
  const frame = dailyGhost;
  return {
    today: { date: dateKey(today), seed: dailySeed(today) },
    onTop: daily && { date: dateKey(daily.date), seed: daily.seed },
    saved: saved && {
      date: dateKey(saved.date),
      days: saved.days,
      distance: saved.distance,
      overtakes: saved.overtakes,
      end: saved.end,
      car: saved.car,
      improvements: saved.improvements,
      kept: saved.track.t.length,
      chars: serializeDaily(saved).length,
    },
    ghost: frame && {
      tick: frame.tick,
      place: {
        distance: frame.place.distance,
        offset: frame.place.offset,
        heading: frame.place.heading,
      },
      gap: frame.gap,
      end: frame.end,
      car: frame.car,
      drawnCar: frame.drawn ? (stage?.ghostCars()[0] ?? null) : null,
      drawn: frame.drawn,
      opacity: frame.drawn ? GHOST_OPACITY * frame.share * frame.fade : 0,
      share: frame.share,
      fade: frame.fade,
      label: dailyGhostMarks.label && { ...dailyGhostMarks.label },
      marker: dailyGhostMarks.marker && {
        ...dailyGhostMarks.marker,
        rect: dailyGhostMarks.marker.rect && { ...dailyGhostMarks.marker.rect },
      },
    },
    share: lastShare && {
      text: lastShare.text,
      url: lastShare.url,
      path: lastShare.path,
      copiedMsLeft: copiedMsLeft(),
      label: shareLabel(),
    },
  };
}

/** The room's current or last race in the snapshot (spec 014's contract). */
function raceTableSnapshot(room: RoomView | null): OnlineSnapshot['race'] {
  if (!room?.race) return null;
  const { id, entries } = room.race;
  const outcome = raceOutcome(entries);
  const winner = winnerOf(entries);
  const you = session.you();
  return {
    id,
    phase: outcome.phase,
    raced: room.players.find((p) => p.n === you)?.raced ?? false,
    entries: entries.map(({ n, nick, name, end }) => ({
      number: n,
      nickname: shownNickname(nick, n, you, TEXT[settings.language].driver, name),
      color: hexOf(playerColor(n)),
      status:
        n === winner
          ? 'winner'
          : end === null
            ? 'racing'
            : end.kind === 'busted'
              ? 'busted'
              : end.kind === 'stopped'
                ? 'stopped'
                : end.kind === 'released'
                  ? 'left'
                  : 'eliminated',
      endKind: end?.kind ?? null,
      day: end === null ? null : dayOut(end),
      days: end && daysOf(end),
      distance: end && end.distance,
      overtakes: end && end.overtakes,
      own: end && end.own,
    })),
    best: outcome.phase === 'closing' && outcome.best ? { ...outcome.best } : null,
  };
}

function standingsSnapshot(): OnlineSnapshot['standings'] {
  const view = standingsDom?.view();
  if (!view) return null;
  return {
    ...view,
    rows: view.rows.map((row) => ({ ...row, rect: { ...row.rect } })),
    rematchOffered: screen.rematch,
    rect: { ...view.rect },
  };
}

/** The rows, the watching view and the notice as drawn last (spec 014's contract). */
function watchSnapshot(now: number): Pick<OnlineSnapshot, 'rows' | 'watching' | 'notice'> {
  const rects = watchDom?.rowRects() ?? [];
  return {
    rows: shownRows.rows.map((row, i) => ({
      place: row.place,
      number: row.number,
      nickname: row.nickname,
      color: row.color,
      text: row.text,
      own: row.own,
      racing: row.racing,
      distance: row.distance,
      tick: shownRows.tick,
      rect: rects[i] ?? { x: 0, y: 0, width: 0, height: 0 },
      textPx: MIN_ROW_PX,
    })),
    watching: shownWatch && {
      number: shownWatch.number,
      nickname: shownWatch.nickname,
      text: shownWatch.text,
      color: shownWatch.color,
      tick: shownWatch.tick,
      distance: shownWatch.place.distance,
      offset: shownWatch.place.offset,
      ...shownWatch.layout,
    },
    notice: shownNotice && {
      ...shownNotice.texts,
      tip: shownNotice.tipShown ? shownNotice.texts.tip : '',
      tipLeftOut: shownNotice.texts.tip !== '' && !shownNotice.tipShown,
      lengthMs: notice?.lengthMs ?? NOTICE_MS,
      msLeft: Math.max(0, (notice?.until ?? now + (notice?.lengthMs ?? 0)) - now),
      rect: { ...shownNotice.rect },
    },
  };
}

/** The switch and the list of open rooms as drawn (spec 015's contract). */
function openRoomsSnapshot(): Pick<OnlineSnapshot, 'switch' | 'list'> {
  const onStandings =
    standingsOn && menuDom?.rects().buttons.find((button) => button.id === 'open');
  const drawn = onlineDom?.rooms();
  const state = openRooms.state();
  return {
    switch: onStandings
      ? { on: session.room()?.open ?? false, rect: onStandings.rect }
      : (onlineDom?.switchView() ?? null),
    list: drawn && state !== 'closed' ? { state, ...drawn } : null,
  };
}

/** The quick messages as drawn, and their button and open choice (spec 015's contract). */
function quickSnapshot(
  room: RoomView | null,
  now: number,
): Pick<OnlineSnapshot, 'said' | 'quickButton' | 'quickChoice'> {
  const said = (room?.players ?? []).flatMap(({ n }) => {
    const message = session.quick(n, now);
    const onScreen = onlineDom?.saysRects(n);
    if (!message || !onScreen) return [];
    const { label, marker } = onScreen;
    const line = onScreen.line ?? watchDom?.saysRect(n) ?? null;
    if (!line && !label && !marker) return [];
    const text = quickText(message.id, settings.language);
    const msLeft = SHOW_MS - (now - message.at);
    return [{ number: n, id: message.id, text, msLeft, line, label, marker }];
  });
  const lobby = onlineDom?.quickView();
  const race = raceQuick?.view();
  return {
    said,
    quickButton: lobby?.button ?? race?.button ?? null,
    quickChoice: lobby?.choice ?? race?.choice ?? null,
  };
}

/** The car ghost `f` is drawn with now, by its slot among those drawn, or null. */
function drawnAs(f: GhostFrame): CarId | null {
  const slot = ghostFrames.filter((ghost) => ghost.drawn).indexOf(f);
  return stage?.ghostCars()[slot] ?? null;
}

/** Ghost `f`'s flames as drawn (spec 033 FR-007), 0 when it is not drawn. */
function flamesOf(f: GhostFrame): number {
  const slot = ghostFrames.filter((ghost) => ghost.drawn).indexOf(f);
  return slot < 0 ? 0 : (stage?.ghostFlames()[slot] ?? 0);
}

/** The snapshot's `online` block (contracts/debug-api.md). */
function onlineSnapshot(): DebugSnapshot['online'] {
  if (!onlineOpened) return null;
  const now = performance.now();
  const room = session.room();
  const you = session.you();
  const view = onlineDom?.view() ?? { view: null, message: null, startOffered: false };
  const clock = session.raceClock(now);
  const join = onlineDom?.joinView() ?? null;
  const standingsView = standingsOn ? (standingsDom?.view() ?? null) : null;
  const lineRect = standingsOn
    ? roomLine?.kind === 'count' || roomLine?.kind === 'joined'
      ? (standingsView?.lineRect ?? null)
      : (standingsView?.messageRect ?? null)
    : onlineDom?.lineRect();
  const rematchMs = session.rematchMsLeft(now);
  const countMarks = standingsOn ? (standingsView?.marks ?? []) : (onlineDom?.countMarks() ?? []);
  const copiedLeft = lastInvite?.from === 'standings' ? 0 : labelMsLeft(lastInvite, now);
  const check = session.check();
  return {
    connection: session.connection(),
    view: view.view,
    message: view.message,
    join:
      join && joinView
        ? {
            ...join,
            code: joinView.code,
            source: joinView.source,
            joinRect: { ...join.joinRect },
            drawRect: { ...join.drawRect },
            backRect: { ...join.backRect },
          }
        : null,
    remade: session.code() === null ? null : { code: session.code()!, again: session.again() },
    line: roomLine && {
      kind: roomLine.kind,
      text: roomLine.text,
      rect: lineRect ? { ...lineRect } : null,
      ...(roomLine.names && { names: [...roomLine.names] }),
      ...(roomLine.n !== undefined && { n: roomLine.n }),
    },
    rematch:
      room?.rematch && rematchMs !== null
        ? {
            by: nameOf(room, room.rematch.ready[0] ?? 0),
            ready: [...room.rematch.ready],
            secondsLeft: countSeconds(rematchMs),
            msLeft: rematchMs,
            text: roomLine?.kind === 'count' ? roomLine.text : '',
            rect: roomLine?.kind === 'count' && lineRect ? { ...lineRect } : null,
            marks: countMarks.map((mark) => ({ number: mark.number, rect: { ...mark.rect } })),
          }
        : null,
    copied:
      copiedLeft > 0 && lastInvite
        ? {
            text: TEXT[settings.language][
              lastInvite.path === 'copied' ? 'linkCopied' : 'notShared'
            ],
            msLeft: copiedLeft,
          }
        : null,
    check: check && {
      hiddenMs: check.hiddenMs,
      looked: check.looked,
      renewed: check.renewed,
      msToRoom: check.msToRoom,
    },
    invite: lastInvite && {
      from: lastInvite.from,
      code: lastInvite.code,
      text: lastInvite.text,
      path: lastInvite.path,
      copiedMsLeft: labelMsLeft(lastInvite, now),
      highlightShare: lobbyShareFirst || needsShare(lastInvite),
    },
    inviting: inviting && {
      code: inviting.code,
      made: false,
      unreachable: session.connection() === 'closed',
    },
    room: room && {
      code: room.code,
      link: roomLink(room.code),
      phase: room.phase,
      host: room.host,
      you,
      seed: room.seed,
      open: room.open,
      players: room.players.map((p) => ({
        number: p.n,
        nickname: nameOf(room, p.n),
        name: p.name,
        typed: p.nick,
        color: hexOf(playerColor(p.n)),
        host: p.n === room.host,
        connected: p.connected,
        away: p.away,
        racing: p.racing,
        car: p.car,
      })),
    },
    ...openRoomsSnapshot(),
    startOffered: view.view === 'lobby' && view.startOffered,
    raceTick: clock === null ? null : Math.floor(clock),
    pageTick: onlineRace ? (loop?.state()?.tick ?? null) : null,
    away: session.isAway(),
    ghosts: ghostFrames.map((f) => ({
      car: f.car,
      drawnCar: drawnAs(f),
      flames: flamesOf(f),
      number: f.number,
      nickname: f.nickname,
      color: hexOf(f.color),
      statusTick: f.statusTick,
      statusAgeMs: f.statusAgeMs,
      distance: f.distance,
      offset: f.offset,
      gap: f.gap,
      away: f.away,
      stale: f.stale,
      drawn: f.drawn,
      opacity: f.opacity,
      share: f.share,
      fogHidden: false as const,
      label: f.label && { ...f.label },
      marker: f.marker &&
        f.marker.rect && {
          side: f.marker.side,
          text: f.marker.text,
          rect: { ...f.marker.rect },
        },
    })),
    messages: session.stats(),
    race: raceTableSnapshot(room),
    standings: standingsSnapshot(),
    ...watchSnapshot(now),
    ...quickSnapshot(room, now),
  };
}

// A hidden page's car runs on with no input and the others step it from its state (FR-006,
// research R5); shown again, it catches up on the room's clock before the player drives.
document.addEventListener('visibilitychange', () => {
  session.setHidden(document.visibilityState === 'hidden', ownState());
  // Shown again after 5 s or more in the lobby or on the standings: really in the room within 3 s,
  // also behind a socket that looks open but is dead (spec 051 FR-003, research R6).
  const now = performance.now();
  if (document.visibilityState === 'hidden') hiddenAt ??= now;
  else if (hiddenAt !== null) {
    const hiddenMs = now - hiddenAt;
    hiddenAt = null;
    if (
      !ownRacing &&
      watch === null &&
      (screen.screen === 'online' || standingsOn || inviting !== null)
    )
      session.renew(hiddenMs);
  }
  openRooms.setHidden(document.visibilityState === 'hidden');
  // A single-player race waits on the pause screen, or on its first tick (spec 017 FR-006).
  if (isHidden()) {
    feed({ kind: 'pause', by: 'hidden' });
    // A notice nobody sees starts again, whole, once the page is back (spec 021 FR-004).
    awards = stepAwards(awards, menuNow, null);
  }
});

/** Shares the room's link: the device's share sheet where there is one, else a copy. */
function shareLink(): void {
  const code = session.room()?.code;
  if (!code) return;
  lobbyShareFirst = false;
  shareInvite('lobby', code);
}

function createOnline(): OnlineDom {
  return createOnlineDom(document.body, {
    validate: (raw) => isValidNickname(normalizeNickname(raw)),
    // A valid nickname is saved as it is typed, so a reload shows it filled in (FR-001, SC-002).
    typed: (raw) => void saveNickname(raw),
    create: (raw) => {
      const nickname = saveNickname(raw);
      if (nickname === null) return;
      onlineFormMessage = null;
      listMessage = null;
      // A pick from the list still under way would leave a held seat in that room, and an address
      // with another room's code would keep it.
      session.leave();
      session.connect(randomCode(), true, nickname, settings.car);
    },
    join: (raw, rawCode) => {
      const nickname = saveNickname(raw);
      const code = rawCode.trim().toUpperCase();
      if (nickname === null) return;
      if (!isRoomCode(code)) {
        onlineFormMessage = TEXT[settings.language].noRoom;
        return;
      }
      onlineFormMessage = null;
      session.connect(code, false, nickname, settings.car);
    },
    openRooms: (raw) => {
      if (saveNickname(raw) === null) return;
      onlineFormMessage = null;
      showList(true);
    },
    pick: (code) => {
      // One room at a time: a second press would leave a held seat in the first.
      if (session.connection() === 'connecting') return;
      listMessage = null;
      session.connect(code, false, settings.nickname, settings.car);
    },
    closeRooms: () => {
      // Also a join still being tried, or it would take the player off the form later.
      session.leave();
      showList(false);
    },
    setOpen: (open) => session.setOpen(open),
    back: () => leaveOnline(),
    share: shareLink,
    joinLink: joinFromLink,
    joinTyped: (raw) => {
      if (joinView !== null) joinView = typedIn(joinView, raw);
    },
    draw: () => {
      if (joinView !== null) joinView = drawAgain(joinView, settings.language, Math.random);
    },
    start: startRoomRace,
    leave: () => leaveOnline(),
    say,
  });
}

if (hasWebGL2()) {
  try {
    stage = createStage(stageCanvas, {
      path,
      frame: flags.race ? 'race' : 'title',
      car: settings.car,
      ...(flags.place ? { place: flags.place } : {}),
      // The first screen stands still until its press: the race's sounds are rendered meanwhile.
      onReady: () => audio?.renderAhead(),
    });
    // After the stage's first frame, so everything Reduce effects hides was drawn once (FR-007).
    stage.setReduced(settings.reduceEffects);
    const { distance, offset, heading } = race.car;
    startDay();
    // On the first screen this is the only picture until the press: it is drawn again once the car
    // has loaded and on resize, with no loop and no timer (FR-001), at the start of its day.
    stage.draw({ tick: race.tick, distance, offset, heading, shake: -1, brakeLights: false });
    scoreboard = createScoreboard(document.body);
    speedLinesDom = createSpeedLinesDom(stageCanvas);
    tipsDom = createTipsDom(document.body);
    countDom = createCountDom(document.body);
    trapSignDom = createTrapSignDom(document.body);
    fineDom = createFineDom(document.body);
    onlineLinesDom = createOnlineLinesDom(document.body);
    closeWordDom = createCloseWordDom(document.body);
    radarSignDom = createRadarSignDom(document.body);
    photoDom = createPhotoDom(document.body);
    stage.setPhotoTarget(photoDom.context);
    arrestDom = createArrestDom(document.body);
    installSceneSkip();
    touchDom = createTouchDom(document.body);
    touchArea = measureTouchArea();
    if (flags.race) {
      // The loop steps the race on the same road object the stage draws.
      stage.setTraffic(race.traffic);
      stage.setWeather(race.weather);
      holdSky(null);
      void registerFonts();
      const drawn = stage;
      loop = createLoop({
        stage: {
          draw: (pose) => {
            drawnTick = pose.tick;
            drawn.draw(pose);
          },
          redraw: () => drawn.redraw(),
          isReady: () => drawn.isReady(),
          fitPursuer: (place, offset) => drawn.fitPursuer(place, offset),
        },
        drive: raceDrive(race, path, controls),
        onFrame: () => {
          updateScoreboard();
          updateTouch();
          // The police notices first: the tips keep clear of them (#211).
          updatePolice();
          updateStart();
          updateCloseWord();
          updateNitroLook();
        },
      });
      loop.start();
    } else {
      const drawn = stage;
      loop = createLoop({
        // The day's ghost is placed right before each draw, at the drawn car's tick (spec 043 FR-004).
        stage: {
          draw: (pose) => {
            drawnTick = pose.tick;
            placeDailyGhost(pose);
            drawn.draw(pose);
          },
          redraw: () => drawn.redraw(),
          isReady: () => drawn.isReady(),
          fitPursuer: (place, offset) => drawn.fitPursuer(place, offset),
        },
        onFrame: (elapsedMs) => {
          menuNow = elapsedMs;
          session.noteAwake(Date.now());
          feed({ kind: 'time', ms: elapsedMs });
          stepHandover();
          stepInviteFade();
          afterSceneCheck();
          checkRaceEnd();
          updateOnline();
          updateShareLabel();
          updateRaceSound();
          audio?.previewFrame();
          updateFullScreen();
          menuDom?.update(screen, menuNow, reducedMotion);
          updateScoreboard();
          updateTouch();
          // The police notices first, then the tips and an achievement's notice clear of them (#211).
          updatePolice();
          updateStart();
          updateRaceMenu();
          updateAward();
          // A notice placed on this frame over the tip moves the tip on the same frame (spec 056
          // FR-007); unchanged, the second call only compares its key.
          updateStart();
          updateCloseWord();
          updateNitroLook();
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
  resultDom = createResultDom(document.body);
  standingsDom = createStandingsDom(document.body);
  awardDom = createAwardDom(document.body);
  achievementsDom = createAchievementsDom(document.body);
  menuDom.setLabels(settings);
  fullScreen = createFullScreen(window, {
    saved: () => settings.fullScreen,
    setSaved: setFullScreenSaved,
    // Every held finger is let go, as when the page loses focus (plan D7), and all is laid out again.
    onChange: () => {
      touch.release();
      onScreenChange();
      updateFullScreen();
    },
  });
  updateFullScreen();
  onlineDom = createOnline();
  watchDom = createWatchDom(document.body, {
    previous: () => watchInput('previous'),
    next: () => watchInput('next'),
    menu: () => watchInput('menu'),
  });
  // Fresh presses only: a steering key held since before the elimination switches nothing.
  raceQuick = createRaceQuickDom(document.body, say);
  raceMenuDom = createRaceMenuDom(document.body, (button) => menuInput({ kind: 'press', button }));
  window.addEventListener('keydown', (event) => {
    const { code, repeat, ctrlKey, altKey, metaKey } = event;
    if (!repeat) watchInput(watchKey(code));
    // The menu of an online race takes its own keys, and leaves the driving keys alone (spec 023).
    if (!repeat && onlineRaceOnTop() && !isTyping(event.target)) {
      const command = ctrlKey || altKey || metaKey;
      // Neither the browser nor the menus' input after it act on it: an Enter that leaves the room
      // must not press Play on the title screen it opens.
      if (menuInput({ kind: 'key', code, shift: event.shiftKey, command })) {
        event.preventDefault();
        event.stopImmediatePropagation();
        // As the menus' input would have: a key but Esc lets the sound start (spec 016).
        if (code !== 'Escape') audio?.unlock();
      }
    }
    // Back is the list's only button, so the arrows scroll its rows (spec 021 FR-007).
    if (achievementsOn && (code === 'ArrowDown' || code === 'ArrowUp'))
      achievementsDom?.scroll(code === 'ArrowDown' ? MIN_ITEM_PX : -MIN_ITEM_PX);
    const typing = isTyping(event.target);
    const id = quickKey({ code, repeat, ctrlKey, altKey, metaKey, typing });
    if (id !== null) say(id);
  });
  onlineDom.setLanguage(settings.language);
  raceQuick.setLanguage(settings.language);
  showBest();
  menuDom.layout(menuScreen(), window.innerWidth, window.innerHeight, touchArea);
  menuDom.update(screen, menuNow, reducedMotion);
  fitHandover();
  // Created now but silent: nothing is fetched or started before the first press's unlock().
  const sound = createAudio({
    volume: settings.volume,
    muted: settings.muted,
    engine: CARS[settings.car].engine,
  });
  audio = sound;
  document.addEventListener('visibilitychange', () => {
    // Back from hidden, the next press resumes it (FR-005).
    if (document.visibilityState === 'hidden') sound.suspendForHidden();
  });
  // A room link opens straight into its lobby, with no first screen (spec 013 FR-001), and a reload
  // goes back to the tab's room: the creator's address has no link, and a link's room may be old.
  const roomAtLoad = savedRoom() ?? flags.room;
  if (roomAtLoad !== undefined) {
    openTitle();
    openOnline(roomAtLoad);
  } else if (flags.daily) {
    // The race of the day's link (spec 043 FR-007): the title, Race of the day ready for one press.
    openTitle();
    feed({ kind: 'highlight', button: 'daily' });
  }
  createMenuInput(window, {
    onInput: feed,
    buttonAt: (x, y) =>
      screen.screen === 'race' || screen.screen === 'online'
        ? null
        : hitTest(
            menuLayout(
              screen.screen,
              window.innerWidth,
              window.innerHeight,
              screen.touch,
              screen.online,
              screen.open,
              touchArea,
              screen.fullScreen,
              screen.daily,
            ),
            x,
            y,
          ),
    // The online screen's inputs keep their keys (spec 013).
    menuOnTop: () => screen.screen !== 'race' && screen.screen !== 'online',
    // Synchronously inside the gesture, before the input that may open the title screen.
    onActivate: () => {
      // A saved full screen comes back on the first press (spec 040 FR-004), which also acts.
      fullScreen?.restore();
      sound.unlock();
    },
  });
}

/** Everything laid out again for a new screen: a resize, a turn, full screen (spec 040 FR-003). */
function onScreenChange(): void {
  const drawn = stage;
  if (!drawn) return;
  drawn.resize();
  scoreboardStale = true;
  // The touch controls follow the new area at once; a turned screen drops the joystick (R4).
  const turned = isLandscape() !== landscape;
  landscape = isLandscape();
  touchArea = measureTouchArea();
  touch.relayout(turned);
  touchStale = true;
  photoStale = true;
  tipStale = true;
  rowsStale = true;
  raceMenuStale = true;
  if (!menuDom) return;
  if (standingsOn) renderStandings();
  else if (screen.screen === 'result') showResult();
  // Resizing the overlay clears it: keep the title's copied frame through the cross-fade.
  if (handoverFrame.phase !== 'crossfade') fitHandover();
  menuDom.layout(menuScreen(), window.innerWidth, window.innerHeight, touchArea);
  layoutAchievements();
  if (screen.screen === 'first') {
    drawn.redraw();
    menuDom.update(screen, menuNow, reducedMotion);
  }
}

if (stage) {
  // Also fires on orientation changes and when a phone's browser bar changes height.
  window.addEventListener('resize', onScreenChange);
} else {
  const message = document.querySelector<HTMLParagraphElement>('#message')!;
  message.textContent = TEXT[settings.language].noWebGL;
  message.hidden = false;
}

/** The snapshot's `fullScreen` block (spec 040's contract). */
function fullScreenSnapshot(buttons: readonly MenuButtonView[]): FullScreenSnapshot | null {
  if (!fullScreen) return null;
  const view = fullScreen.view();
  const drawn = buttons.find((button) => button.id === 'fullScreen');
  return {
    offer: view.offer,
    active: view.active,
    saved: settings.fullScreen,
    restorePending: view.restorePending,
    hiddenSinceEntry: view.hiddenSinceEntry,
    button: drawn
      ? {
          label: drawn.label,
          rect: { ...drawn.rect },
          line: view.lineShown && view.offer === 'addToHome',
          linePx: menuDom?.linePx() ?? 0,
        }
      : null,
  };
}

/**
 * The snapshot's `day` block: the rules' time of day of the drive on screen at its tick, held at
 * the menu's 12 s look on the menu (spec 053), with the menu time there.
 */
function daySnapshot(tick: number) {
  const held = skyTick(tick, skyHold);
  const { share, seconds, phase, day } = timeOfDay(held, dayOffset);
  return {
    share,
    seconds,
    phase,
    day,
    offsetShare: dayOffset / DAY_TICKS,
    menuSeconds: skyHold === null ? null : held / TICKS_PER_SECOND,
  };
}

/** The snapshot's `achievements` block (spec 021's contract). */
function achievementsSnapshot(): AchievementsSnapshot {
  const { place, queue, since } = awards;
  const id = queue[0];
  const line = place === 'result' ? resultDom : place === 'standings' ? standingsDom : null;
  const rect = line ? line.awardRect() : (awardDom?.rect() ?? null);
  const shown = place !== null && id !== undefined && rect !== null;
  return {
    earned: achievements.earned(),
    roomRaces: roomRaces && { ...roomRaces },
    notice: shown
      ? {
          id,
          text: ACHIEVEMENT_TEXT[settings.language][id].name,
          place,
          where:
            place !== 'race'
              ? null
              : touchArea.width >= touchArea.height
                ? 'landscape'
                : rect.y < touchArea.horizonY
                  ? 'sky'
                  : 'under',
          msLeft: Math.max(0, AWARD_MS - (menuNow - since)),
          rect,
        }
      : null,
    waiting: queue.length - (shown ? 1 : 0),
    progress: progressSnapshot(),
    list: achievementsDom?.view() ?? null,
  };
}

/** The progress toward three of spec 027's achievements while the player drives a race (FR-006). */
function progressSnapshot(): AchievementsSnapshot['progress'] {
  const driving =
    screen.screen === 'race' || screen.screen === 'pause' || screen.screen === 'giveUp';
  if (tracking === null || watch !== null || !driving) return null;
  const { traps, roles, signals, crashFree, burst, pureOpen, turbo, radarNitros, roll } = tracking;
  const close = {
    weave: [...tracking.weave],
    closeDay: tracking.closeDay,
    steady: tracking.steady,
    chain: loop?.state()?.close?.chain.length ?? 0,
  };
  const places = [...tracking.placesEntered];
  return {
    traps,
    roles,
    signals,
    crashFree,
    burst,
    pureOpen,
    turbo,
    radarNitros,
    close,
    roll,
    places,
  };
}

/** The snapshot's audio block where no audio is created (`?race=1`). */
const NO_AUDIO = {
  context: 'none',
  music: 'off',
  theme: 'not-fetched',
  lastCue: null,
  cueCount: 0,
  output: null,
  race: null,
  preview: null,
  musicLevel: 1,
} as const;

/** A fresh copy of the audio state: the debug API freezes what it is given. */
function audioSnapshot() {
  if (!audio) return { ...NO_AUDIO };
  const state = audio.state();
  return {
    ...state,
    lastCue: state.lastCue && { ...state.lastCue },
    output: state.output && { ...state.output },
    preview: state.preview && { ...state.preview },
  };
}

if (flags.debug) {
  const running = loop;
  const controls: DebugControls | undefined = running && {
    // Nothing pauses an online race (spec 013 FR-006).
    pause: () => {
      if (!onlineRaceOnTop()) running.pause();
    },
    resume: () => running.resume(),
    step: (ticks) => {
      // Nothing drives on the first screen; the race steps during Play's handover too (spec 049).
      if (screen.screen === 'first' && !flags.race) return;
      if (onlineRaceOnTop()) return;
      running.step(ticks);
    },
    setTimeOfDay: (share) => {
      // The drive on screen keeps its tick; only its day moves (tick 0 on the first screen).
      const tick = skyTick(running.state()?.tick ?? 0, skyHold);
      dayOffset = offsetForShare(tick, share);
      stage?.setDayOffset(dayOffset);
      stage?.redraw();
    },
  };
  const read = (): DebugSnapshot => {
    const { language } = settings;
    if (!stage || !loop) return { scene: 'no-webgl', seed: raceSeed, language, ready: false };
    // Fresh objects on every call: the debug API freezes what it is given.
    const { viewport, renderer } = stage.info();
    const scene = flags.race ? 'race' : screen.screen;
    const rects = menuDom?.rects() ?? { buttons: [], logo: null, best: null, plate: null };
    const state = loop.state() ?? race;
    const onRace = scene === 'race';
    const onResult = scene === 'result';
    const titleOn =
      (scene === 'title' || scene === 'options' || scene === 'achievements' || scene === 'car') &&
      !screen.paused;
    return {
      scene,
      seed: raceSeed,
      language,
      online: onlineSnapshot(),
      ...linesSnapshot(),
      daily: dailySnapshot(),
      best: best && { ...best },
      achievements: achievementsSnapshot(),
      ready: stage.isReady(),
      settings: { ...settings },
      fullScreen: fullScreenSnapshot(rects.buttons),
      touch: {
        on: touchOn,
        side: settings.brakeSide,
        safeArea: touchDom?.insets() ?? { top: 0, right: 0, bottom: 0, left: 0 },
        ...(touchDom?.view() ?? {
          brake: null,
          joystick: null,
          pause: null,
          menu: null,
          nitro: null,
        }),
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
        note:
          scene === 'car' && rects.note ? { ...rects.note, rect: { ...rects.note.rect } } : null,
      },
      pauseText: scene === 'pause' || scene === 'giveUp' ? rects.plate : null,
      raceMenu: raceMenuSnapshot(),
      car: {
        chosen: chosenCar(),
        drawn: stage.drawnCar(),
        engine: CARS[chosenCar()].engine,
        loaded: stage.loadedCars(),
        screen:
          scene === 'car' && rects.plate
            ? { name: rects.plate.text, rect: rects.plate.rect, fontPx: rects.plate.fontPx }
            : null,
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
      ...((onRace || screen.paused || (onResult && (onlineRace || !standingsOn))) && {
        core: {
          road: { ...ROAD_LAYOUT },
          car: carSnapshot(state.car),
          sceneryCount: stage.landscape().drawn,
        },
        race: raceSnapshot(state, loop.isPaused(), racePath),
      }),
      ...(onRace && {
        ...(scoreboard && { scoreboard: scoreboard.view() }),
        count: countSnapshot(),
        tips: tipsSnapshot(),
      }),
      ...(onResult &&
        !standingsOn &&
        resultDom && {
          result: (() => {
            const view = resultDom.view();
            return {
              heading: view.heading,
              rows: view.rows,
              newBest,
              newBestText: view.newBest,
              reason: resultReasonSnapshot(view.reasonRect),
              tip: {
                id: (() => {
                  const state = loop?.state();
                  return state ? endTip(state, crashDay) : null;
                })(),
                text: view.tip,
                rect: view.tipRect,
                leftOut: view.tipLeftOut,
              },
              form: view.form,
              crashesLastDay: crashDay.count,
              rect: view.rect,
              daily: screen.daily,
            };
          })(),
        }),
      ...(scene === 'title' && {
        titleBest: rects.best && {
          text: rects.best.text,
          rect: { ...rects.best.rect },
          trophy: rects.best.trophy && { rect: { ...rects.best.trophy.rect } },
        },
      }),
      // On every screen that draws the scene: [] on the title drive's empty road.
      drawnVehicles: stage.drawnVehicles(),
      drawnCanisters: stage.canisters(),
      canisterLooks: stage.canisterLooks(),
      nitro: nitroLookSnapshot(stage),
      camera: stage.camera(),
      viewport: { ...viewport, orientation: isLandscape() ? 'landscape' : 'portrait' },
      renderer,
      view: { ...stage.view(), roadAheadBands: stage.roadAheadBands().map((b) => ({ ...b })) },
      day: daySnapshot(state.tick),
      sky: stage.sky(),
      night: stage.night(),
      effects: stage.effects(),
      bands: stage.bands(),
      snow: stage.snow(),
      fog: stage.fog(),
      palette: {
        id: PALETTE.id,
        count: Object.keys(PALETTE.swatches).length,
        colors: Object.fromEntries(
          Object.entries(PALETTE.swatches).map(([name, hex]) => [
            name,
            `#${hex.toString(16).padStart(6, '0')}`,
          ]),
        ),
      },
      landscape: stage.landscape(),
      places: stage.places(),
      lively: stage.lively(),
      dust: stage.dust(),
      trail: stage.trail(),
      police: policeSnapshot(stage),
      fineNotice: policeNoticeSnapshot('fine'),
      pursuitNotice: pursuitNoticeSnapshot(),
      getaway: policeNoticeSnapshot('getaway'),
      radarBeam: stage.police().radarBeam,
      radarSign: radarSignSnapshot(),
      photo: photoSnapshot(),
      closeWord: closeWordSnapshot(),
      closeTotal: closeTotalSnapshot(),
      closeStreak: stage.closeStreak(),
    };
  };
  installDebugApi(read, controls);
}
