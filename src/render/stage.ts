import type { CarId } from '../assets/cars';
import { swatch } from '../assets/palette';
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  DirectionalLight,
  DoubleSide,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  NormalBlending,
  Points,
  PointsMaterial as FlashMaterial,
  PCFShadowMap,
  PerspectiveCamera,
  Scene,
  SpotLight,
  SRGBColorSpace,
  Vector3,
  type PointsMaterial,
  WebGLRenderer,
  type Object3D,
} from 'three';
import { BARRIER_CONTACT, STEER_ANGLE_MAX, TICKS_PER_SECOND, TOP_SPEED } from '../core/car';
import { DAY_TICKS } from '../core/day-clock';
import { ROAD_LAYOUT, startCarPlace } from '../core/road';
import {
  headingAt,
  MAX_HEADING_DEG,
  sampleCentreLine,
  type CentreLineSamples,
  type RoadPath,
} from '../core/road-path';
import {
  BARRIER_THICKNESS as BARRIER_OUTER,
  TRAP_SIGN,
  trapSignOffset,
  type LandscapeKind,
} from '../core/scenery';
import { canistersBetween } from '../core/nitro';
import {
  PLACE_KINDS,
  placeLandscapeWindow,
  shoreOffset,
  type PlaceKind,
  type PlaceSource,
} from '../core/place-scenery';
import { placeNow, type Place } from '../core/places';
import {
  OFFICER_OFFSET,
  STRETCH_LENGTH,
  officerOf,
  officersBetween,
  trapVehicle,
  trapsBetween,
  type Fine,
  type Pursuit,
} from '../core/police';
import type { TrafficPlan } from '../core/traffic';
import type { WeatherPlan } from '../core/weather';
import type {
  BodySnapshot,
  CameraSnapshot,
  CanisterLookSnapshot,
  CssRect,
  RendererSnapshot,
  SkySnapshot,
  ViewSnapshot,
  ViewportSnapshot,
} from '../debug/api';
import { createBackdrop, STAR_COUNT } from './backdrop';
import {
  MOUNTAIN_HEIGHT,
  backdropLayout,
  type BackdropLayout,
  type DiscPlace,
} from './backdrop-layout';
import { applyBend, createBendUniforms, createPlaceGroundUniforms, setLinear } from './bend';
import {
  CITY_OUTLINE,
  COAST_OUTLINE,
  DESERT_OUTLINE,
  GROUND_COLOURS,
  cityTops,
  OUTLINE_LEAD,
  groundChange,
  outlineShares,
  outlineTop,
  windowGlow,
  type GroundChange,
} from './place-look';
import { drawnAt, drawnSource } from './place-view';
import { createShoreMesh } from './shore-mesh';
import type { LoadedCar } from './car';
import { createCarModels } from './car-models';
import { BEAM, footprintInBeam, roadLevels } from './beam';
import { SIGNAL_GLOW_SIZE, createLampMeshes, radialTexture } from './lamp-meshes';
import { LAMP_DEPTH, brakeLightsOn, signalPlaces } from './lamps';
import { carGlow, darkened, nightShare } from './night';
import {
  BASE_DISTANCE,
  bendPoint,
  FAR,
  frameFor,
  RACE_CAMERA,
  roadBandsFrame,
  NEAR,
  TITLE_CAMERA,
  titleAimSide,
  type Frame,
  type Vec3,
} from './framing';
import {
  KEY_MAX,
  LEVEL_UNIT,
  SKY_MAX,
  luminance,
  skyAt,
  type Rgb,
  type SkyBody,
  type SkyState,
} from './day-sky';
import { lightDirection, SHADOW_BOX } from './light-geometry';
import { closeSeconds, closeSky, closedPhase, closedShare } from './closed-sky';
import { skyTick } from './menu-sky';
import { createProps, pointAt, type RoadPoint } from './props';
import { createLampPools } from './lamp-pools';
import { createLandscape } from './landscape';
import { clipHidden, convexHull, convexOverlap, type ScreenPoint } from './landscape-view';
import { createDustTrail, type TrailView } from './dust-trail';
import { wheelRevs } from './lively';
import { projectShare } from './framing';
import { createRoadMesh } from './road-mesh';
import { ROAD_ROWS, ROW_STEP, roadRowsFrom } from './road-window';
import { TRAFFIC_DRAW_WINDOW, readWindow } from './traffic-window';
import { shakeAt } from './shake';
import { bandShift, bandsView, type BandsView } from './speed-bands';
import type { LivelyState } from './lively';
import {
  createVehicles,
  MAX_DRAWN_VEHICLES,
  type DrawnVehicle,
  type PlacedVehicle,
  type PoliceDraw,
} from './vehicles';
import {
  FLASH_SIZE,
  flashAt,
  flashColour,
  flashRect,
  pursuerOffset,
  type FlashBox,
} from './police-look';
import { RADAR_GUN, officerGeometry } from './officer-mesh';
import { OFFICER_HEIGHT, OFFICER_WINDOW, type OfficerPoseName } from './officer';
import { SIGN_FACE, SIGN_PLATE, trapSignGeometry } from './trap-sign-mesh';
import { STRETCH_MARK, stretchMarkGeometry } from './stretch-mark-mesh';
import {
  STREAK_STRIPS,
  parkStreaks,
  placeStreaks,
  streakGeometry,
  type StreakEnds,
} from './close-streak-mesh';
import type { CloseStreakLook } from './close-look';
import { createCanisters } from './canister-mesh';
import {
  BEAM_HEIGHT,
  BEAM_WIDTH,
  CANISTER_HEIGHT,
  CANISTER_SCALE,
  CANISTER_WIDTH,
  BEAM_FOG_CLEAR,
  BEAM_FOG_HIDDEN,
  FLOAT_HEIGHT,
  beamVeil,
} from './canister-look';
import { radarBeamGeometry, FAN_FAR } from './radar-beam-mesh';
import {
  BEAM_APEX,
  BEAM_FAR_WIDTH,
  BEAM_GREEN,
  BEAM_RED,
  photoMoment,
  radarBeamLook,
  type RadarLook,
} from './radar-look';

/** The photo's width: this many times the car's box on screen. */
const PHOTO_ZOOM = 2.4;
import { createFlames } from './flames';
import { flameSize, widenFor } from './nitro-look';
import type { PursuerStage } from './pursuer';
import { createGhosts, type GhostDraw } from './ghosts';
import { createSnowfall } from './snowfall';
import {
  FOG_CLEAR,
  FOG_COLOR,
  FOG_HIDDEN,
  NO_FOG,
  NO_SNOW,
  coverAhead,
  coversAhead,
  farCover,
  fogFactor,
  veilsAhead,
  weatherLookAt,
  whiteAt,
  type FogLook,
  type SnowLook,
} from './weather-look';
import { visibleAhead } from './visible-ahead';
import { VEHICLE_SIZE } from '../core/traffic';

/** The sky before sunrise. Keep in sync with the page background in src/style.css. */
export const SKY_COLOR = swatch('night');
/** The device pixel ratio is capped here, so a phone does not draw 9 pixels per CSS pixel. */
export const PIXEL_RATIO_CAP = 2;
/** The tallest car's height, about, in metres, for the car's sweep and the ghosts' labels. */
export const CAR_HEIGHT = 1.65;
/** The pursuer's height before its model has been drawn once, metres (above the police model's). */
const PURSUER_HEIGHT = 2;

/** The shadow map's side in texels (spec 004 research R7). */
const SHADOW_MAP_SIZE = 1024;
/** Pushes the shadow lookup along the receiver's normal, against acne under grazing light (R7). */
const SHADOW_NORMAL_BIAS = 0.02;
/** The hemisphere light's ground colour; its sky colour and intensity follow the day. */
const GROUND_TINT = 0x4a4038;

/** The road ahead walked for `view()`: samples every metre from the car to 120 m ahead. */
const VIEW_STEP = 1;
const VIEW_SAMPLES = 121;

/** Road headings sampled each side of straight for the car's sweep. */
const SWEEP_HEADINGS = 4;

/** The car's footprint, from the core (the same for the whole race). */
const CAR_SIZE = startCarPlace(ROAD_LAYOUT);

/**
 * What the stage draws: the drive's tick, the car's road distance, its offset from the centre line
 * (positive to the left) and its heading (radians, positive to the left), interpolated between two
 * ticks by the loop. The tick sets the time of day drawn (with the debug offset, `setDayOffset`).
 */
export interface CarPose {
  readonly tick: number;
  readonly distance: number;
  readonly offset: number;
  readonly heading: number;
  /** Ticks since the last crash while control is off, else −1: the drawn car shakes (R10). */
  readonly shake: number;
  /** The car's brake lights are on (spec 008 FR-005, `brakeLightsOn`). */
  readonly brakeLights: boolean;
  /** The lively details between the two ticks (spec 010); none on the first screen's picture. */
  readonly lively?: PoseLively;
  /** The race's latest police pursuit (spec 026), or none. */
  readonly pursuit?: Pursuit | null;
  /** The ids out of the player's own race (spec 028 FR-001): drawn only as the pursuer. */
  readonly outOfRace?: readonly number[];
  /** The pursuer as stepped beside the race (spec 028), between its last two ticks, or none. */
  readonly pursuer?: PursuerPose | null;
  /** The arrest scene (spec 028 FR-005), or none. */
  readonly arrest?: ArrestPose | null;
  /** The trap's officer as stepped beside the player's own race (spec 031 FR-007), or none. */
  readonly officer?: OfficerPose | null;
  /** The race's last fine (spec 026), for the camera's flash (spec 031 FR-004), or none. */
  readonly fine?: Fine | null;
  /** The last nitro canister the drawn race took (spec 033), hidden from the road. */
  readonly lastTaken?: number | null;
  /** The drawn race keeps 2 nitros (spec 035): its canisters are dimmed while the own car shows. */
  readonly nitroFull?: boolean;
  /** The radar as seen on the current tick (spec 037), or none. */
  readonly radar?: RadarLook | null;
  /** The close pass's streak (spec 039 FR-004), or none. */
  readonly closeStreak?: CloseStreakLook | null;
}

/** The close pass's streak as last drawn (spec 039 contract). */
export interface CloseStreakView {
  readonly shown: boolean;
  readonly opacity: number;
  readonly rect: CssRect | null;
}

/** The nitro's look as last drawn (spec 033 contract): the flames' size, the camera and its pull-back. */
export interface NitroView {
  readonly flames: number;
  readonly fovDeg: number;
  readonly widen: number;
  /** The drawn car's speed (0 while it is hidden) and distance, for the speed lines. */
  readonly speed: number;
  readonly distance: number;
}

/** The officer as drawn (spec 031): its road day, place across, rise, turn and pose. */
export interface OfficerPose {
  readonly roadDay: number;
  readonly offset: number;
  readonly rise: number;
  readonly turn: number;
  readonly pose: OfficerPoseName;
  readonly everOverlapped: boolean;
}

/** The pursuer as drawn (spec 028): the hit car, its stage, place, speed, lean and shake. */
export interface PursuerPose {
  readonly id: number;
  readonly stage: PursuerStage;
  readonly place: number;
  readonly offset: number;
  readonly speed: number;
  /** Degrees, positive toward its left. */
  readonly lean: number;
  /** Ticks since the hit, for its shake. */
  readonly shake: number;
  readonly flashes: boolean;
}

/** A vehicle the arrest scene moved (spec 054), as drawn: metres off its rule place and offset. */
export interface MovedDraw {
  readonly id: number;
  readonly along: number;
  readonly across: number;
  readonly braking: boolean;
}

/** The arrest scene as drawn (spec 028): its fractional tick, the bust's tick, the aim, the car's speed. */
export interface ArrestPose {
  readonly k: number;
  readonly bustTick: number;
  readonly aim: number;
  readonly speed: number;
  /** The vehicles the scene moved (spec 054), drawn off their rule places. */
  readonly moved: readonly MovedDraw[];
}

/** The police as last drawn (spec 026 contract), in CSS px. */
export interface PoliceView {
  readonly pursuer: {
    readonly shown: boolean;
    /** The hit vehicle's id, its stage, place, offset, speed and lean (spec 028), as drawn. */
    readonly id: number | null;
    readonly stage: PursuerStage | null;
    readonly place: number;
    readonly offset: number;
    readonly speed: number;
    readonly lean: number;
    readonly gap: number;
    readonly rect: CssRect | null;
  };
  /** Ids of the drawn vehicles whose light bar flashes now (the pursuer's own id, spec 028). */
  readonly flashing: readonly number[];
  readonly trapCar: { readonly shown: boolean; readonly rect: CssRect | null };
  /**
   * The trap sign as drawn (spec 031 FR-001), or null when none is on screen: the whole sign, its
   * round face and its plate, its distance ahead of the car's centre and the fog there.
   */
  readonly sign: {
    readonly rect: CssRect;
    readonly face: CssRect;
    readonly plate: CssRect;
    readonly ahead: number;
    readonly fog: number;
  } | null;
  /** The trap's officer as drawn (spec 031 FR-003), or null when none is in the drawn stretch. */
  readonly officer: {
    readonly roadDay: number;
    readonly place: number;
    readonly offset: number;
    readonly drawnOffset: number;
    readonly pose: OfficerPoseName;
    readonly everOverlapped: boolean;
    readonly rect: CssRect | null;
    readonly fog: number;
  } | null;
  /** The controlled stretch's road mark as drawn (spec 036 FR-007). */
  readonly stretchMark: {
    readonly shown: boolean;
    readonly roadDay: number | null;
    readonly place: number | null;
    readonly ahead: number | null;
    readonly rect: CssRect | null;
  };
  /** The radar's beam as drawn (spec 037 FR-001, FR-002). */
  readonly radarBeam: {
    readonly shown: boolean;
    readonly colour: 'red' | 'green' | null;
    readonly rect: CssRect | null;
    readonly steady: boolean;
    readonly strength: number;
    readonly veil: number;
    readonly ahead: number | null;
  };
  /** The camera's flash (spec 031 FR-004): flashes drawn since the race began, the one now. */
  readonly flash: {
    readonly count: number;
    readonly opacity: number;
    readonly rect: CssRect | null;
    readonly screenShare: number;
  };
}

/** A band of screen rows and the x range the road ahead covers in it, CSS px. */
export interface RoadBand {
  readonly top: number;
  readonly height: number;
  readonly left: number;
  readonly right: number;
}

/** The player car's lively details as drawn (`src/render/lively.ts`). */
export interface PoseLively {
  readonly speed: number;
  readonly rolled: number;
  /** Degrees, positive toward the car's left. */
  readonly lean: number;
  readonly lateralAccel: number;
  readonly state: LivelyState | undefined;
}

/** A drawn vehicle's turn signal with its lamps on screen (spec 025 contract). */
export interface DrawnSignal {
  readonly side: 'left' | 'right';
  readonly lit: boolean;
  /** The front and the rear lamp, CSS pixels. */
  readonly lamps: readonly CssRect[];
  /** The glow's diameter on screen while lit, CSS pixels; 0 while unlit. */
  readonly glowPx: number;
}

/** A drawn vehicle with what the night shows of it (spec 008 contract). */
export interface NightVehicle extends Omit<DrawnVehicle, 'signal'> {
  readonly signal: DrawnSignal | null;
  readonly inBeam: boolean;
  readonly shown: 'full' | 'lamps';
  readonly tailLights: number;
  readonly brakeLamps: boolean;
  /** The fog's share over it at its footprint's nearest point to the car's centre (spec 009). */
  readonly fogHidden: number;
}

/** The snow as last drawn (spec 009 contract, `snow`). */
export interface SnowView {
  readonly coverAtCar: number;
  readonly coverAhead: readonly number[];
  readonly whiteAtCar: boolean;
  readonly flakes: number;
  readonly flakeOpacity: number;
  readonly mountains: number;
}

/** The fog as last drawn (spec 009 contract, `fog`). */
export interface FogView {
  readonly amount: number;
  readonly clear: number | null;
  readonly hidden: number | null;
  readonly hiddenAhead: readonly number[];
  readonly horizonHidden: number;
}

/** The night as last drawn (spec 008 contract, `night`). */
export interface NightView {
  readonly share: number;
  readonly headlights: {
    readonly brightness: number;
    readonly reach: number;
    readonly halfAngleDeg: number;
    readonly road10: number;
    readonly road20: number;
  };
  readonly sceneLevel: number;
  readonly carLevel: number;
  readonly car: {
    readonly tailLights: number;
    readonly headlights: number;
    readonly brakeLights: boolean;
  };
}

/** The places as drawn (spec 042 contract, `places`). */
export interface PlacesView {
  readonly forced: Place | null;
  readonly drawn: Place;
  readonly ground: { readonly near: string; readonly far: string; readonly share: number };
  readonly outlines: Readonly<
    Record<
      'mountains' | 'coast' | 'desert' | 'city',
      { readonly share: number; readonly top: number }
    >
  >;
  /** The skyline's towers' and antennas' highest points, shares of the viewport (as drawn). */
  readonly cityTowers: number;
  readonly cityAntennas: number;
  readonly starsBehind: boolean;
  readonly shore: { readonly offset: number; readonly onScreen: boolean } | null;
  readonly foamMoving: boolean;
  /** The landscape's windows' glow (0 by day) and the skyline's as drawn. */
  readonly windowsLit: number;
  readonly skylineWindows: number;
  /** The lamp pools drawn and the nearest pool edge from the centre line, metres (spec 042). */
  readonly lampPools: { readonly count: number; readonly nearest: number | null };
  /** The lighthouse's lamp shows on this frame, and its strength (dim 0.35, 1 at the flash). */
  readonly lighthouseLit: boolean;
  readonly lighthouse: number;
}

/** The landscape as last drawn (spec 010 contract, `landscape`). */
export interface LandscapeView {
  readonly objects: readonly {
    readonly kind: LandscapeKind | PlaceKind;
    readonly place: Place;
    readonly side: 'left' | 'right';
    readonly model: string;
    readonly ahead: number;
    readonly beyond: number;
    readonly height: number;
    /** What its outline covers, if anything (spec 010 FR-005, widened by spec 042 FR-004). */
    readonly covers: 'road' | 'vehicle' | 'canister' | 'sign' | 'officer' | null;
  }[];
  readonly counts: Record<LandscapeKind | PlaceKind, number>;
  readonly drawn: number;
  readonly capacity: number;
  readonly overlaps: number;
  readonly maxRise: number;
  readonly horizonShare: number;
  readonly shadows: { readonly on: boolean; readonly visibility: number; readonly opacity: number };
}

/** The player car's lively details as last drawn (spec 010 contract, `lively.car`). */
export interface LivelyView {
  readonly car: {
    readonly wheels: { readonly revPerSecond: number; readonly radius: number };
    readonly lean: number;
    readonly lateralAccel: number;
    readonly speed: number;
  };
}

/** What Reduce effects changes, as last drawn (spec 008 contract, `effects`). */
export interface EffectsView {
  readonly reduced: boolean;
  readonly castShadows: boolean;
  readonly shadowPass: boolean;
  readonly vehicleShadows: boolean;
  readonly stars: number;
  readonly lampGlow: boolean;
  /** Always true: Reduce effects keeps the turn signals' glow (spec 025). */
  readonly signalGlow: boolean;
  /** Snowflakes drawn: up to 400, or 200 with Reduce effects (spec 018). */
  readonly flakes: number;
  /** Spec 010: the dust, the snow tracks and the landscape's soft shadows are drawn. */
  readonly dust: boolean;
  readonly trails: boolean;
  readonly landscapeShadows: boolean;
}

/** A named camera, fitted to the viewport's aspect on every resize, or a frame given as it is. */
export type StageFrame = Frame | 'race' | 'title';

export interface StageOptions {
  /** The road drawn first; the stage only samples it (the core extends it lazily). */
  readonly path: RoadPath;
  /** The camera at load: `'title'` unless the page opens on the race (`?race=1`). */
  readonly frame?: 'race' | 'title';
  /** The player's car, the only model of a car loaded at once (spec 022 FR-008). */
  readonly car: CarId;
  /** `?place=` (spec 042): that place drawn on the whole page; else the seed's in a race. */
  readonly place?: Place;
  /** Called once, when the player's car is drawn for the first time. */
  readonly onReady?: () => void;
}

/** The player's car as drawn (spec 022 contract, `car.drawn`). */
export interface DrawnCarView {
  readonly id: CarId;
  readonly model: string;
  readonly box: LoadedCar['sides'];
  readonly height: number;
}

export interface Stage {
  /** Draws the world around the car at `pose` (floating origin) and keeps it as the last pose. */
  draw(pose: CarPose): void;
  /** Draws the last pose again, with the current road and camera. */
  redraw(): void;
  /**
   * The debug offset of the day, in whole ticks, added to the pose's tick from the next draw on (0
   * outside debug mode; spec 004 research R10).
   */
  setDayOffset(ticks: number): void;
  /** The sky as last drawn: the bodies' elevations and places, the stars and the colours (fresh objects). */
  sky(): SkySnapshot;
  /** The sun's and the moon's discs as last drawn (spec 037: the radar warning keeps clear), or undefined. */
  skyDiscs(): BackdropLayout | undefined;
  /** The fog's amount the sky was last drawn with (0 to 1): the discs melt into it. */
  skyFog(): number;
  /**
   * The discs and the fog as they will be drawn at race tick `tick` (spec 038 plan D3), from closed
   * forms: the photo in the sky keeps clear of them over its 2 s.
   */
  skyDiscsAt(tick: number): { readonly layout: BackdropLayout; readonly fog: number };
  /** The photo of the fine's canvas (spec 037 FR-005): written in the draw that first shows a fine. */
  setPhotoTarget(target: CanvasRenderingContext2D | null): void;
  /** Photos copied since the page loaded. */
  photosTaken(): number;
  /**
   * The road ahead of the car's nose up to the horizon line in CSS px bands (spec 037 plan D11), at
   * every heading of the car's sweep, on straights and 200 m curves; measured on resize.
   */
  roadAheadBands(): readonly RoadBand[];
  /**
   * Draws the road of `path` from now on (the title drive's or the race's). Never samples more than
   * `-ROAD_START_Z + ROW_STEP` metres behind the pose, well inside the title drive's pruning margin.
   * Creates no GPU resource; the next draw shows it.
   */
  setPath(path: RoadPath): void;
  /**
   * The camera from now on: `'race'` or `'title'` are fitted to the aspect now and on every resize;
   * a `Frame` (Play's move, from `frameBetween`) is used as it is until the next call. Creates no GPU
   * resource; the next draw shows it.
   */
  setFrame(frame: StageFrame): void;
  /**
   * Renders the last pose and at once copies the picture into `target` (Play's overlay), scaled to
   * its canvas, in the same task, so the WebGL drawing buffer is still valid (research R4).
   */
  copyTo(target: CanvasRenderingContext2D): void;
  /** Fits the camera, the backdrop and the render size to the canvas, then redraws the last pose. */
  resize(): void;
  /**
   * The player's car from now on: drawn at once when its model is here, else when it arrives, also
   * later in a race; until then the car before stays (spec 022, plan D7).
   */
  setCar(id: CarId): void;
  /** Asks for the models of `ids`, for the car screen's next step or a room's ghosts. */
  loadCars(ids: readonly CarId[]): void;
  /** The car on the road (a fresh object), or null before the first model has arrived. */
  drawnCar(): DrawnCarView | null;
  /** The cars whose models have arrived. */
  loadedCars(): CarId[];
  /** Each ghost slot's car as drawn last, or null. */
  ghostCars(): readonly (CarId | null)[];
  /** Each ghost slot's flames as drawn, 0 to 1 (spec 033 FR-007). */
  ghostFlames(): readonly number[];
  /** True once a car model is loaded and drawn. */
  isReady(): boolean;
  /** The camera's values for the current size and frame (a fresh object). */
  camera(): CameraSnapshot & { horizonShare: number };
  /** Measured screen positions of the last drawn picture (a fresh object). */
  view(): ViewSnapshot;
  /** Viewport size and memory counts (fresh objects). */
  info(): { viewport: ViewportSnapshot; renderer: RendererSnapshot };
  /** The landscape as last drawn, measured on the picture (spec 010 contract, a fresh object). */
  landscape(): LandscapeView;
  /** The places as last drawn (spec 042). */
  places(): PlacesView;
  /** The player car's lively details as last drawn (a fresh object). */
  lively(): LivelyView;
  /** The dust and the snow tracks as last drawn (fresh objects). */
  dust(): { readonly active: boolean; readonly puffs: number };
  trail(): TrailView;
  /**
   * The traffic drawn from now on (the race's plan), or none (the title drive). Vehicles are placed
   * at the pose's tick, never with the debug day offset. Creates no GPU resource.
   */
  setTraffic(plan: TrafficPlan | null): void;
  /** The vehicles drawn by the last `draw`, with their night fields (fresh objects). */
  drawnVehicles(): NightVehicle[];
  /** The night as last drawn (a fresh object). */
  night(): NightView;
  /**
   * Reduce effects (spec 008 FR-007), at once and from the next draw: no sun shadow pass, no soft
   * vehicle shadows, 80 stars, no lamp glow. Creates nothing and compiles no shader.
   */
  setReduced(on: boolean): void;
  /** What Reduce effects changes, as last drawn (a fresh object). */
  effects(): EffectsView;
  /**
   * The weather drawn from now on (the race's plan), or none (the title drive and the first
   * screen). Drawn at the pose's tick, never with the debug day offset. Creates no GPU resource.
   */
  setWeather(plan: WeatherPlan | null): void;
  /**
   * Spec 053: holds the sky's tick at `ticks` (the menu's 12 s look) while the drive goes on, or
   * draws the sky from the drive's own tick (`null`, every race).
   */
  setSkyHold(ticks: number | null): void;
  /** The snow as last drawn (a fresh object). */
  snow(): SnowView;
  /** The speed bands as last drawn (spec 055; a fresh object). */
  bands(): BandsView;
  /**
   * The online room's ghosts to draw from the next draw on (spec 013 FR-004); [] for none. Only
   * placed, never created: their meshes exist from load.
   */
  setGhosts(list: readonly GhostDraw[]): void;
  /**
   * Whether the player's own car is drawn, with its lamps, dust and tracks (spec 014 research R12):
   * hidden while another player is watched. The headlight beam stays. Creates no GPU resource; the
   * next draw shows it.
   */
  setCarShown(on: boolean): void;
  /** Each ghost slot's label point (0.6 m above the car) in CSS px as last drawn, or null. */
  ghostLabels(): readonly ({ readonly x: number; readonly y: number } | null)[];
  /** The fog as last drawn (a fresh object). */
  fog(): FogView;
  /** The police as last drawn (spec 026; a fresh object). */
  police(): PoliceView;
  /** The ids of the nitro canisters drawn now (spec 033). */
  canisters(): readonly number[];
  /** Each drawn canister's look and rectangles on screen (spec 034; fresh objects). */
  canisterLooks(): readonly CanisterLookSnapshot[];
  /** The nitro's look as last drawn (spec 033 plan D12, D13). */
  nitro(): NitroView;
  /**
   * The pursuer's place across the road at `place` for a wanted `offset`: eased toward the road's
   * centre while its box would cross a side of the screen (spec 026 FR-003), on the last drawn road.
   */
  fitPursuer(place: number, offset: number): number;
  /** The CSS px rect of a car's box at a place and offset on the last drawn road, or null (spec 028). */
  carRect(place: number, offset: number): CssRect | null;
  /** The close pass's streak as last drawn (spec 039; a fresh object). */
  closeStreak(): CloseStreakView;
  /** The scoreboard's box (CSS px), which the camera's flash keeps clear of (spec 031 FR-004). */
  setFlashAvoid(board: FlashBox | null): void;
}

const DEG = Math.PI / 180;
/** Where a car that has just arrived is drawn once. */
const PARKED_Y = -1000;

/**
 * The 3D stage: the renderer on the page's canvas, the screen-space backdrop (the sky of the time
 * of day drawn, from `skyAt`: gradient, stars, moon, sun, mountains) and the race scene (road,
 * props, car) under the day's key light and sky light, seen by the camera of `frameFor`. The
 * world is drawn around a floating origin, the road's centre line at the car's distance (research
 * R6): the camera, the bend origin and the ground never move, while the road, the props, the
 * scenery and the lights are rewritten from the core's centre line on every `draw`, reusing the
 * same geometries, materials and textures. It reads the core's data and decides no rule
 * (constitution III).
 */
export function createStage(canvas: HTMLCanvasElement, options: StageOptions): Stage {
  let path = options.path;
  let frameChoice: StageFrame = options.frame ?? 'title';
  const renderer = new WebGLRenderer({ canvas, antialias: true });
  renderer.autoClear = false;
  renderer.setClearColor(SKY_COLOR);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  // The sun's shadow map is rendered only when it shows (spec 008 research R8): see `render`.
  renderer.shadowMap.autoUpdate = false;
  // The draw calls of a whole frame (both renders and the shadow pass), reset in `render`.
  renderer.info.autoReset = false;

  const uniforms = createBendUniforms();
  const backdrop = createBackdrop();
  const scene = new Scene();
  const camera = new PerspectiveCamera(40, 1, NEAR, FAR);

  // The ground's colour by place (spec 042 FR-002), written per draw.
  const ground = createPlaceGroundUniforms(GROUND_COLOURS.country);
  const road = createRoadMesh(uniforms, ROAD_LAYOUT, ground);
  const shore = createShoreMesh(uniforms);
  const props = createProps(uniforms);
  const landscape = createLandscape(uniforms);
  const lampPools = createLampPools(uniforms);
  const vehicles = createVehicles(uniforms);
  let traffic: TrafficPlan | null = null;
  scene.add(road.group, shore.group, props.group, landscape.group, lampPools.mesh, vehicles.group);
  // The places drawn (spec 042, plan D16): `?place=` on the whole page; the countryside on every
  // drive without traffic (the first screen, the title drive, the car screen); else the seed's.
  const placeFlag: Place | null = options.place ?? null;
  const forcedPlace = (): Place | null => placeFlag ?? (traffic === null ? 'country' : null);
  let placeSource: PlaceSource = drawnSource(path.seed, forcedPlace());
  let groundNow: GroundChange = { from: 'country', to: 'country', start: 0, end: 1 };
  let shoreAtCar: number | null = null;
  let foamBefore = 0;
  let foamMoving = false;
  const ghosts = createGhosts(uniforms);
  let ghostList: readonly GhostDraw[] = [];
  scene.add(ghosts.group);
  // The nitro canisters (spec 033): two made at load, moved into the drawn stretch.
  const canisters = createCanisters(uniforms);
  scene.add(canisters.group);
  // The player car's nitro flames (spec 033 plan D13): made at load, placed with the car.
  const carFlames = createFlames(uniforms);
  scene.add(carFlames.group);
  // The race camera's pull-back (plan D12): 1 normally, up to 1.10 at the nitro's speed.
  let widen = 1;
  // The speed trap's sign, its officer and the camera's flash (spec 031): each made once at load,
  // drawn from the first frame (parked under the ground) and moved to the trap in the drawn stretch.
  // The sign and the officer share one lit material with a light floor at night (spec 008's car's).
  const trapMaterial = new MeshLambertMaterial({ vertexColors: true, flatShading: true });
  trapMaterial.emissive.setRGB(0, 0, 0);
  applyBend(trapMaterial, uniforms);
  const trapSign = new Mesh(trapSignGeometry(), trapMaterial);
  const officerMesh = new Mesh(officerGeometry(), trapMaterial);
  // The controlled stretch's start (spec 036 FR-007), flat on the road: the trap's material with a
  // polygon offset beyond the road's lines (−2), so the road's layers never win its depth test.
  const markMaterial = new MeshLambertMaterial({ vertexColors: true, flatShading: true });
  markMaterial.emissive.setRGB(0, 0, 0);
  // The light floor keeps each block's colour (red stays red at night and in fog): the emissive is
  // multiplied by the block's vertex colour, as the car's floor is by its colour map.
  markMaterial.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\n\ttotalEmissiveRadiance *= diffuseColor.rgb;',
    );
  };
  markMaterial.customProgramCacheKey = () => 'dawn-stretch-mark';
  markMaterial.polygonOffset = true;
  markMaterial.polygonOffsetFactor = -4;
  markMaterial.polygonOffsetUnits = -4;
  applyBend(markMaterial, uniforms);
  const stretchMark = new Mesh(stretchMarkGeometry(), markMaterial);
  // The radar's beam (spec 037 FR-001, plan D5): the canister beam's material type, flags and fog
  // reach, so it shares that program; unlit, lights nothing, casts no shadow; its colour and opacity
  // are written per draw. Its polygon offset is beyond the stretch mark's.
  const radarBeamMaterial = new MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0,
    blending: NormalBlending,
    depthWrite: false,
    side: DoubleSide,
    // Flat, so one pass draws the same picture as two (Three.js would draw each face apart).
    forceSinglePass: true,
  });
  radarBeamMaterial.polygonOffset = true;
  radarBeamMaterial.polygonOffsetFactor = -6;
  radarBeamMaterial.polygonOffsetUnits = -6;
  applyBend(radarBeamMaterial, uniforms, {
    fog: 'fade',
    fogReach: { clear: BEAM_FOG_CLEAR, hidden: BEAM_FOG_HIDDEN },
  });
  const radarBeam = new Mesh(radarBeamGeometry(), radarBeamMaterial);
  radarBeam.frustumCulled = false;
  radarBeam.castShadow = false;
  radarBeam.receiveShadow = false;
  radarBeam.position.set(0, PARKED_Y, 0);
  radarBeam.renderOrder = 2;
  scene.add(radarBeam);
  const beamDrawn = {
    shown: false,
    x: 0,
    z: 0,
    yaw: 0,
    over: false,
    steady: false,
    strength: 0,
    ahead: 0,
  };
  // The close pass's streak (spec 039 FR-004, plan D11): two white strips of wind, unlit, faded by
  // the fog, their corners written per draw; with a polygon offset beyond the radar beam's.
  const streakMaterial = new MeshBasicMaterial({
    color: swatch('paper'),
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: DoubleSide,
    // Flat, so one pass draws the same picture as two (Three.js would draw each face apart).
    forceSinglePass: true,
  });
  streakMaterial.polygonOffset = true;
  streakMaterial.polygonOffsetFactor = -8;
  streakMaterial.polygonOffsetUnits = -8;
  applyBend(streakMaterial, uniforms, { fog: 'fade' });
  const streakGeo = streakGeometry();
  const streak = new Mesh(streakGeo, streakMaterial);
  streak.frustumCulled = false;
  streak.castShadow = false;
  streak.receiveShadow = false;
  streak.renderOrder = 3;
  parkStreaks(streakGeo, PARKED_Y);
  scene.add(streak);
  const streakDrawn = { shown: false, opacity: 0 };
  const streakEnds: StreakEnds = { ax: 0, az: 0, bx: 0, bz: 0 };
  for (const mesh of [trapSign, officerMesh, stretchMark]) {
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    mesh.position.set(0, PARKED_Y, 0);
    scene.add(mesh);
  }
  const flashGeometry = new BufferGeometry();
  const flashPosition = new BufferAttribute(new Float32Array(3), 3);
  flashGeometry.setAttribute('position', flashPosition);
  // Additive, sized in CSS px (no attenuation, so its square on screen is exactly bounded); the fog
  // fades it out; it adds no light to the scene.
  const flashMaterial = new FlashMaterial({
    size: 1,
    sizeAttenuation: false,
    map: radialTexture(),
    color: swatch('paper'),
    transparent: true,
    opacity: 0,
    blending: AdditiveBlending,
    depthWrite: false,
    depthTest: false,
  });
  applyBend(flashMaterial, uniforms, { fog: 'fade' });
  const flash = new Points(flashGeometry, flashMaterial);
  flash.frustumCulled = false;
  flash.renderOrder = 10;
  scene.add(flash);
  let flashAvoid: FlashBox | null = null;
  const flashState = {
    count: 0,
    lastTick: -1,
    screenShare: 0,
    opacity: 0,
    rect: null as CssRect | null,
  };
  // The trap's sign and officer as last placed (around the floating origin), or null.
  const signDrawn = { shown: false, x: 0, z: 0, yaw: 0, ahead: 0, across: 0 };
  const markDrawn = { shown: false, x: 0, z: 0, yaw: 0, roadDay: 0, place: 0, ahead: 0 };
  const officerDrawn = {
    shown: false,
    x: 0,
    z: 0,
    yaw: 0,
    rise: 0,
    roadDay: 0,
    place: 0,
    offset: 0,
    pose: 'standing' as OfficerPoseName,
    everOverlapped: false,
    ahead: 0,
    across: 0,
  };
  // The sky's light: its sky colour and intensity are written by every draw from `skyAt`.
  const skyLight = new HemisphereLight(0xffffff, GROUND_TINT, 0);
  scene.add(skyLight);

  // The key light, the single shadow caster: the sun by day, the moon by night (research R6). Its
  // target follows the car, and the light stands `SHADOW_BOX.lightDistance` from it toward the sun
  // or the moon, so the shadow camera (aimed from the light at the target) follows the car too.
  // `castShadow` stays on all day and the shadows fade through `shadow.intensity` (research R7), so
  // no shader program is recompiled and nothing is created as the day passes.
  const key = new DirectionalLight(0xffffff, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(SHADOW_MAP_SIZE, SHADOW_MAP_SIZE);
  const shadowCamera = key.shadow.camera;
  shadowCamera.left = -SHADOW_BOX.halfSize;
  shadowCamera.right = SHADOW_BOX.halfSize;
  shadowCamera.top = SHADOW_BOX.halfSize;
  shadowCamera.bottom = -SHADOW_BOX.halfSize;
  shadowCamera.near = SHADOW_BOX.near;
  shadowCamera.far = SHADOW_BOX.far;
  shadowCamera.updateProjectionMatrix();
  key.shadow.bias = -0.0005;
  key.shadow.normalBias = SHADOW_NORMAL_BIAS;
  scene.add(key, key.target);

  // The headlight beam (spec 008 research R2): the third and last light, in the scene from the first
  // frame with intensity 0 by day, so no shader is compiled when the night comes. No shadow.
  const beam = new SpotLight(
    0xffffff,
    0,
    BEAM.cutoff,
    (BEAM.halfAngleDeg * Math.PI) / 180,
    BEAM.penumbra,
    BEAM.decay,
  );
  beam.color.setRGB(BEAM.color.r, BEAM.color.g, BEAM.color.b, SRGBColorSpace);
  beam.castShadow = false;
  scene.add(beam, beam.target);
  /** Three's intensity for one light-level unit of the beam. */
  const beamUnit = LEVEL_UNIT / luminance(BEAM.color);

  // The lamps of the car and the traffic, and their glow (research R6), and the traffic's turn
  // signals with their own glow (spec 025): the car's 4, each vehicle's 2 tail lights and at most 2
  // signal lamps; three draw calls in all.
  // Two flashing light bars at most (spec 026: the hit police car's and the pursuer's), 2 lamps each.
  const lamps = createLampMeshes(uniforms, 4 + 4 * MAX_DRAWN_VEHICLES + 4);
  scene.add(lamps.mesh, lamps.glow, lamps.signalGlow);

  // The snowflakes (spec 009 research R8): one object, in the scene from the first frame, of
  // which the snow's share is drawn. The snow and the fog themselves are uniforms of every bent material (`bend.ts`).
  const snowfall = createSnowfall(uniforms);
  scene.add(snowfall.points);
  // The dust and the snow tracks (spec 010), the puffs sharing the flakes' round texture.
  const dustTrail = createDustTrail(uniforms, (snowfall.points.material as PointsMaterial).map);
  scene.add(dustTrail.dust, dustTrail.tracks);
  // The player car's lively details at the last draw.
  const carLively = { speed: 0, rolled: 0, lean: 0, lateralAccel: 0 };
  let livelyState: LivelyState | undefined;
  let weather: WeatherPlan | null = null;
  let snowNow: SnowLook = NO_SNOW;
  let fogNow: FogLook = NO_FOG;
  uniforms.uFogColor.value.set(FOG_COLOR.r, FOG_COLOR.g, FOG_COLOR.b);

  let frame: Frame = frameFor(1);
  let aspect = 1;
  let width = 1;
  let height = 1;
  let dayOffset = 0;
  // Spec 053: the menu holds the sky's tick at its 12 s look; null in a race.
  let skyHold: number | null = null;
  // Spec 053: the closed share as last drawn.
  let closedNow = 0;
  // The sky and its layout as last drawn.
  let drawnSky: SkyState = skyAt(0);
  let layout: BackdropLayout | undefined;
  let car: Object3D | undefined;
  let carShown = true;
  let loadedCar: LoadedCar | undefined;
  let chosenCar = options.car;
  let drawnCar: CarId | undefined;
  /** Cars just arrived, drawn once under the ground so that a later step uploads nothing. */
  const priming = new Set<Object3D>();
  let ready = false;
  // The last pose, rewritten in place by `draw`.
  const pose = {
    tick: 0,
    distance: 0,
    offset: CAR_SIZE.x,
    heading: 0,
    shake: -1,
    brakeLights: false,
    pursuit: null as Pursuit | null,
    outOfRace: [] as readonly number[],
    pursuer: null as PursuerPose | null,
    arrest: null as ArrestPose | null,
  };
  // The police drawn beside the traffic (spec 026), rewritten by every draw.
  let policeDraw: PoliceDraw | null = null;
  let pursuerShownGap = 0;
  let lastSamples: CentreLineSamples | null = null;
  // The night as last drawn (spec 008).
  let nightNow = 0;
  let sceneLevel = 0;
  let carLevel = 0;
  let reduced = false;
  // The sun's shadow pass of the next render: only while its shadows show and effects are full. The
  // first render always runs it, so the shadow map exists from the first frame.
  let shadowPass = true;
  let shadowPrimed = false;
  // The car's nose and heading (unit vector on the ground) as last drawn, for the beam test.
  const nose = { x: 0, z: 0 };
  const forward = { x: 0, z: 1 };
  // The car's place around the floating origin at the last pose.
  const carAt = new Vector3();
  // The key light's direction from the car (unit vector) as last drawn.
  const keyDirection = new Vector3(0, 1, 0);

  /** Points and colours the key light and the sky light for `sky`, with the camera's heading. */
  function light(sky: SkyState, dim: number): void {
    const { key: keyState, sky: skyState } = sky.light;
    const d = lightDirection(frame.heading, keyState.elevationDeg, keyState.sideDeg);
    keyDirection.set(d.x, d.y, d.z);
    key.target.position.copy(carAt);
    key.position.copy(carAt).addScaledVector(keyDirection, SHADOW_BOX.lightDistance);
    key.color.setRGB(keyState.color.r, keyState.color.g, keyState.color.b, SRGBColorSpace);
    key.intensity = keyState.strength * KEY_MAX * dim;
    key.shadow.intensity = shadowPass ? sky.shadows.visibility : 0;
    skyLight.color.setRGB(skyState.color.r, skyState.color.g, skyState.color.b, SRGBColorSpace);
    skyLight.intensity = skyState.strength * SKY_MAX * dim;
  }

  function render(): void {
    renderer.info.reset();
    renderer.shadowMap.needsUpdate = shadowPass || !shadowPrimed;
    shadowPrimed = true;
    renderer.clear();
    renderer.render(backdrop.scene, backdrop.camera);
    renderer.clearDepth();
    renderer.render(scene, camera);
  }

  // The road's left normal at the anchor, rewritten by `anchorNormal`.
  const normal = { x: 1, z: 0 };
  /** The road's left normal at the anchor, (cos, −sin) of the road's heading at the car. */
  function anchorNormal(distance: number): { readonly x: number; readonly z: number } {
    const heading = headingAt(path, distance);
    normal.x = Math.cos(heading);
    normal.z = -Math.sin(heading);
    return normal;
  }

  function draw(next: CarPose): void {
    pose.tick = next.tick;
    pose.distance = next.distance;
    pose.offset = next.offset;
    pose.heading = next.heading;
    pose.shake = next.shake;
    pose.brakeLights = next.brakeLights;
    pose.pursuit = next.pursuit ?? null;
    pose.outOfRace = next.outOfRace ?? [];
    pose.pursuer = next.pursuer ?? null;
    pose.arrest = next.arrest ?? null;
    const samples = sampleCentreLine(
      path,
      pose.distance,
      roadRowsFrom(pose.distance),
      ROW_STEP,
      ROAD_ROWS,
    );
    road.update(samples);
    props.update(samples);
    placeSource = drawnSource(path.seed, forcedPlace());
    landscape.update(
      samples,
      placeLandscapeWindow(path.seed, ROAD_LAYOUT, pose.distance, traffic !== null, placeSource),
    );
    shoreAtCar = shore.update(samples, path.seed, placeSource, pose.tick, pose.distance);
    foamMoving = shore.foam() !== foamBefore;
    foamBefore = shore.foam();
    const here = placeSource(pose.distance);
    groundNow = groundChange(here, placeSource(here.nextChange + 1), pose.distance);
    setLinear(ground.uPlaceFrom.value, GROUND_COLOURS[groundNow.from]);
    setLinear(ground.uPlaceTo.value, GROUND_COLOURS[groundNow.to]);
    ground.uPlaceStart.value = groundNow.start;
    ground.uPlaceEnd.value = groundNow.end;
    lastSamples = samples;
    policeDraw = policeAt();
    vehicles.update(traffic, pose.tick, pose.distance, samples, path, policeDraw);
    ghosts.update(ghostList, samples, pose.tick);
    placeTrap(samples, next);
    placeCloseStreak(samples, next.closeStreak ?? null);
    canisters.update(
      traffic === null ? null : path.seed,
      pose.distance,
      next.lastTaken ?? null,
      samples,
      pose.tick,
      reduced,
      uniforms.uBendHeading.value.x,
      uniforms.uBendHeading.value.y,
      // A watched race carries the own player's last nitro, but the own car is hidden then (spec 035).
      carShown && next.nitroFull === true,
    );
    carLively.speed = next.lively?.speed ?? 0;
    carLively.rolled = next.lively?.rolled ?? 0;
    carLively.lean = next.lively?.lean ?? 0;
    carLively.lateralAccel = next.lively?.lateralAccel ?? 0;
    livelyState = next.lively?.state;
    loadedCar?.setLively(carLively.rolled, carLively.lean);
    const boostSpeed = carShown ? carLively.speed : 0;
    const nextWiden = frameChoice === 'race' ? widenFor(boostSpeed, reduced) : 1;
    if (nextWiden !== widen) {
      widen = nextWiden;
      applyFrame();
    }

    // The anchor is the origin; the car stands at its offset along the road's normal there.
    const left = anchorNormal(pose.distance);
    carAt.set(pose.offset * left.x, 0, pose.offset * left.z);
    if (car) {
      // The crash's shake moves the drawn car only, never the pose's place or the camera.
      const shake = shakeAt(pose.shake);
      car.position.set(carAt.x + shake.offset * left.x, 0, carAt.z + shake.offset * left.z);
      // Rotation about +Y turns +Z toward +X, the road's left: the same sign as the heading.
      car.rotation.set(0, pose.heading + shake.yaw, 0);
      carFlames.group.position.copy(car.position);
      carFlames.group.rotation.copy(car.rotation);
    }
    carFlames.set(
      car ? flameSize(boostSpeed, reduced) : 0,
      loadedCar?.length ?? CAR_SIZE.length,
      !reduced,
      pose.tick,
    );

    // The weather (spec 009): from the race's own tick, never the debug day offset.
    const look = weatherLookAt(weather, pose.tick);
    snowNow = look.snow;
    fogNow = look.fog;
    // The road's heading at the car is (sin, cos) on the ground: (−normal.z, normal.x).
    const axisX = -left.z;
    const axisZ = left.x;
    uniforms.uWeatherCar.value.set(carAt.x, carAt.z);
    uniforms.uSnowAxis.value.set(axisX, axisZ);
    uniforms.uBandShift.value = bandShift(pose.distance);
    uniforms.uBandShare.value = reduced ? 0 : 1;
    uniforms.uSnowArriving.value = snowNow.arriving;
    uniforms.uSnowLeaving.value = snowNow.leaving;
    uniforms.uFogAmount.value = fogNow.amount;
    const far = farCover(snowNow);
    snowfall.update(
      pose.distance,
      carAt.x,
      carAt.z,
      axisX,
      axisZ,
      pose.tick / TICKS_PER_SECOND,
      far,
    );

    // The day: the interpolated tick (held on the menu, spec 053) plus the debug offset, as
    // seconds into the day. The closed sky reads the race's own tick, never the offset.
    const dayTick = (skyTick(pose.tick, skyHold) + dayOffset) % DAY_TICKS;
    const seconds = dayTick / TICKS_PER_SECOND;
    closedNow = closedShare(weather, pose.tick);
    drawnSky = closeSky(skyAt(seconds), seconds, closedNow);
    shore.setSky(drawnSky.colors.horizon);
    layout = backdrop.update(
      frame.horizonShare,
      aspect,
      drawnSky,
      { fog: fogNow.amount, fogColor: FOG_COLOR, snow: far },
      outlineShares(placeSource(pose.distance + OUTLINE_LEAD)),
      { night: nightShare(seconds), tick: pose.tick, reduced },
      {
        phase: closedPhase(weather, pose.tick),
        share: closedNow,
        seconds,
        closeSeconds: closeSeconds(weather, pose.tick),
        reduced,
      },
    );
    // The night (spec 008): the share, the darkness outside the beam and the car's own floor.
    nightNow = nightShare(seconds);
    // The places' windows glow at night (spec 042 FR-009).
    landscape.setGlow(windowGlow(nightNow));
    lampPools.update(landscape.drawn(), nightNow);
    const level0 = drawnSky.light.level;
    sceneLevel = darkened(level0, nightNow);
    const glow = carGlow(sceneLevel);
    carLevel = sceneLevel + glow;
    loadedCar?.setGlow(glow);
    // The trap's sign and officer keep the car's light floor at night (spec 031 FR-001, FR-003).
    const trapGlow = (glow * LEVEL_UNIT) / Math.PI;
    trapMaterial.emissive.setRGB(trapGlow, trapGlow, trapGlow);
    markMaterial.emissive.setRGB(trapGlow, trapGlow, trapGlow);
    shadowPass = !reduced && drawnSky.shadows.visibility > 0;
    light(drawnSky, level0 > 0 ? sceneLevel / level0 : 1);
    vehicles.shade(keyDirection, drawnSky.light.key.strength, drawnSky.shadows.visibility);
    landscape.shade(keyDirection, drawnSky.light.key.strength, drawnSky.shadows.visibility);
    dustTrail.update(
      carShown ? livelyState : undefined,
      pose.tick,
      samples,
      {
        distance: pose.distance,
        offset: pose.offset,
        length: loadedCar?.length ?? CAR_SIZE.length,
        width: loadedCar?.width ?? CAR_SIZE.width,
      },
      vehicles.places().slice(0, vehicles.drawnVehicles().length),
      carAt.x,
      carAt.z,
      -left.z,
      left.x,
      snowNow,
      1 - 0.85 * nightNow,
    );
    nightLights();
    render();
    takePhoto(next);
    for (const object of priming) object.visible = object === car && carShown;
    priming.clear();
  }

  // The photo of the fine (spec 037 FR-005, plan D9): copied from the canvas in the draw that first
  // shows a new fine of the player's own race, in the same task as the render (the drawing buffer is
  // not preserved), into the 2D canvas the page made at load.
  let photoTarget: CanvasRenderingContext2D | null = null;
  let photoFine: object | null = null;
  let photosTaken = 0;
  function takePhoto(next: CarPose): void {
    const fine = next.fine ?? null;
    if (fine === null || fine === photoFine || photoTarget === null || !carShown) return;
    // An interpolated draw before the fine's tick waits without marking the fine as taken.
    const moment = photoMoment(next.tick, fine.tick);
    if (moment === 'early') return;
    photoFine = fine;
    if (moment === 'late') return;
    const box = carBoxAt(carAt.x, carAt.z, pose.heading, loadedCar?.height);
    const target = photoTarget.canvas;
    const aspectOut = target.width / target.height;
    // Around the car's centre, at least `PHOTO_CAR_SHARE` of the picture's width per car width.
    const cx = ((box.left + box.right) / 2) * width;
    const cy = ((box.top + box.bottom) / 2) * height;
    let w = Math.max((box.right - box.left) * width * PHOTO_ZOOM, 1);
    let h = w / aspectOut;
    const tall = (box.bottom - box.top) * height * 1.6;
    if (h < tall) {
      h = tall;
      w = h * aspectOut;
    }
    const scaleX = canvas.width / width;
    const scaleY = canvas.height / height;
    const sx = Math.max(0, Math.min(canvas.width - w * scaleX, (cx - w / 2) * scaleX));
    const sy = Math.max(0, Math.min(canvas.height - h * scaleY, (cy - h / 2) * scaleY));
    photoTarget.drawImage(
      canvas,
      sx,
      sy,
      w * scaleX,
      h * scaleY,
      0,
      0,
      target.width,
      target.height,
    );
    photosTaken += 1;
  }

  /**
   * The close pass's streak (spec 039 plan D11) from the loop's look, on the player's own race with
   * the car shown and without Reduce effects; parked otherwise.
   */
  function placeCloseStreak(samples: CentreLineSamples, look: CloseStreakLook | null): void {
    const on =
      look !== null &&
      look.shown &&
      carShown &&
      !reduced &&
      placeStreaks(streakGeo, samples, look, streakEnds);
    if (!on && streakDrawn.shown) parkStreaks(streakGeo, PARKED_Y);
    streakDrawn.shown = on;
    streakDrawn.opacity = on ? look.opacity : 0;
    streakMaterial.opacity = streakDrawn.opacity;
  }

  const trapPoint: RoadPoint = { x: 0, z: 0, sin: 0, cos: 1 };
  const gunAt = new Vector3();
  const gunEdge = new Vector3();
  /**
   * The speed trap in the drawn stretch (spec 031): its sign, its officer (standing at the rules'
   * place, or as the loop stepped its leap for the player's own race) and the camera's flash at the
   * officer's radar gun for 12 race ticks after a fine of the player's own race. Parked under the
   * ground when there is none, so nothing is created or uploaded anew.
   */
  function placeTrap(samples: CentreLineSamples, next: CarPose): void {
    signDrawn.shown = false;
    officerDrawn.shown = false;
    markDrawn.shown = false;
    trapSign.position.set(0, PARKED_Y, 0);
    stretchMark.position.set(0, PARKED_Y, 0);
    officerMesh.position.set(0, PARKED_Y, 0);
    radarBeam.position.set(0, PARKED_Y, 0);
    beamDrawn.shown = false;
    flashMaterial.opacity = 0;
    flashState.opacity = 0;
    flashState.rect = null;
    flashPosition.setXYZ(0, 0, PARKED_Y, 0);
    flashPosition.needsUpdate = true;
    if (traffic === null) return;
    const trap =
      trapsBetween(
        path.seed,
        pose.distance - OFFICER_WINDOW.behind,
        pose.distance + OFFICER_WINDOW.ahead,
      )[0] ??
      trapsBetween(
        path.seed,
        pose.distance + OFFICER_WINDOW.ahead,
        pose.distance + OFFICER_WINDOW.ahead + 300,
      )[0];
    if (trap === undefined) return;
    // The sign, 300 m before the trap, on the right beyond the barrier, facing the cars.
    if (pointAt(samples, trap.signPlace, trapPoint)) {
      const offset = trapSignOffset(ROAD_LAYOUT);
      const yaw = Math.atan2(trapPoint.sin, trapPoint.cos);
      trapSign.position.set(
        trapPoint.x + offset * trapPoint.cos,
        0,
        trapPoint.z - offset * trapPoint.sin,
      );
      trapSign.rotation.set(0, yaw, 0);
      Object.assign(signDrawn, {
        shown: true,
        x: trapSign.position.x,
        z: trapSign.position.z,
        yaw,
        ahead: trap.signPlace - pose.distance,
        across: offset - pose.offset,
      });
    }
    // The stretch's start: a band across the lanes, on the centre line, turned to the road.
    const markPlace = trap.place - STRETCH_LENGTH;
    if (pointAt(samples, markPlace, trapPoint)) {
      const yaw = Math.atan2(trapPoint.sin, trapPoint.cos);
      stretchMark.position.set(trapPoint.x, 0, trapPoint.z);
      stretchMark.rotation.set(0, yaw, 0);
      Object.assign(markDrawn, {
        shown: true,
        x: trapPoint.x,
        z: trapPoint.z,
        yaw,
        roadDay: trap.roadDay,
        place: markPlace,
        ahead: markPlace - pose.distance,
      });
    }
    // The radar's beam (spec 037 FR-001): the player's own race, from the sign to the line tick.
    const radar = carShown ? (next.radar ?? null) : null;
    if (radar !== null && radar.shown && radar.roadDay === trap.roadDay) {
      if (pointAt(samples, trap.place, trapPoint)) {
        const yaw = Math.atan2(trapPoint.sin, trapPoint.cos);
        const look = radarBeamLook(pose.tick, reduced);
        const over = radar.state === 'over';
        radarBeam.position.set(trapPoint.x, 0, trapPoint.z);
        radarBeam.rotation.set(0, yaw, 0);
        radarBeamMaterial.color.setHex(over ? BEAM_RED : BEAM_GREEN);
        radarBeamMaterial.opacity = look.strength;
        Object.assign(beamDrawn, {
          shown: true,
          x: trapPoint.x,
          z: trapPoint.z,
          yaw,
          over,
          steady: look.steady,
          strength: look.strength,
          ahead: trap.place - pose.distance,
        });
      }
    }
    // The officer: as stepped for the player's own car, else standing at the rules' place.
    const officer = officerOf(trap);
    const own = carShown && next.officer?.roadDay === trap.roadDay ? next.officer : null;
    const offset = own?.offset ?? OFFICER_OFFSET;
    const rise = own?.rise ?? 0;
    if (pointAt(samples, officer.place, trapPoint)) {
      const yaw = Math.atan2(trapPoint.sin, trapPoint.cos);
      officerMesh.position.set(
        trapPoint.x + offset * trapPoint.cos,
        rise,
        trapPoint.z - offset * trapPoint.sin,
      );
      // Facing the cars, turned away from the road as it leaps.
      officerMesh.rotation.set(0, yaw + ((own?.turn ?? 0) * Math.PI) / 2, 0);
      Object.assign(officerDrawn, {
        shown: true,
        x: officerMesh.position.x,
        z: officerMesh.position.z,
        yaw,
        rise,
        roadDay: trap.roadDay,
        place: officer.place,
        offset,
        pose: own?.pose ?? 'standing',
        everOverlapped: own?.everOverlapped ?? false,
        ahead: officer.place - pose.distance,
        across: offset - pose.offset,
      });
    }
    // The flash, for the player's own race only, never with Reduce effects (spec 031 FR-004).
    const fine = carShown ? (next.fine ?? null) : null;
    const opacity =
      officerDrawn.shown && fine?.roadDay === trap.roadDay ? flashAt(fine, pose.tick) : 0;
    if (opacity <= 0 || reduced) return;
    officerMesh.updateMatrix();
    const gun = gunAt.set(RADAR_GUN.x, RADAR_GUN.y, RADAR_GUN.z).applyMatrix4(officerMesh.matrix);
    const centre = share(gun);
    const edge = share(gunEdge.copy(gun).setX(gun.x + FLASH_SIZE));
    const sizePx = Math.hypot((edge.x - centre.x) * width, (edge.y - centre.y) * height);
    const rect = flashRect(
      { x: centre.x * width, y: centre.y * height },
      sizePx,
      { width, height },
      flashAvoid,
      horizonY(),
    );
    if (rect === null) return;
    flashPosition.setXYZ(0, gun.x, gun.y, gun.z);
    flashPosition.needsUpdate = true;
    flashMaterial.size = rect.right - rect.left;
    flashMaterial.opacity = opacity;
    flashState.opacity = opacity;
    flashState.rect = {
      left: rect.left,
      top: rect.top,
      right: rect.right,
      bottom: rect.bottom,
    };
    if (fine !== null && fine.tick !== flashState.lastTick) {
      flashState.lastTick = fine.tick;
      flashState.count += 1;
    }
    const side = rect.right - rect.left;
    flashState.screenShare = Math.max(flashState.screenShare, (side * side) / (width * height));
  }

  /** The horizon line's height on screen, CSS px. */
  function horizonY(): number {
    const { heading, horizonDistance } = frame;
    return (
      share({ x: heading.x * horizonDistance, y: 0, z: heading.z * horizonDistance }).y * height
    );
  }

  /**
   * The police to draw at the last pose (spec 026): with traffic only. The pursuit's flashing and
   * its pursuer belong to the player's own car, so they go with it while another player is watched.
   */
  const pursuerPoint: RoadPoint = { x: 0, z: 0, sin: 0, cos: 1 };
  function policeAt(): PoliceDraw | null {
    if (traffic === null) return null;
    // The pursuer is the hit car itself (spec 028), stepped beside the race by the loop.
    const pursuer = carShown ? pose.pursuer : null;
    pursuerShownGap = pursuer ? pose.distance - pursuer.place : 0;
    // The arrest scene may have pushed the parked trap car on, past its rule place (spec 054).
    const moved = (carShown ? pose.arrest?.moved : null) ?? [];
    const { behind, ahead } = readWindow(moved);
    const trap = trapsBetween(path.seed, pose.distance - behind, pose.distance + ahead)[0];
    return {
      flashingId: null,
      colour: flashColour(pose.tick),
      pursuer: pursuer && {
        id: pursuer.id,
        place: pursuer.place,
        offset: pursuer.offset,
        speed: pursuer.speed,
        lean: pursuer.lean,
        shake: pursuer.shake,
        flashes: pursuer.flashes,
      },
      trap: trap ? trapVehicle(trap) : null,
      outOfRace: carShown ? pose.outOfRace : [],
      moved,
    };
  }

  /**
   * The pursuer's place across the road: the wanted offset, eased toward the road's centre while
   * that would put part of it past a side of the screen (spec 026 FR-003, a portrait screen).
   */
  function fitPursuer(place: number, offset: number): number {
    if (lastSamples === null || !pointAt(lastSamples, place, pursuerPoint)) return offset;
    const height = vehicles.police().pursuer?.height ?? PURSUER_HEIGHT;
    const size = { ...VEHICLE_SIZE.car, height };
    return pursuerOffset(offset, pursuerPoint, size, frame, aspect);
  }

  /** A car's box on screen at a place and offset of the last drawn road (spec 028 caption). */
  const rectPoint: RoadPoint = { x: 0, z: 0, sin: 0, cos: 1 };
  function carRect(place: number, offset: number): CssRect | null {
    if (lastSamples === null || !pointAt(lastSamples, place, rectPoint)) return null;
    const x = rectPoint.x + offset * rectPoint.cos;
    const z = rectPoint.z - offset * rectPoint.sin;
    const yaw = Math.atan2(rectPoint.sin, rectPoint.cos);
    const { length, width } = VEHICLE_SIZE.car;
    return boxRect(x, z, yaw, length, width, 0, PURSUER_HEIGHT);
  }

  /** Puts the chosen car on the road in place of the one before, once its model is here. */
  function showCar(): void {
    const next = models.get(chosenCar);
    if (!next || next === loadedCar) return;
    if (car) car.visible = false;
    loadedCar = next;
    drawnCar = chosenCar;
    car = next.object;
    car.visible = carShown;
  }

  const models = createCarModels(uniforms, (id, arrived) => {
    const { object } = arrived;
    ghosts.add(id, object);
    scene.add(object);
    object.position.y = PARKED_Y;
    priming.add(object);
    showCar();
    if (id !== chosenCar) return;
    draw(pose);
    if (ready) return;
    ready = true;
    options.onReady?.();
  });

  /** The beam and every lamp for the last pose and night share. */
  function nightLights(): void {
    const yaw = car ? car.rotation.y : pose.heading;
    const cx = car ? car.position.x : carAt.x;
    const cz = car ? car.position.z : carAt.z;
    const length = loadedCar?.length ?? CAR_SIZE.length;
    const width = loadedCar?.width ?? CAR_SIZE.width;
    const height = loadedCar?.height ?? CAR_HEIGHT;
    forward.x = Math.sin(yaw);
    forward.z = Math.cos(yaw);
    nose.x = cx + (forward.x * length) / 2;
    nose.z = cz + (forward.z * length) / 2;
    beam.position.set(nose.x, BEAM.mountHeight, nose.z);
    beam.target.position.set(
      nose.x + forward.x * BEAM.aimAhead,
      0,
      nose.z + forward.z * BEAM.aimAhead,
    );
    beam.intensity = nightNow * BEAM.peak * beamUnit;

    lamps.begin();
    if (carShown) {
      lamps.add(cx, cz, yaw, length, width, height, nightNow, pose.brakeLights, true);
    }
    const drawn = vehicles.drawnVehicles();
    const places = vehicles.places();
    for (let i = 0; i < drawn.length; i++) {
      const p = places[i];
      if (!p) break;
      // No rule slows traffic (FR-005): its brake lamps light only where the arrest scene makes it
      // brake (spec 054 FR-006).
      lamps.add(
        p.x,
        p.z,
        p.yaw,
        p.length,
        p.width,
        p.height,
        nightNow,
        brakeLightsOn(p.braking, true),
        false,
      );
      if (p.signal !== null) {
        lamps.signal(p.x, p.z, p.yaw, p.length, p.width, p.height, p.signal, p.lit);
      }
      if (p.lightBar === 'red' || p.lightBar === 'blue') {
        lamps.lightBar(p.x, p.z, p.yaw, p.length, p.width, p.height, p.lightBar);
      }
    }
    // The pursuer and the trap car (spec 026): headlights on, like the player's car.
    const { pursuer, trap } = vehicles.police();
    for (const p of [pursuer, trap]) {
      if (p === null) continue;
      lamps.add(p.x, p.z, p.yaw, p.length, p.width, p.height, nightNow, p.braking, true);
      if (p.lightBar === 'red' || p.lightBar === 'blue') {
        lamps.lightBar(p.x, p.z, p.yaw, p.length, p.width, p.height, p.lightBar);
      }
    }
    lamps.end();
  }

  /** A drawn vehicle's signal lamps measured on screen (spec 025 contract). */
  function drawnSignal(p: PlacedVehicle, side: 'left' | 'right', lit: boolean): DrawnSignal {
    const sin = Math.sin(p.yaw);
    const cos = Math.cos(p.yaw);
    const lampRects = signalPlaces(p.length, p.width, p.height, side).map((place) => {
      let left = Infinity;
      let top = Infinity;
      let right = -Infinity;
      let bottom = -Infinity;
      const across = place.width / 2;
      const along = (place.depth ?? LAMP_DEPTH) / 2;
      for (const dx of [-across, across]) {
        for (const dy of [-place.height / 2, place.height / 2]) {
          for (const dz of [-along, along]) {
            const lx = place.x + dx;
            const lz = place.z + dz;
            const corner = share({
              x: p.x + lx * cos + lz * sin,
              y: place.y + dy,
              z: p.z - lx * sin + lz * cos,
            });
            left = Math.min(left, corner.x);
            right = Math.max(right, corner.x);
            top = Math.min(top, corner.y);
            bottom = Math.max(bottom, corner.y);
          }
        }
      }
      return {
        left: left * width,
        top: top * height,
        right: right * width,
        bottom: bottom * height,
      };
    });
    // Three's attenuated point size: size × (half the viewport's height) / depth.
    const depth = projectShare({ x: p.x, y: p.height / 2, z: p.z }, frame, aspect).depth;
    const glowPx = lit && depth > 0 ? (SIGNAL_GLOW_SIZE * height) / 2 / depth : 0;
    return { side, lit, lamps: lampRects, glowPx };
  }

  /** The drawn vehicles with the night's fields: in the beam, shown in full or by its lamps. */
  function nightVehicles(): NightVehicle[] {
    const places = vehicles.places();
    return vehicles.drawnVehicles().map((v, i) => {
      const p = places[i];
      let inBeam = false;
      let fogHidden = 0;
      if (p) {
        const fx = Math.sin(p.yaw);
        const fz = Math.cos(p.yaw);
        const lx = fz;
        const lz = -fx;
        const corners = [
          [1, 1],
          [1, -1],
          [-1, -1],
          [-1, 1],
        ].map(([a, b]) => ({
          x: p.x + ((a as number) * p.length * fx) / 2 + ((b as number) * p.width * lx) / 2,
          z: p.z + ((a as number) * p.length * fz) / 2 + ((b as number) * p.width * lz) / 2,
        }));
        inBeam = footprintInBeam(nose, forward, corners);
        // The footprint's nearest point to the car's centre, in the vehicle's frame.
        const dx = carAt.x - p.x;
        const dz = carAt.z - p.z;
        const along = Math.max(Math.abs(dx * fx + dz * fz) - p.length / 2, 0);
        const across = Math.max(Math.abs(dx * lx + dz * lz) - p.width / 2, 0);
        fogHidden = fogFactor(Math.hypot(along, across), fogNow);
      }
      return {
        ...v,
        signal: p && v.signal ? drawnSignal(p, v.signal.side, v.signal.lit) : null,
        inBeam,
        shown: !inBeam && nightNow >= 0.5 ? 'lamps' : 'full',
        tailLights: nightNow,
        brakeLamps: p?.braking ?? false,
        fogHidden,
      };
    });
  }

  function night(): NightView {
    const { road10, road20 } = roadLevels(nightNow, sceneLevel);
    return {
      share: nightNow,
      headlights: {
        brightness: nightNow,
        reach: BEAM.reach,
        halfAngleDeg: BEAM.halfAngleDeg,
        road10,
        road20,
      },
      sceneLevel,
      carLevel,
      car: { tailLights: nightNow, headlights: nightNow, brakeLights: pose.brakeLights },
    };
  }

  function setReduced(on: boolean): void {
    reduced = on;
    vehicles.setShadows(!on);
    lamps.setGlow(!on);
    backdrop.setStarCount(on ? STAR_COUNT / 2 : STAR_COUNT);
    snowfall.setReduced(on);
    ghosts.setReduced(on);
    landscape.setShadows(!on);
    dustTrail.setReduced(on);
    shore.setReduced(on);
  }

  function snow(): SnowView {
    const cover = coverAhead(snowNow, 0);
    const flakes = snowfall.drawn();
    return {
      coverAtCar: cover,
      coverAhead: coversAhead(snowNow),
      whiteAtCar: whiteAt(cover),
      flakes,
      flakeOpacity: flakes > 0 ? 1 : 0,
      mountains: farCover(snowNow),
    };
  }

  function fog(): FogView {
    const on = fogNow.amount > 0;
    return {
      amount: fogNow.amount,
      clear: on ? FOG_CLEAR : null,
      hidden: on ? FOG_HIDDEN : null,
      hiddenAhead: veilsAhead(fogNow),
      horizonHidden: fogNow.amount,
    };
  }

  function bands(): BandsView {
    return bandsView(pose.distance, reduced, coverAhead(snowNow, 0));
  }

  function effects(): EffectsView {
    return {
      reduced,
      castShadows: !reduced,
      shadowPass,
      vehicleShadows: vehicles.shadowsOn(),
      stars: backdrop.starCount(),
      lampGlow: lamps.glowOn(),
      signalGlow: lamps.signalGlow.visible,
      flakes: snowfall.drawn(),
      dust: dustTrail.dustOn(),
      trails: dustTrail.trailsOn(),
      landscapeShadows: landscape.shadowsOn(),
    };
  }

  /** The places as last drawn (spec 042 contract, `places`). */
  function placesView(): PlacesView {
    const hex = (c: number): string => `#${c.toString(16).padStart(6, '0')}`;
    const mix = (a: number, b: number, k: number): number => {
      let out = 0;
      for (const shift of [16, 8, 0]) {
        const x = (a >> shift) & 255;
        const y = (b >> shift) & 255;
        out |= Math.round(x + (y - x) * k) << shift;
      }
      return out;
    };
    const shareAt = (lead: number): number => {
      const g = groundNow;
      const u = Math.min(1, Math.max(0, (lead - g.start) / Math.max(g.end - g.start, 0.001)));
      return u * u * (3 - 2 * u);
    };
    const colourAt = (lead: number): string =>
      hex(mix(GROUND_COLOURS[groundNow.from], GROUND_COLOURS[groundNow.to], shareAt(lead)));
    const shares = backdrop.outlineShares();
    const strip = MOUNTAIN_HEIGHT;
    let shoreView: PlacesView['shore'] = null;
    // The sea is on screen when the waterline is, somewhere from the car's line to 40 m ahead.
    const centre: RoadPoint = { x: 0, z: 0, sin: 0, cos: 1 };
    if (shoreAtCar !== null && lastSamples !== null) {
      let onScreen = false;
      for (let ahead = 0; ahead <= 40 && !onScreen; ahead += 5) {
        const s = pose.distance + ahead;
        if (!pointAt(lastSamples, s, centre)) continue;
        const offset = shoreOffset(path.seed, ROAD_LAYOUT, s, placeSource);
        const p = share({
          x: centre.x - offset * centre.cos,
          y: 0,
          z: centre.z + offset * centre.sin,
        });
        onScreen = p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1;
      }
      shoreView = { offset: shoreAtCar, onScreen };
    }
    return {
      forced: forcedPlace(),
      drawn: placeNow(drawnAt(path.seed, forcedPlace(), pose.distance)),
      ground: { near: colourAt(0), far: colourAt(120), share: shareAt(120) },
      outlines: {
        mountains: { share: shares.mountains, top: shares.mountains * strip },
        coast: { share: shares.coast, top: shares.coast * strip * outlineTop(COAST_OUTLINE) },
        desert: { share: shares.desert, top: shares.desert * strip * outlineTop(DESERT_OUTLINE) },
        city: { share: shares.city, top: shares.city * strip * outlineTop(CITY_OUTLINE) },
      },
      cityTowers: shares.city * strip * cityTops().towers,
      cityAntennas: shares.city * strip * cityTops().antennas,
      starsBehind: backdrop.starsBehind(),
      shore: shoreView,
      foamMoving,
      windowsLit: landscape.glow(),
      skylineWindows: backdrop.placeLights().windows,
      lampPools: lampPools.view(),
      lighthouseLit: backdrop.placeLights().lighthouse > 0,
      lighthouse: backdrop.placeLights().lighthouse,
    };
  }

  /** The landscape measured on the last picture (spec 010 FR-005, FR-008; plan R3). */
  function landscapeView(): LandscapeView {
    const { heading, horizonDistance } = frame;
    const horizonShare = share({
      x: heading.x * horizonDistance,
      y: 0,
      z: heading.z * horizonDistance,
    }).y;
    const horizonY = horizonShare * height;
    const corner = (x: number, y: number, z: number) => {
      const p = projectShare({ x, y, z }, frame, aspect);
      return {
        x: p.x * width,
        y: p.y * height,
        ahead: x * heading.x + z * heading.z,
        depth: p.depth,
      };
    };
    /** The outline of a box at (x, z) turned by `yaw`, `along` × `across` × `tall`. */
    const outline = (
      x: number,
      z: number,
      yaw: number,
      along: number,
      across: number,
      tall: number,
    ) => {
      const fx = Math.sin(yaw);
      const fz = Math.cos(yaw);
      const corners = [];
      for (const a of [-along / 2, along / 2]) {
        for (const b of [-across / 2, across / 2]) {
          for (const y of [0, tall]) {
            const c = corner(x + a * fx + b * fz, y, z + a * fz - b * fx);
            if (c.depth > NEAR) corners.push(c);
          }
        }
      }
      return convexHull(clipHidden(corners, horizonY, horizonDistance));
    };
    // The road between the barriers' inner faces from the car's line to 40 m ahead, 2 m strips.
    const strips: ScreenPoint[][] = [];
    const road = sampleCentreLine(path, pose.distance, pose.distance, 2, 21);
    const inner = ROAD_LAYOUT.barrierOffset;
    for (let i = 0; i + 1 < road.s.length; i++) {
      const points = [];
      for (const k of [i, i + 1]) {
        const x = road.x[k] ?? 0;
        const z = road.z[k] ?? 0;
        const nx = road.cos[k] ?? 1;
        const nz = -(road.sin[k] ?? 0);
        points.push(
          corner(x + inner * nx, 0, z + inner * nz),
          corner(x - inner * nx, 0, z - inner * nz),
        );
      }
      strips.push(convexHull(clipHidden(points, horizonY, horizonDistance)));
    }
    const places = vehicles.places();
    const vehicleOutlines = vehicles
      .drawnVehicles()
      .map((_, i) => places[i])
      .filter((p) => p !== undefined)
      .map((p) => ({
        hull: outline(p.x, p.z, p.yaw, p.length, p.width, p.height),
        depth: projectShare({ x: p.x, y: p.height / 2, z: p.z }, frame, aspect).depth,
      }));
    // The canisters, the radar's sign and its officer in the drawn stretch (spec 042 FR-004).
    const others: { kind: 'canister' | 'sign' | 'officer'; hull: ScreenPoint[]; depth: number }[] =
      [];
    const at: RoadPoint = { x: 0, z: 0, sin: 0, cos: 1 };
    const addBox = (
      kind: 'canister' | 'sign' | 'officer',
      s: number,
      offset: number,
      along: number,
      across: number,
      tall: number,
    ): void => {
      if (lastSamples === null || !pointAt(lastSamples, s, at)) return;
      const x = at.x + offset * at.cos;
      const z = at.z - offset * at.sin;
      const yaw = Math.atan2(at.sin, at.cos);
      others.push({
        kind,
        hull: outline(x, z, yaw, along, across, tall),
        depth: projectShare({ x, y: tall / 2, z }, frame, aspect).depth,
      });
    };
    if (traffic !== null) {
      const from = pose.distance - 30;
      const to = pose.distance + 120;
      for (const c of canistersBetween(path.seed, from, to))
        addBox('canister', c.place, c.offset, 1, 1, 1.6);
      for (const trap of trapsBetween(path.seed, from - 400, to + 400)) {
        if (trap.signPlace >= from && trap.signPlace <= to) {
          addBox(
            'sign',
            trap.signPlace,
            trapSignOffset(ROAD_LAYOUT),
            TRAP_SIGN.along,
            TRAP_SIGN.across,
            TRAP_SIGN.height,
          );
        }
      }
      for (const o of officersBetween(path.seed, from, to))
        addBox('officer', o.place, o.offset, o.size, o.size, 1.8);
    }
    const counts = Object.fromEntries(
      [...['tree', 'rock', 'sign', 'pole', 'fence', 'building'], ...PLACE_KINDS].map((k) => [k, 0]),
    ) as Record<LandscapeKind | PlaceKind, number>;
    let overlaps = 0;
    let maxRise = -Infinity;
    const objects = landscape.drawn().map((d) => {
      const { item } = d;
      counts[item.kind] += 1;
      const hull = outline(d.x, d.z, d.yaw, item.along, item.across, item.height);
      const road = strips.some((strip) => convexOverlap(hull, strip));
      // An object hides a vehicle only from in front of it: one behind it is hidden by it instead.
      const depth = projectShare({ x: d.x, y: item.height / 2, z: d.z }, frame, aspect).depth;
      const vehicle = vehicleOutlines.some((v) => depth < v.depth && convexOverlap(hull, v.hull));
      const other = others.find((o) => depth < o.depth && convexOverlap(hull, o.hull));
      if (road || vehicle || other) overlaps += 1;
      for (const point of hull) {
        if (point.x >= 0 && point.x <= width)
          maxRise = Math.max(maxRise, (horizonY - point.y) / height);
      }
      return {
        kind: item.kind,
        place: item.place,
        side: item.offset > 0 ? ('left' as const) : ('right' as const),
        model: d.model,
        ahead: item.s - pose.distance,
        beyond: Math.abs(item.offset) - item.across / 2 - ROAD_LAYOUT.barrierOffset - BARRIER_OUTER,
        height: item.height,
        covers: road ? ('road' as const) : vehicle ? ('vehicle' as const) : (other?.kind ?? null),
      };
    });
    return {
      objects,
      counts,
      drawn: objects.length,
      capacity: landscape.capacity,
      overlaps,
      maxRise: Number.isFinite(maxRise) ? maxRise : -1,
      horizonShare,
      shadows: {
        on: landscape.shadowsOn(),
        visibility: landscape.shadowsOn() ? drawnSky.shadows.visibility : 0,
        opacity: landscape.shadowOpacity(),
      },
    };
  }

  function livelyView(): LivelyView {
    const radius = loadedCar?.wheelRadius ?? 0;
    return {
      car: {
        wheels: { revPerSecond: wheelRevs(carLively.speed, radius), radius },
        lean: carLively.lean,
        lateralAccel: carLively.lateralAccel,
        speed: carLively.speed,
      },
    };
  }

  /** Points the camera at `frameChoice` for the current aspect (the lights follow at the next draw). */
  function applyFrame(): void {
    if (frameChoice === 'race') {
      frame = frameFor(aspect, { ...RACE_CAMERA, baseDistance: BASE_DISTANCE * widen });
    } else if (frameChoice === 'title') {
      frame = frameFor(aspect, { ...TITLE_CAMERA, aimSide: titleAimSide(aspect) });
    } else frame = frameChoice;
    aimCamera();
  }

  /** Points the camera at `frame`. */
  function aimCamera(): void {
    camera.fov = frame.fovDeg;
    camera.aspect = aspect;
    camera.position.set(frame.position.x, frame.position.y, frame.position.z);
    camera.lookAt(frame.target.x, frame.target.y, frame.target.z);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }

  function resize(): void {
    width = Math.max(canvas.clientWidth, 1);
    height = Math.max(canvas.clientHeight, 1);
    aspect = width / height;
    applyFrame();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, PIXEL_RATIO_CAP));
    backdrop.setPixelRatio(renderer.getPixelRatio());
    renderer.setSize(width, height, false);
    roadBandsStale = true;
    draw(pose);
  }

  // The road ahead in screen bands (spec 037 plan D11), measured from the normal race frame.
  let roadBands: RoadBand[] = [];
  let roadBandsStale = true;
  const ROAD_BAND_PX = 8;
  const ROAD_BAND_TALL = 3.5;
  const ROAD_BAND_CURVE = 1 / 200;
  function measureRoadBands(): RoadBand[] {
    // Always the normal race frame, whatever screen is on top (the title camera on a first call
    // from the title screen would give bands that start far below the horizon).
    frame = roadBandsFrame(aspect);
    aimCamera();
    const lines = Math.ceil(height / ROAD_BAND_PX);
    const left = new Array<number>(lines).fill(Infinity);
    const right = new Array<number>(lines).fill(-Infinity);
    const horizon = horizonY();
    const barrier = ROAD_LAYOUT.barrierOffset;
    const maxRoad = MAX_HEADING_DEG * DEG;
    const mark = (p: Vec3): void => {
      const at = share(p);
      const y = Math.max(horizon, at.y * height);
      const line = Math.min(lines - 1, Math.max(0, Math.floor(y / ROAD_BAND_PX)));
      left[line] = Math.min(left[line]!, at.x * width);
      right[line] = Math.max(right[line]!, at.x * width);
    };
    for (let i = -SWEEP_HEADINGS; i <= SWEEP_HEADINGS; i++) {
      for (const k of [-ROAD_BAND_CURVE, 0, ROAD_BAND_CURVE]) {
        let theta = (maxRoad * i) / SWEEP_HEADINGS;
        let x = 0;
        let z = 0;
        for (let s = 0; s <= frame.horizonDistance + 4; s += 1) {
          if (s >= CAR_SIZE.length / 2) {
            const nx = Math.cos(theta);
            const nz = -Math.sin(theta);
            for (const side of [-barrier, barrier]) {
              for (const y of [0, ROAD_BAND_TALL]) mark({ x: x + side * nx, y, z: z + side * nz });
            }
          }
          x += Math.sin(theta);
          z += Math.cos(theta);
          theta += k;
        }
      }
    }
    applyFrame();
    // Fill the gaps between marked lines: the road is one connected shape from the nose up.
    const bands: RoadBand[] = [];
    let first = lines;
    let last = -1;
    for (let line = 0; line < lines; line++) {
      if (left[line]! <= right[line]!) {
        first = Math.min(first, line);
        last = Math.max(last, line);
      }
    }
    let prevLeft = Infinity;
    let prevRight = -Infinity;
    for (let line = last; line >= first; line--) {
      if (left[line]! <= right[line]!) {
        prevLeft = left[line]!;
        prevRight = right[line]!;
      }
      bands.push({
        top: line * ROAD_BAND_PX,
        height: ROAD_BAND_PX,
        left: Math.max(0, prevLeft),
        right: Math.min(width, prevRight),
      });
    }
    return bands.reverse();
  }

  // One scratch vector for every projection; the view is measured only when asked.
  const scratch = new Vector3();
  function share(point: Vec3): { x: number; y: number } {
    const p = bendPoint(point, frame);
    scratch.set(p.x, p.y, p.z).project(camera);
    return { x: (scratch.x + 1) / 2, y: (1 - scratch.y) / 2 };
  }

  /** The centre line at the last pose from 1 m behind the car to 120 m ahead, every metre. */
  function viewSamples(): CentreLineSamples {
    return sampleCentreLine(
      path,
      pose.distance,
      pose.distance - VIEW_STEP,
      VIEW_STEP,
      VIEW_SAMPLES + 1,
    );
  }

  function view(): ViewSnapshot {
    const { heading, horizonDistance } = frame;
    const horizon = share({ x: heading.x * horizonDistance, y: 0, z: heading.z * horizonDistance });
    const line = viewSamples();
    // line index 0 is 1 m behind the car, 1 the anchor, 2 one metre ahead.
    const ahead = { s: line.s.slice(1), x: line.x.slice(1), z: line.z.slice(1) };

    // The farthest centre-line point the road reaches toward the horizon: where its distance along
    // the camera's heading reaches the horizon distance (or the end of the samples).
    let roadFar: Vec3 = { x: ahead.x[ahead.x.length - 1]!, y: 0, z: ahead.z[ahead.z.length - 1]! };
    for (let i = 1; i < ahead.s.length; i++) {
      const f1 = ahead.x[i]! * heading.x + ahead.z[i]! * heading.z;
      if (f1 < horizonDistance) continue;
      const f0 = ahead.x[i - 1]! * heading.x + ahead.z[i - 1]! * heading.z;
      const t = (horizonDistance - f0) / (f1 - f0);
      roadFar = {
        x: ahead.x[i - 1]! + (ahead.x[i]! - ahead.x[i - 1]!) * t,
        y: 0,
        z: ahead.z[i - 1]! + (ahead.z[i]! - ahead.z[i - 1]!) * t,
      };
      break;
    }

    // The car's box, turned by its heading at its offset along the road's normal.
    const box = carBoxAt(carAt.x, carAt.z, pose.heading, loadedCar?.height);
    const carSweep = normalSweep();
    // The nose of a vehicle at the traffic draw window's near end.
    const nearEnd = -TRAFFIC_DRAW_WINDOW.behind + VEHICLE_SIZE.truck.length / 2;
    const near = sampleCentreLine(path, pose.distance, pose.distance + nearEnd, 1, 1);
    const trafficNearY = share({ x: near.x[0]!, y: 0, z: near.z[0]! }).y;
    const carCentre = share({ x: carAt.x, y: CAR_HEIGHT / 2, z: carAt.z });

    // The centre line 1 m before and after the car, in CSS pixels so the aspect is accounted for.
    const back = share({ x: line.x[0]!, y: 0, z: line.z[0]! });
    const next = share({ x: line.x[2]!, y: 0, z: line.z[2]! });
    const roadAngleDeg =
      Math.atan2(Math.abs((next.x - back.x) * width), Math.abs((next.y - back.y) * height)) / DEG;

    const normal = anchorNormal(pose.distance);
    const barrier = ROAD_LAYOUT.barrierOffset;
    const drawn = landscape.drawn().map((d) => d.item);
    const metres = visibleAhead(ahead, frame, aspect);
    return {
      horizonShare: horizon.y,
      horizonDistance,
      roadAhead: roadRowsFrom(pose.distance) + (ROAD_ROWS - 1) * ROW_STEP - pose.distance,
      farthestScenery: drawn.reduce(
        (far, item) => Math.max(far, item.s - pose.distance),
        -Infinity,
      ),
      roadFarShare: share(roadFar).y,
      carBox: box,
      carCentre,
      roadAngleDeg,
      barrierShares: {
        left: share({ x: barrier * normal.x, y: 0, z: barrier * normal.z }).x,
        right: share({ x: -barrier * normal.x, y: 0, z: -barrier * normal.z }).x,
      },
      sunCentre: { x: layout?.sun.x ?? 0, y: layout?.sun.y ?? 0 },
      visibleAhead: { metres, seconds: metres / TOP_SPEED },
      carSweep,
      trafficNearY,
    };
  }

  /**
   * The car's sweep in CSS px: the union of its on-screen boxes from barrier to barrier, at every
   * road heading the road can take (±`MAX_HEADING_DEG`) and every angle steering can build against
   * it (±`STEER_ANGLE_MAX`), so one layout of the scoreboard holds on every curve. The camera never
   * turns, so it depends on the viewport and the frame only.
   */
  function normalSweep(): CssRect {
    // Measured from the normal race frame (spec 033 plan D12), so nothing laid out from it moves
    // while the nitro pulls the camera back (the car drawn smaller stays inside it) or while Play's
    // camera move runs over a race that already ticks (spec 049 research R7, R9).
    if (widen === 1 && frameChoice === 'race') return sweep();
    frame = roadBandsFrame(aspect);
    aimCamera();
    const box = sweep();
    applyFrame();
    return box;
  }

  function sweep(): CssRect {
    let left = Infinity;
    let top = Infinity;
    let right = -Infinity;
    let bottom = -Infinity;
    const maxRoad = MAX_HEADING_DEG * DEG;
    for (let i = -SWEEP_HEADINGS; i <= SWEEP_HEADINGS; i++) {
      const road = (maxRoad * i) / SWEEP_HEADINGS;
      const across = { x: Math.cos(road), z: -Math.sin(road) };
      for (const offset of [-BARRIER_CONTACT, 0, BARRIER_CONTACT]) {
        for (const angle of [-STEER_ANGLE_MAX, 0, STEER_ANGLE_MAX]) {
          const box = carBoxAt(offset * across.x, offset * across.z, road + angle);
          left = Math.min(left, box.left);
          top = Math.min(top, box.top);
          right = Math.max(right, box.right);
          bottom = Math.max(bottom, box.bottom);
        }
      }
    }
    return { left: left * width, top: top * height, right: right * width, bottom: bottom * height };
  }

  /** The car's on-screen box (shares) standing at (x, z) around the anchor, turned by `heading`. */
  function carBoxAt(x: number, z: number, heading: number, tall = CAR_HEIGHT): CssRect {
    const forward = { x: Math.sin(heading), z: Math.cos(heading) };
    const left = { x: forward.z, z: -forward.x };
    let boxLeft = Infinity;
    let boxTop = Infinity;
    let boxRight = -Infinity;
    let boxBottom = -Infinity;
    for (const dx of [-CAR_SIZE.width / 2, CAR_SIZE.width / 2]) {
      for (const y of [0, tall]) {
        for (const dz of [-CAR_SIZE.length / 2, CAR_SIZE.length / 2]) {
          const corner = share({
            x: x + dx * left.x + dz * forward.x,
            y,
            z: z + dx * left.z + dz * forward.z,
          });
          boxLeft = Math.min(boxLeft, corner.x);
          boxRight = Math.max(boxRight, corner.x);
          boxTop = Math.min(boxTop, corner.y);
          boxBottom = Math.max(boxBottom, corner.y);
        }
      }
    }
    return { left: boxLeft, top: boxTop, right: boxRight, bottom: boxBottom };
  }

  /**
   * The car's shadow on screen as last drawn: degrees from straight down toward the right, from
   * the car's foot to a point 1 m along the shadow on the ground. The near point keeps the
   * projection in front of the camera even when the sun is a sliver and the shadow's tip lies
   * kilometres away behind it (spec 004 contract). 0 when the shadows are off.
   */
  function shadowDirectionDeg(): number {
    if (drawnSky.shadows.visibility <= 0) return 0;
    const ground = Math.hypot(keyDirection.x, keyDirection.z);
    if (ground === 0) return 0;
    const foot = share({ x: carAt.x, y: 0, z: carAt.z });
    const along = share({
      x: carAt.x - keyDirection.x / ground,
      y: 0,
      z: carAt.z - keyDirection.z / ground,
    });
    return Math.atan2((along.x - foot.x) * width, (along.y - foot.y) * height) / DEG;
  }

  function sky(): SkySnapshot {
    const { colors, light: lights, shadows } = drawnSky;
    const front = backdrop.front();
    const finite = (value: number): number | null => (Number.isFinite(value) ? value : null);
    return {
      closed: closedNow,
      front: {
        phase: front.phase,
        shown: front.shown,
        drift: front.drift,
        layers: front.layers.map((layer) => ({
          name: layer.name,
          top: finite(layer.top),
          offset: layer.offset,
          opacity: layer.opacity,
          color: rgb(layer.color),
        })),
        firstTop: finite(front.firstTop()),
        ridgeTop: front.ridgeTop,
      },
      sun: {
        ...bodySnapshot(drawnSky.sun, layout?.sun),
        strength: front.sunStrength,
        covered: front.sunCovered,
      },
      moon: bodySnapshot(drawnSky.moon, layout?.moon),
      stars: drawnSky.stars,
      colors: {
        top: rgb(colors.top),
        horizon: rgb(colors.horizon),
        mountains: rgb(colors.mountains),
      },
      light: {
        // As drawn: darkened by the night (spec 008 contract).
        key: {
          source: lights.key.source,
          color: rgb(lights.key.color),
          strength: lights.key.strength * darkening(),
        },
        sky: { color: rgb(lights.sky.color), strength: lights.sky.strength * darkening() },
        level: sceneLevel,
      },
      shadows: {
        visibility: shadows.visibility,
        directionDeg: shadowDirectionDeg(),
        length: shadows.length,
      },
    };
  }

  /** The share of spec 004's light the night leaves to the key and sky lights. */
  function darkening(): number {
    const level0 = drawnSky.light.level;
    return level0 > 0 ? sceneLevel / level0 : 1;
  }

  function cameraValues(): CameraSnapshot & { horizonShare: number } {
    return {
      horizonShare: frame.horizonShare,
      tiltDeg: frame.tiltDeg,
      rotationDeg: frame.rotationDeg,
      distance: frame.distance,
      fovDeg: frame.fovDeg,
      bendRadius: frame.bendRadius,
    };
  }

  function info(): { viewport: ViewportSnapshot; renderer: RendererSnapshot } {
    const memory = renderer.info.memory;
    let lights = 0;
    scene.traverse((object) => {
      if ((object as { isLight?: boolean }).isLight) lights += 1;
    });
    return {
      viewport: {
        width,
        height,
        pixelRatio: renderer.getPixelRatio(),
        pixelRatioCap: PIXEL_RATIO_CAP,
      },
      renderer: {
        geometries: memory.geometries,
        textures: memory.textures,
        lights,
        drawCalls: renderer.info.render.calls,
        programs: renderer.info.programs?.length ?? 0,
      },
    };
  }

  /**
   * The on-screen box (CSS px) of a box standing at (x, z) around the anchor, turned by `yaw`,
   * `length` along and `across` wide, from `low` to `high` metres up; null when behind the camera.
   */
  function boxRect(
    x: number,
    z: number,
    yaw: number,
    length: number,
    across: number,
    low: number,
    high: number,
  ): CssRect | null {
    const fx = Math.sin(yaw);
    const fz = Math.cos(yaw);
    let left = Infinity;
    let top = Infinity;
    let right = -Infinity;
    let bottom = -Infinity;
    for (const a of [-length / 2, length / 2]) {
      for (const b of [-across / 2, across / 2]) {
        for (const y of [low, high]) {
          const px = x + a * fx + b * fz;
          const pz = z + a * fz - b * fx;
          if (projectShare({ x: px, y, z: pz }, frame, aspect).depth <= 0) return null;
          const corner = share({ x: px, y, z: pz });
          left = Math.min(left, corner.x);
          right = Math.max(right, corner.x);
          top = Math.min(top, corner.y);
          bottom = Math.max(bottom, corner.y);
        }
      }
    }
    return { left: left * width, top: top * height, right: right * width, bottom: bottom * height };
  }

  /** The radar's beam as last drawn (spec 037 contract). */
  function radarBeamView(): PoliceView['radarBeam'] {
    if (!beamDrawn.shown) {
      return {
        shown: false,
        colour: null,
        rect: null,
        steady: false,
        strength: 0,
        veil: 0,
        ahead: null,
      };
    }
    const sin = Math.sin(beamDrawn.yaw);
    const cos = Math.cos(beamDrawn.yaw);
    // The trap's frame to the world: x across (toward (cos, −sin)), z along (toward (sin, cos)).
    const world = (x: number, z: number): Vec3 => ({
      x: beamDrawn.x + x * cos + z * sin,
      y: 0,
      z: beamDrawn.z - x * sin + z * cos,
    });
    const half = BEAM_FAR_WIDTH / 2;
    const corners = [
      world(BEAM_APEX.x, BEAM_APEX.z),
      world(FAN_FAR.x, FAN_FAR.z - half),
      world(FAN_FAR.x, FAN_FAR.z + half),
    ];
    let left = Infinity;
    let top = Infinity;
    let right = -Infinity;
    let bottom = -Infinity;
    let rect: CssRect | null = null;
    if (corners.every((c) => projectShare(c, frame, aspect).depth > 0)) {
      for (const corner of corners) {
        const p = share(corner);
        left = Math.min(left, p.x * width);
        right = Math.max(right, p.x * width);
        top = Math.min(top, p.y * height);
        bottom = Math.max(bottom, p.y * height);
      }
      // Clipped to the screen below the horizon line: what of it can be seen.
      top = Math.max(top, horizonY());
      left = Math.max(0, left);
      right = Math.min(width, right);
      bottom = Math.min(height, bottom);
      if (right > left && bottom > top) rect = { left, top, right, bottom };
    }
    const far = world(FAN_FAR.x, FAN_FAR.z);
    return {
      shown: true,
      colour: beamDrawn.over ? 'red' : 'green',
      rect,
      steady: beamDrawn.steady,
      strength: beamDrawn.strength,
      veil: beamVeil(Math.hypot(far.x - carAt.x, far.z - carAt.z), fogNow.amount),
      ahead: beamDrawn.ahead,
    };
  }

  /** The canisters' looks as last drawn (spec 034 contract). */
  function canisterLooks(): CanisterLookSnapshot[] {
    const heading = uniforms.uBendHeading.value;
    const beamYaw = Math.atan2(heading.x, heading.y);
    return canisters.drawn().map((c) => ({
      id: c.id,
      scale: CANISTER_SCALE,
      float: FLOAT_HEIGHT,
      angle: c.look.angle,
      beamStrength: c.look.beamStrength,
      beamVeil: beamVeil(Math.hypot(c.x - carAt.x, c.z - carAt.z), fogNow.amount),
      dimmed: c.look.dimmed,
      bodyRect: boxRect(
        c.x,
        c.z,
        c.look.angle,
        CANISTER_WIDTH,
        CANISTER_WIDTH,
        FLOAT_HEIGHT,
        FLOAT_HEIGHT + CANISTER_HEIGHT,
      ),
      beamRect: boxRect(c.x, c.z, beamYaw, 0, BEAM_WIDTH, 0, BEAM_HEIGHT),
    }));
  }

  /** The police as last drawn (spec 026 contract). */
  function policeView(): PoliceView {
    const drawn = vehicles.police();
    const rectOf = (p: PlacedVehicle | null): CssRect | null =>
      p && boxRect(p.x, p.z, p.yaw, p.length, p.width, 0, p.height);
    const flashingIds = vehicles
      .drawnVehicles()
      .filter((v) => v.lightBar === 'red' || v.lightBar === 'blue')
      .map((v) => v.id);
    if (drawn.trap && (drawn.trap.lightBar === 'red' || drawn.trap.lightBar === 'blue')) {
      flashingIds.push(policeDraw?.trap?.id ?? 0);
    }
    const pursuer = carShown ? pose.pursuer : null;
    if (drawn.pursuer && drawn.pursuer.lightBar !== 'dark' && pursuer) flashingIds.push(pursuer.id);
    let sign: PoliceView['sign'] = null;
    if (signDrawn.shown) {
      const { x, z, yaw } = signDrawn;
      const whole = boxRect(x, z, yaw, TRAP_SIGN.along, TRAP_SIGN.across, 0, TRAP_SIGN.height);
      const faceRect = boxRect(
        x,
        z,
        yaw,
        TRAP_SIGN.along,
        2 * SIGN_FACE.radius,
        SIGN_FACE.y - SIGN_FACE.radius,
        SIGN_FACE.y + SIGN_FACE.radius,
      );
      const plateRect = boxRect(
        x,
        z,
        yaw,
        TRAP_SIGN.along,
        SIGN_PLATE.width,
        SIGN_PLATE.bottom,
        SIGN_PLATE.top,
      );
      if (whole && faceRect && plateRect) {
        const fog = fogFactor(Math.hypot(signDrawn.ahead, signDrawn.across), fogNow);
        sign = { rect: whole, face: faceRect, plate: plateRect, ahead: signDrawn.ahead, fog };
      }
    }
    const officer: PoliceView['officer'] = officerDrawn.shown
      ? {
          roadDay: officerDrawn.roadDay,
          place: officerDrawn.place,
          offset: OFFICER_OFFSET,
          drawnOffset: officerDrawn.offset,
          pose: officerDrawn.pose,
          everOverlapped: officerDrawn.everOverlapped,
          rect: boxRect(
            officerDrawn.x,
            officerDrawn.z,
            officerDrawn.yaw,
            0.8,
            0.8,
            officerDrawn.rise,
            officerDrawn.rise + OFFICER_HEIGHT,
          ),
          fog: fogFactor(Math.hypot(officerDrawn.ahead, officerDrawn.across), fogNow),
        }
      : null;
    return {
      pursuer: {
        shown: drawn.pursuer !== null,
        id: drawn.pursuer && pursuer ? pursuer.id : null,
        stage: drawn.pursuer && pursuer ? pursuer.stage : null,
        place: pursuer?.place ?? 0,
        offset: pursuer?.offset ?? 0,
        speed: pursuer?.speed ?? 0,
        lean: pursuer?.lean ?? 0,
        gap: drawn.pursuer ? pursuerShownGap : 0,
        rect: rectOf(drawn.pursuer),
      },
      flashing: flashingIds,
      trapCar: { shown: drawn.trap !== null, rect: rectOf(drawn.trap) },
      sign,
      officer,
      stretchMark: {
        shown: markDrawn.shown,
        roadDay: markDrawn.shown ? markDrawn.roadDay : null,
        place: markDrawn.shown ? markDrawn.place : null,
        ahead: markDrawn.shown ? markDrawn.ahead : null,
        rect: markDrawn.shown
          ? boxRect(
              markDrawn.x,
              markDrawn.z,
              markDrawn.yaw,
              STRETCH_MARK.along,
              STRETCH_MARK.across,
              STRETCH_MARK.top - STRETCH_MARK.thick,
              STRETCH_MARK.top,
            )
          : null,
      },
      radarBeam: radarBeamView(),
      flash: {
        count: flashState.count,
        opacity: flashState.opacity,
        rect: flashState.rect && { ...flashState.rect },
        screenShare: flashState.screenShare,
      },
    };
  }

  resize();
  models.load([chosenCar]);

  return {
    draw,
    police: policeView,
    fitPursuer,
    carRect,
    closeStreak() {
      const { ax, az, bx, bz } = streakEnds;
      const road = STREAK_STRIPS[0]!;
      return {
        shown: streakDrawn.shown,
        opacity: streakDrawn.opacity,
        rect: streakDrawn.shown
          ? boxRect(
              (ax + bx) / 2,
              (az + bz) / 2,
              Math.atan2(bx - ax, bz - az),
              Math.max(Math.hypot(bx - ax, bz - az), 0.01),
              road.width,
              road.y,
              road.y,
            )
          : null,
      };
    },
    redraw: () => draw(pose),
    setDayOffset(ticks) {
      dayOffset = ticks;
    },
    sky,
    skyDiscs: () => layout,
    skyFog: () => fogNow.amount,
    // At the race's normal frame, so a layout made from it stays put while Play's camera move runs
    // over a race that already ticks (spec 049 research R7).
    skyDiscsAt: (tick) => ({
      layout: backdropLayout(
        roadBandsFrame(aspect).horizonShare,
        aspect,
        skyAt(((skyTick(tick, skyHold) + dayOffset) % DAY_TICKS) / TICKS_PER_SECOND),
      ),
      fog: weatherLookAt(weather, tick).fog.amount,
    }),
    setPhotoTarget(target) {
      photoTarget = target;
    },
    photosTaken: () => photosTaken,
    roadAheadBands: () => {
      if (roadBandsStale) {
        roadBands = measureRoadBands();
        roadBandsStale = false;
      }
      return roadBands;
    },
    setPath(next) {
      path = next;
    },
    setFrame(next) {
      frameChoice = next;
      applyFrame();
    },
    copyTo(target) {
      render();
      target.drawImage(canvas, 0, 0, target.canvas.width, target.canvas.height);
    },
    resize,
    setCar(id) {
      chosenCar = id;
      models.load([id]);
      showCar();
    },
    loadCars: (ids) => models.load(ids),
    drawnCar: () =>
      loadedCar && drawnCar
        ? {
            id: drawnCar,
            model: loadedCar.file,
            box: { ...loadedCar.sides },
            height: loadedCar.height,
          }
        : null,
    loadedCars: () => models.loaded(),
    ghostCars: () => ghosts.cars(),
    ghostFlames: () => ghosts.flames(),
    isReady: () => ready,
    camera: cameraValues,
    view,
    info,
    landscape: landscapeView,
    places: placesView,
    lively: livelyView,
    dust: () => ({ active: dustTrail.puffs() > 0, puffs: dustTrail.puffs() }),
    trail: () => ({ ...dustTrail.trail() }),
    setTraffic(plan) {
      if (plan !== traffic) {
        flashState.count = 0;
        flashState.lastTick = -1;
        flashState.screenShare = 0;
      }
      traffic = plan;
    },
    setFlashAvoid(board) {
      flashAvoid = board;
    },
    drawnVehicles: nightVehicles,
    night,
    setReduced,
    canisters: () => canisters.drawn().map((c) => c.id),
    canisterLooks,
    nitro: () => ({
      flames: carFlames.size(),
      fovDeg: frame.fovDeg,
      widen,
      speed: carShown && frameChoice === 'race' ? carLively.speed : 0,
      distance: pose.distance,
    }),
    effects,
    setWeather(plan) {
      weather = plan;
    },
    setSkyHold(ticks) {
      skyHold = ticks;
    },
    snow,
    bands,
    fog,
    setGhosts(list) {
      ghostList = list;
    },
    setCarShown(on) {
      carShown = on;
      if (car) car.visible = on;
    },
    ghostLabels() {
      return ghosts.places().map((place) => {
        if (place === null) return null;
        const at = share({ x: place.x, y: CAR_HEIGHT + 0.6, z: place.z });
        return { x: at.x * width, y: at.y * height };
      });
    },
  };
}

function bodySnapshot(body: SkyBody, place: DiscPlace | undefined): BodySnapshot {
  return {
    elevationDeg: body.elevationDeg,
    centre: { x: place?.x ?? 0, y: place?.y ?? 0 },
    radius: place?.radius ?? 0,
    radiusX: place?.radiusX ?? 0,
  };
}

function rgb(color: Rgb): { r: number; g: number; b: number } {
  return { r: color.r, g: color.g, b: color.b };
}
