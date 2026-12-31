import type { CarId } from '../assets/cars';
import type { EngineKey } from '../assets/manifest';
import type { Language } from '../ui/text';
import type { BandsView } from '../render/speed-bands';

/** The road, the car and the scenery as the game rules hold them. */
export interface CoreSnapshot {
  readonly road: {
    readonly laneCount: number;
    readonly laneWidth: number;
    readonly shoulderWidth: number;
    readonly barrierOffset: number;
  };
  /**
   * The moving car: x is its offset from the centre line (positive to the left), z its distance
   * along the road, lane the lane its centre is in (0 left, 1 middle, 2 right; the nearest lane
   * when on the shoulder).
   */
  readonly car: {
    readonly lane: number;
    readonly x: number;
    readonly z: number;
    readonly width: number;
    readonly length: number;
  };
  /** Trees and rocks drawn now. */
  readonly sceneryCount: number;
}

/** A curve of the road: the side it bends to, where it starts and its length along the road. */
export interface CurveSnapshot {
  readonly side: 'left' | 'right';
  readonly start: number;
  readonly length: number;
}

/** The race as the game rules hold it; never depends on the viewport. Speeds in metres per second. */
export interface RaceSnapshot {
  readonly tick: number;
  /** The rules' place at the car (spec 042); never `?place=`. */
  readonly place: RacePlaceSnapshot;
  /** 60. */
  readonly ticksPerSecond: number;
  readonly paused: boolean;
  /** The player's pause, independent of `paused`, the debug one (spec 017 FR-008). */
  readonly playerPaused: boolean;
  readonly car: {
    readonly speed: number;
    /** 40. */
    readonly topSpeed: number;
    /** Metres along the road from the start. */
    readonly distance: number;
    /** Metres from the centre line, positive to the left. */
    readonly offset: number;
    readonly surface: 'road' | 'shoulder' | 'barrier';
    /** Car heading minus road heading at the car, positive to the left. */
    readonly angleToRoadDeg: number;
    /** 5.25: |offset| beyond it is the shoulder. */
    readonly roadEdge: number;
    /** 7.025: |offset| at the barrier (barrierOffset − width / 2). */
    readonly barrierContact: number;
    /** False while the crash's 0.5 s without control runs (spec 005). */
    readonly control: boolean;
    /** True while a contact would cost nothing (1 s from a crash). */
    readonly protected: boolean;
  };
  /** The last input command; steer > 0 is right. */
  readonly input: {
    readonly steer: number;
    readonly steerMax: number;
    readonly brake: boolean;
    /** A nitro press on the last tick (spec 033). */
    readonly nitro: boolean;
    /** A steering, brake or nitro control held on the last tick, as the adapters gave it (spec 047). */
    readonly held: boolean;
  };
  /**
   * The idle count and the mark of an online race (spec 047's contract): the race the page drives,
   * or the followed player's while watching; null in every other race.
   */
  readonly idle: null | {
    readonly count: number;
    readonly ever: boolean;
    readonly driven: boolean;
    readonly mark: { readonly day: number; readonly distance: number };
    readonly warnAt: number;
    readonly outAt: number;
  };
  readonly road: {
    /** The road at the car. */
    readonly at: 'straight' | 'left' | 'right';
    /** Road heading at the car, positive to the left. */
    readonly headingDeg: number;
    /** 7. */
    readonly maxHeadingDeg: number;
    /** Curves starting in the first 2000 m. */
    readonly curves: readonly CurveSnapshot[];
  };
  /** Spec 005 (`specs/005-traffic-overtakes/contracts/debug-api.md`). */
  readonly traffic: {
    /** Lane speeds of this race, [left, middle, right]. */
    readonly laneSpeeds: readonly [number, number, number];
    /** Vehicles whose centres lie from 40 m behind to 120 m ahead of the car's centre, by place. */
    readonly vehicles: readonly VehicleSnapshot[];
    /**
     * Spec 025: the lane changes of the current and the next 30 s window whose signal has not
     * started yet, of the vehicles from 40 m behind to 400 m ahead of the car, by start.
     */
    readonly upcoming: readonly UpcomingChangeSnapshot[];
  };
  readonly overtakes: {
    readonly count: number;
    readonly passes: number;
    readonly passedBy: number;
  };
  /** The weather as the rules hold it at `tick` (spec 009); null for a race with no weather. */
  readonly weather: null | {
    readonly now: 'none' | 'snow' | 'fog';
    /** The snow's cover at the car, 0 to 1: what the handling follows (spec 018). */
    readonly cover: number;
    /** The current day's stretches, in seconds of the day and in race ticks (end excluded). */
    readonly snow: StretchSnapshot;
    readonly fog: StretchSnapshot;
    /** The next stretch to start after `tick`: this day's, else the next day's snow. */
    readonly next: {
      readonly kind: 'snow' | 'fog';
      readonly startTick: number;
      readonly ticksUntil: number;
      readonly secondsUntil: number;
    };
    /** Spec 053: the closed share at `tick` and the day's four moments of the sky. */
    readonly sky: {
      readonly share: number;
      readonly closeStart: SkyMomentSnapshot;
      readonly closed: SkyMomentSnapshot;
      readonly openStart: SkyMomentSnapshot;
      readonly open: SkyMomentSnapshot;
    };
    readonly handling: {
      /** 1 − 0.5 × cover. */
      readonly steerShare: number;
      /** Always `turn` since spec 048 (a dry road turns back at 45°/s too). */
      readonly release: 'turn';
      /** The release's rate: 45 on a dry road, the lower of 45 and 16 ÷ cover in the snow (spec 048 FR-008). */
      readonly turnDegPerSecond: number;
      /** A release turn is under way. */
      readonly sliding: boolean;
    };
  };
  /** The last crash of the race, or null. */
  readonly crash: null | {
    readonly tick: number;
    readonly speedBefore: number;
    readonly speedAfter: number;
    readonly vehicleId: number;
    readonly controlUntil: number;
    readonly protectedUntil: number;
  };
  /** The day and its target (spec 007); null for a race with no target. */
  readonly day: null | {
    readonly number: number;
    readonly target: number;
    readonly left: number;
    readonly met: boolean;
    /** Day 1's target in use: 60, or `?target`'s n. */
    readonly firstTarget: number;
    /** Spec 041: the overtakes beyond the target today (0 until met). */
    readonly surplus: number;
    /** Spec 041: the surplus carried into this day at its sunrise. */
    readonly carried: number;
  };
  /** The race day's row of the harder days' table (spec 011 FR-001); null with no target. */
  readonly difficulty: null | {
    readonly day: number;
    readonly target: number;
    readonly density: number;
    readonly straight: readonly [number, number];
    readonly curve: readonly [number, number];
    readonly sharpestRadius: number;
  };
  /** The day whose road the car is on (spec 011 FR-002). */
  readonly roadDay: number;
  /** The curves that start within 2000 m ahead of the car (spec 011 FR-007). */
  readonly curvesAhead: readonly (CurveSnapshot & { readonly sharpestRadius: number })[];
  /** The police pursuit and the speed traps (spec 026). */
  readonly police: PoliceRaceSnapshot;
  /** The nitro (spec 033): null on the title drive. */
  readonly nitro: null | {
    readonly count: number;
    readonly active: boolean;
    readonly ticksLeft: number;
    readonly start: number | null;
    readonly end: number | null;
    readonly lastTaken: number | null;
  };
  /** The close passes (spec 039 contract): null on the title drive. */
  readonly close: null | {
    readonly marks: number;
    readonly open: readonly {
      readonly id: number;
      readonly gap: number;
      readonly touched: boolean;
    }[];
    readonly last: null | {
      readonly tick: number;
      readonly vehicleId: number;
      readonly side: 'left' | 'right';
      readonly lit: number;
    };
    readonly passes: number;
    readonly nitros: number;
    /** The chain running now (spec 052): length 0 and last null with no chain. */
    readonly chain: { readonly length: number; readonly last: number | null };
    /** The last chain that ended (spec 052). */
    readonly ended: null | {
      readonly length: number;
      readonly tick: number;
      readonly by: 'time' | 'crash';
    };
  };
  /** The canisters from 20 m behind the car to 300 m ahead (spec 033); empty on the title drive. */
  readonly canisters: readonly {
    readonly id: number;
    readonly place: number;
    readonly lane: number;
    readonly offset: number;
    readonly gap: number;
    readonly taken: boolean;
  }[];
  readonly status: 'running' | 'ended';
  /** Null while running. */
  readonly result: null | {
    readonly days: number;
    /** Metres. */
    readonly distance: number;
    readonly overtakes: number;
    readonly endTick: number;
    /** How the race ended (spec 026): at a sunrise, or busted by the police. */
    readonly reason: 'sunrise' | 'busted' | 'stopped';
  };
}

/** A weather stretch of the current day (spec 009). */
export interface StretchSnapshot {
  readonly startSecond: number;
  readonly endSecond: number;
  readonly startTick: number;
  readonly endTick: number;
}

export interface VehicleSnapshot {
  readonly id: number;
  readonly kind: 'car' | 'van' | 'truck';
  /** 0 left, 1 middle, 2 right. */
  readonly lane: 0 | 1 | 2;
  /** Centre's road distance. */
  readonly place: number;
  /** Metres between the footprints along the road (≥ 0), 0 when alongside. */
  readonly gap: number;
  readonly speed: number;
  readonly length: number;
  readonly width: number;
  readonly relation: 'ahead' | 'alongside' | 'behind';
  /** Spec 025: metres from the centre line to its centre, positive to the left. */
  readonly offset: number;
  /** Spec 025: its lane change now, or null. */
  readonly change: ChangeSnapshot | null;
  /** Spec 027 FR-003: the role the rules give it. */
  readonly role: 'ambulance' | 'fireTruck' | 'police' | null;
  /** Spec 039: metres across between the car's and the vehicle's facing sides (negative overlapping). */
  readonly sideGap: number;
}

/** A vehicle's lane change at the snapshot's tick (`specs/025-lane-change-signals/contracts/debug-api.md`). */
export interface ChangeSnapshot {
  readonly from: 0 | 1 | 2;
  readonly to: 0 | 1 | 2;
  readonly start: number;
  readonly phase: 'easing' | 'signal' | 'move' | 'ride' | 'signalBack' | 'moveBack' | 'easingBack';
  readonly signal: 'left' | 'right' | null;
  readonly lit: boolean;
  readonly signalStart: number | null;
}

/** A lane change about to start (spec 025). */
export interface UpcomingChangeSnapshot {
  readonly id: number;
  readonly from: 0 | 1 | 2;
  readonly to: 0 | 1 | 2;
  readonly start: number;
  /** `start + 420`: the first tick of its signal. */
  readonly signalAt: number;
}

/** The scoreboard as last laid out (spec 005, spec 007). */
export interface ScoreboardSnapshot {
  readonly rect: CssRect;
  /** 'Overtakes left'; 'Target met' on a met day of the own race; '' on a watched met day. */
  readonly label: string;
  /** The overtakes left (the count-down's number), '+{surplus}' on an own met day, or 'Target met'. */
  readonly text: string;
  /** Spec 041: the lines beside the number ("for", "tomorrow"), or null. */
  readonly beside: readonly [string, string] | null;
  /** Spec 041: "− {n}" during the sunrise count-down, else ''. */
  readonly discount: string;
  /** Spec 041: the sunrise count-down, or null. */
  readonly countdown: null | {
    readonly shown: true;
    readonly ticksLeft: number;
    readonly from: number;
    readonly to: number;
  };
  readonly day: string;
  readonly speed: string;
  readonly distance: string;
  /** The bar's filled share of the day. */
  readonly progress: number;
  readonly numberPx: number;
  readonly labelPx: number;
  readonly valuePx: number;
  /** Where the layout put it: under the car's sweep or in the bottom-left or bottom-right corner. */
  readonly place: 'under' | 'left' | 'right' | null;
  /** The nitro tanks' accessible text as drawn (spec 035 FR-005): '' while hidden. */
  readonly nitro: string;
  /** The nitro tanks as drawn (spec 035 contract), or null while hidden. */
  readonly tanks: null | {
    readonly count: number;
    readonly inUse: boolean;
    readonly share: number;
    readonly full: boolean;
    readonly tanks: number;
    readonly fills: readonly number[];
    /** "FULL" / "CHEIO" as drawn, '' while hidden. */
    readonly label: string;
    readonly highlight: 'blinking' | 'still' | 'none';
    readonly blinkOff: boolean;
    readonly rect: CssRect;
  };
  /** The close-pass marks as drawn (spec 039 contract), or null while hidden or watching. */
  readonly marks: null | {
    readonly shown: boolean;
    readonly lit: number;
    readonly pop: number;
    readonly emptying: number;
    readonly rect: CssRect;
    readonly slot: CssRect;
  };
}

/** A vehicle of the last frame, with its model and drawn footprint (spec 005) and its night (spec 008). */
/** The police of the race (spec 026 contract). */
export interface PoliceRaceSnapshot {
  /** The latest pursuit, kept after its end, or null. */
  readonly pursuit: null | {
    /** The hit police car's id (a trap car's id is 2²⁶ + its road day). */
    readonly vehicleId: number;
    readonly start: number;
    /** start + 900. */
    readonly end: number;
    /** Ticks left while under way, else 0. */
    readonly ticksLeft: number;
    /** start ≤ tick < end and the race not busted by it. */
    readonly underWay: boolean;
  };
  /** The next trap ahead of the car's centre (null on a race with no traffic). */
  readonly nextTrap: null | {
    readonly roadDay: number;
    readonly place: number;
    readonly signPlace: number;
    /** place − the car's distance. */
    readonly ahead: number;
    readonly limit: number;
  };
  readonly fines: number;
  readonly lastFine: null | {
    readonly tick: number;
    readonly roadDay: number;
    readonly added: number;
    /** The stretch's highest reading of the speedometer (spec 036 FR-001). */
    readonly shown: number;
  };
  /** The ids of every vehicle whose crash started a pursuit, in order (spec 028 FR-001). */
  readonly outOfRace: readonly number[];
  /** The latest trap passed, fined or not (spec 031 FR-005). */
  readonly lastPass: null | {
    readonly tick: number;
    readonly roadDay: number;
    /** The line tick's reading. */
    readonly shown: number;
    /** The stretch's highest reading (spec 036 FR-004). */
    readonly top: number;
    /** The nitros the line added, 0 or 1. */
    readonly reward: number;
  };
  /** The controlled stretch under way (spec 036 FR-008), or null. */
  readonly stretch: null | {
    readonly roadDay: number;
    /** Its start place: the trap's place − 100 m. */
    readonly start: number;
    readonly top: number;
    /** top > 120. */
    readonly over: boolean;
    /** The trap's place − the car's distance. */
    readonly toLine: number;
  };
  /** The road day of the officer who busted the car, else null (spec 031 FR-006). */
  readonly officerHit: number | null;
  /** The next trap's officer as the rules place it (spec 031 FR-003); null with no traffic. */
  readonly nextOfficer: null | {
    readonly roadDay: number;
    readonly place: number;
    readonly offset: number;
    readonly along: number;
    readonly across: number;
    /** place − the car's distance. */
    readonly ahead: number;
  };
}

/** A rectangle in CSS px. */
export interface PoliceRect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** The police as drawn (spec 026 contract). */
export interface PoliceSnapshot {
  readonly pursuer: {
    readonly shown: boolean;
    /** The hit vehicle's id, or null when not shown (spec 028). */
    readonly id: number | null;
    readonly stage: 'start' | 'chase' | 'leaving' | 'arrest' | null;
    /** At the drawn race tick, metres along and across the road. */
    readonly place: number;
    readonly offset: number;
    /** m/s. */
    readonly speed: number;
    /** Degrees, positive toward its left. */
    readonly lean: number;
    /** The car's centre minus the pursuer's, metres. */
    readonly gap: number;
    readonly rect: PoliceRect | null;
  };
  /** Ids of the drawn vehicles whose light bar flashes now: the pursuer's own id (spec 028). */
  readonly flashing: readonly number[];
  readonly trapCar: { readonly shown: boolean; readonly rect: PoliceRect | null };
  /** The speed limit sign (spec 031 FR-001): drawn whole and its two labels over its face and plate. */
  readonly sign: {
    readonly shown: boolean;
    /** Metres from the car's centre to the sign, along the road. */
    readonly ahead: number | null;
    readonly rect: PoliceRect | null;
    /** True when the whole sign as drawn lies below the horizon line and on screen. */
    readonly belowHorizon: boolean;
    readonly limit: { readonly text: string; readonly px: number };
    readonly plate: { readonly text: string; readonly px: number };
    /** The labels' text against their face, as drawn. */
    readonly contrast: number;
    /** The labels' opacity: 1, less in fog, never below 0.5. */
    readonly opacity: number;
  };
  /** The trap's officer as drawn (spec 031 FR-003, FR-007), or null when none is near. */
  readonly officer: null | {
    readonly roadDay: number;
    readonly place: number;
    readonly offset: number;
    readonly footprint: { readonly along: number; readonly across: number };
    readonly shown: boolean;
    readonly pose: 'standing' | 'leaping' | 'clear';
    readonly drawnOffset: number;
    readonly everOverlapped: boolean;
    readonly heightPx: number;
    readonly rect: PoliceRect | null;
  };
  /** The controlled stretch's road mark as drawn (spec 036 FR-007). */
  readonly stretchMark: {
    readonly shown: boolean;
    readonly roadDay: number | null;
    /** Its place along the road: the trap's place − 100 m. */
    readonly place: number | null;
    /** Its place − the drawn car's distance. */
    readonly ahead: number | null;
    /** Its four corners projected; null when parked or off screen. */
    readonly rect: PoliceRect | null;
  };
  /** The camera's flash (spec 031 FR-004). */
  readonly flash: {
    readonly count: number;
    readonly ticksLeft: number;
    readonly rect: PoliceRect | null;
    readonly screenShare: number;
  };
  /** The arrest scene (spec 028 FR-005), or null when none runs or ran on this race. */
  readonly scene: null | {
    /** 0 to `length`, loop ticks after the busting tick. */
    readonly tick: number;
    /** The scene tick the car stops: 120, or up to 240 when it rolls on past the police car (spec 030). */
    readonly stop: number;
    /** The scene's last tick, `stop + 60`: 180 to 300. */
    readonly length: number;
    readonly bustTick: number;
    readonly skipped: boolean;
    /** True once tick `length` was reached or the scene was skipped. */
    readonly over: boolean;
    /** The car as drawn. */
    readonly car: { readonly place: number; readonly offset: number; readonly speed: number };
    /** The camera's aim point along the road, metres. */
    readonly aim: number;
    readonly caption: {
      readonly text: string;
      readonly rect: PoliceRect | null;
      readonly opacity: number;
      readonly px: number;
    };
    /** The scene's pursuer: the trap car after a bust by its officer with no pursuit under way (spec 031). */
    readonly pursuerId: number | null;
    /** Spec 054: the shoulder chosen and the ticks the car held its lane before crossing. */
    readonly plan: {
      readonly wait: number;
      readonly side: 'left' | 'right';
      /** True when that shoulder is not the side of the car's centre at the bust. */
      readonly otherShoulder: boolean;
    };
    /** Spec 054: the vehicles the scene moved, in the order it first moved them. */
    readonly moved: readonly {
      /** The vehicle's id (a trap car's is `TRAP_ID` + its road day). */
      readonly id: number;
      /** Metres ahead (+) or behind (−) its rule place, and off its rule offset, as drawn now. */
      readonly along: number;
      readonly across: number;
      readonly kind: 'pushed' | 'round' | 'follow';
      readonly braking: boolean;
    }[];
  };
}

export interface DrawnVehicleSnapshot {
  readonly id: number;
  readonly kind: 'car' | 'van' | 'truck';
  readonly model: string;
  readonly length: number;
  readonly width: number;
  /** Spec 010: its lane speed, wheels and lean. */
  readonly speed: number;
  readonly wheels: LivelySnapshot['wheels'];
  readonly lean: number;
  readonly lateralAccel: number;
  /** A police car's light bar now (spec 026): its lit half, or dark; null for any other. */
  readonly lightBar: 'red' | 'blue' | 'dark' | null;
  /** Any part of its drawn footprint lies in the beam's sector (30 m, ±30° from the nose). */
  readonly inBeam: boolean;
  /** 'lamps' when the night share is at least 0.5 and it is not in the beam, else 'full'. */
  readonly shown: 'full' | 'lamps';
  /** The tail lights' brightness, = the night share. */
  readonly tailLights: number;
  /** True only while the arrest scene makes it brake (spec 054); no rule slows traffic. */
  readonly brakeLamps: boolean;
  /** Spec 054: its place along the road as drawn, metres (its rule place plus `along` when moved). */
  readonly place: number;
  /** The fog's share over it at its footprint's nearest point to the car's centre, 0..1 (spec 009). */
  readonly fogHidden: number;
  /** Spec 025: its place across the road as drawn, metres (plus `across` when moved, spec 054). */
  readonly offset: number;
  /** Spec 025: its turn signal as drawn, or null. */
  readonly signal: null | {
    readonly side: 'left' | 'right';
    readonly lit: boolean;
    /** The front and the rear lamp on screen, CSS pixels. */
    readonly lamps: readonly CssRect[];
    /** The glow's diameter on screen while lit, CSS pixels; 0 while unlit. */
    readonly glowPx: number;
  };
}

/** The snow as last drawn (`specs/018-gradual-weather/contracts/debug-api.md`). */
export interface SnowSnapshot {
  /** The cover drawn at the car and behind it, 0 to 1. */
  readonly coverAtCar: number;
  /** The cover drawn at 10, 20 and so on to 120 m ahead. */
  readonly coverAhead: readonly number[];
  /** `coverAtCar` is 0.5 or more. */
  readonly whiteAtCar: boolean;
  /** Up to 400, or 200 with Reduce effects. */
  readonly flakes: number;
  /** 1 while any flake is drawn, else 0. */
  readonly flakeOpacity: number;
  /** The cover the mountains follow. */
  readonly mountains: number;
}

/** The fog as last drawn (specs 009 and 018). */
export interface FogSnapshot {
  readonly amount: number;
  /** Metres from the car's centre; null with no fog. */
  readonly clear: number | null;
  readonly hidden: number | null;
  /** The veil at 10, 20 and so on to 120 m ahead. */
  readonly hiddenAhead: readonly number[];
  /** = amount. */
  readonly horizonHidden: number;
}

/** The night as last drawn (`specs/008-night-lights/contracts/debug-api.md`). Light levels in spec 004's unit. */
export interface NightSnapshot {
  readonly share: number;
  readonly headlights: {
    readonly brightness: number;
    readonly reach: number;
    readonly halfAngleDeg: number;
    /** The light level on the road in the beam's middle 10 m and 20 m ahead of the nose. */
    readonly road10: number;
    readonly road20: number;
  };
  /** The scene's light level outside the beam (= `sky.light.level`). */
  readonly sceneLevel: number;
  /** The light level on the player's car's roof, ≥ 0.25. */
  readonly carLevel: number;
  readonly car: {
    readonly tailLights: number;
    readonly headlights: number;
    readonly brakeLights: boolean;
  };
}

/** What Reduce effects changes, as drawn (spec 008). */
export interface EffectsSnapshot {
  readonly reduced: boolean;
  /** The sun's cast shadow is drawn whenever the sun casts one: false only with Reduce effects. */
  readonly castShadows: boolean;
  /** The shadow pass ran in the last frame (never at night). */
  readonly shadowPass: boolean;
  readonly vehicleShadows: boolean;
  /** 160, or 80 with Reduce effects. */
  readonly stars: number;
  readonly lampGlow: boolean;
  /** Spec 025: always true, Reduce effects keeps the turn signals' glow. */
  readonly signalGlow: boolean;
  /** Snowflakes drawn (= `snow.flakes`, spec 009). */
  readonly flakes: number;
  /** Spec 010: the dust, the snow tracks and the landscape's soft shadows are drawn. */
  readonly dust: boolean;
  readonly trails: boolean;
  readonly landscapeShadows: boolean;
}

/** The lively details of one car (`specs/010-scenery-finish/contracts/debug-api.md`). */
export interface LivelySnapshot {
  readonly wheels: { readonly revPerSecond: number; readonly radius: number };
  /** Degrees, positive toward the car's left. */
  readonly lean: number;
  /** m/s², positive toward the left. */
  readonly lateralAccel: number;
  readonly speed: number;
}

export type LandscapeKindSnapshot =
  | 'tree'
  | 'rock'
  | 'sign'
  | 'pole'
  | 'fence'
  | 'building'
  | 'palm'
  | 'umbrella'
  | 'kiosk'
  | 'boat'
  | 'beachHouse'
  | 'ropeFence'
  | 'duneBush'
  | 'saguaro'
  | 'barrelCactus'
  | 'dryBush'
  | 'windPump'
  | 'redRock'
  | 'rockTower'
  | 'adobe'
  | 'wireFence'
  | 'shop'
  | 'flats'
  | 'office'
  | 'square'
  | 'cityTree'
  | 'streetLamp'
  | 'busStop'
  | 'bench'
  | 'hedge';

export type PlaceSnapshotName = 'country' | 'coast' | 'desert' | 'city';

/** The rules' place at the car (spec 042 contract, `race.place`). */
export interface RacePlaceSnapshot {
  readonly now: PlaceSnapshotName;
  readonly from: PlaceSnapshotName;
  readonly to: PlaceSnapshotName;
  readonly share: number;
  readonly slot: number;
  readonly changing: boolean;
  readonly toChange: number;
  readonly ticksToChange: number;
  readonly next: PlaceSnapshotName;
}

/** The places as drawn (spec 042 contract, `places`). */
export interface PlacesSnapshot {
  readonly forced: PlaceSnapshotName | null;
  readonly drawn: PlaceSnapshotName;
  readonly ground: { readonly near: string; readonly far: string; readonly share: number };
  readonly outlines: Readonly<
    Record<
      'mountains' | 'coast' | 'desert' | 'city',
      { readonly share: number; readonly top: number }
    >
  >;
  /** The skyline's towers' and antennas' highest points as drawn, shares of the viewport. */
  readonly cityTowers: number;
  readonly cityAntennas: number;
  readonly starsBehind: boolean;
  readonly shore: { readonly offset: number; readonly onScreen: boolean } | null;
  readonly foamMoving: boolean;
  /** The landscape's windows' glow (0 by day) and the skyline windows' as drawn (fogged). */
  readonly windowsLit: number;
  readonly skylineWindows: number;
  /** The lamp pools drawn and the nearest pool edge's distance from the centre line, metres. */
  readonly lampPools: { readonly count: number; readonly nearest: number | null };
  /** The lighthouse's lamp shows on this frame (dim or swelling), and its strength. */
  readonly lighthouseLit: boolean;
  readonly lighthouse: number;
}

/** The landscape as drawn (spec 010). */
export interface LandscapeSnapshot {
  readonly objects: readonly {
    readonly kind: LandscapeKindSnapshot;
    /** The place it belongs to (spec 042). */
    readonly place: PlaceSnapshotName;
    readonly side: 'left' | 'right';
    readonly model: string;
    readonly ahead: number;
    readonly beyond: number;
    readonly height: number;
    /** What its outline covers: the road ahead, a vehicle, a canister, the radar's sign or officer. */
    readonly covers: 'road' | 'vehicle' | 'canister' | 'sign' | 'officer' | null;
  }[];
  readonly counts: Readonly<Record<LandscapeKindSnapshot, number>>;
  readonly drawn: number;
  readonly capacity: number;
  /** Outlines over the road from the car's line to 40 m ahead, a vehicle, a canister, the sign or officer. */
  readonly overlaps: number;
  /** The highest top above the horizon line, as a share of the viewport height. */
  readonly maxRise: number;
  readonly horizonShare: number;
  readonly shadows: { readonly on: boolean; readonly visibility: number; readonly opacity: number };
}

/** The camera's values; angles in degrees, distances in metres. */
export interface CameraSnapshot {
  readonly tiltDeg: number;
  readonly rotationDeg: number;
  /** Camera to aim point. */
  readonly distance: number;
  /** Vertical field of view. */
  readonly fovDeg: number;
  readonly bendRadius: number;
}

export interface ViewportSnapshot {
  readonly width: number;
  readonly height: number;
  readonly pixelRatio: number;
  readonly pixelRatioCap: number;
}

/** `renderer.info.memory`, the scene's lights and the last frame's draw calls (spec 008). */
export interface RendererSnapshot {
  readonly geometries: number;
  readonly textures: number;
  /** 3: the key, the sky and the beam. */
  readonly lights: number;
  /** The last frame's draw calls: the shadow pass when it runs, the backdrop and the scene. */
  readonly drawCalls: number;
  /** Shader programs compiled (spec 009). */
  readonly programs: number;
}

/**
 * Measured screen positions of the picture last drawn, around the anchor (the road's centre line
 * at the car's distance). Shares are fractions of the viewport
 * in CSS pixels: x from 0 (left) to 1 (right), y from 0 (top) to 1 (bottom).
 */
export interface ViewSnapshot {
  /** Horizon line, from the top. */
  readonly horizonShare: number;
  /** Ground distance along the camera's heading from the anchor to the horizon. */
  readonly horizonDistance: number;
  /** Road distance drawn ahead of the car (118 to 120 on the 2 m grid). */
  readonly roadAhead: number;
  /** The road ahead of the car's nose in screen bands, CSS px (spec 037 plan D11). */
  readonly roadAheadBands?: readonly {
    readonly top: number;
    readonly height: number;
    readonly left: number;
    readonly right: number;
  }[];
  /** Road distance ahead of the car of the farthest scenery item drawn. */
  readonly farthestScenery: number;
  /** y share of the farthest visible point of the road. */
  readonly roadFarShare: number;
  readonly carBox: {
    readonly left: number;
    readonly top: number;
    readonly right: number;
    readonly bottom: number;
  };
  readonly carCentre: { readonly x: number; readonly y: number };
  /** Centre line vs screen vertical, at the car's line. */
  readonly roadAngleDeg: number;
  /** x shares at the car's line. */
  readonly barrierShares: { readonly left: number; readonly right: number };
  readonly sunCentre: { readonly x: number; readonly y: number };
  /** The road visible ahead of the car (FR-006); seconds = metres / top speed. */
  readonly visibleAhead: { readonly metres: number; readonly seconds: number };
  /**
   * CSS px: the union of the car's on-screen boxes from the left to the right barrier contact, at
   * every road heading (±7°) and steering angle (±8°), so it holds on every curve (spec 005).
   */
  readonly carSweep: CssRect;
  /**
   * Screen-y share (0 top, 1 bottom) of the centre line 23 m behind the car, the nose of a vehicle
   * at the traffic draw window's near end; above 1 means below the bottom edge (spec 005).
   */
  readonly trafficNearY: number;
}

/** A rectangle in CSS px. */
/** A drawn nitro canister's look (spec 034 contract). */
export interface CanisterLookSnapshot {
  readonly id: number;
  readonly scale: number;
  /** The body's bottom above the road, m. */
  readonly float: number;
  /** The body's turn, radians. */
  readonly angle: number;
  /** The beam's opacity at its brightest now. */
  readonly beamStrength: number;
  /** The fog's veil of the beam at the canister's place, 0 to 1. */
  readonly beamVeil: number;
  /** Drawn dimmed: no beam, no turn, darker, while the player keeps 2 nitros (spec 035 FR-002). */
  readonly dimmed: boolean;
  readonly bodyRect: CssRect | null;
  readonly beamRect: CssRect | null;
}

export interface CssRect {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

/** The rules' time of day for the drive on screen (`specs/004-living-horizon/contracts/debug-api.md`). */
export interface DaySnapshot {
  /** 0 ≤ share < 1: 0 is the start of the sunrise. */
  readonly share: number;
  /** 0 ≤ seconds < 180. */
  readonly seconds: number;
  readonly phase: 'sunrise' | 'daylight' | 'dusk' | 'night';
  /** 1 for the first day (debug offset included). */
  readonly day: number;
  /** The debug offset in use, as a share of a day (0 without a jump or `?tod`). */
  readonly offsetShare: number;
  /**
   * Spec 053: the menu time drawn, 0 to 12 s (offset excluded), on the title screen and every
   * screen over its drive; null elsewhere.
   */
  readonly menuSeconds: number | null;
}

/** A moment of the day's sky (spec 053): seconds of the day and the race tick on the current day. */
export interface SkyMomentSnapshot {
  readonly seconds: number;
  readonly tick: number;
}

/** A colour, red, green and blue from 0 to 1. */
export interface RgbSnapshot {
  readonly r: number;
  readonly g: number;
  readonly b: number;
}

/** The sun or the moon as drawn. */
export interface BodySnapshot {
  /** Degrees above the horizon; negative below it. */
  readonly elevationDeg: number;
  /** Centre, as viewport shares (free while below the horizon). */
  readonly centre: { readonly x: number; readonly y: number };
  /** Radius as a share of the viewport height, and the same radius as a share of its width. */
  readonly radius: number;
  readonly radiusX: number;
}

/** One layer of spec 053's front of clouds as last drawn. */
export interface FrontLayerSnapshot {
  readonly name: 'far' | 'middle' | 'near';
  /** The outline's mean, in the sky's band (0 the horizon line, 1 the top of the screen); null while hidden. */
  readonly top: number | null;
  /** Sideways, band heights, never above 0. */
  readonly offset: number;
  readonly opacity: number;
  readonly color: RgbSnapshot;
}

/** The sky as last drawn (the interpolated tick; equal to `day` while paused). */
export interface SkySnapshot {
  /** Spec 053: the closed share as drawn, 0 to 1 (0 on the menu and with no weather). */
  readonly closed: number;
  /** Spec 053: the front of clouds as drawn. */
  readonly front: {
    readonly phase: 'none' | 'closing' | 'closed' | 'opening';
    /** The three strips drawn this frame. */
    readonly shown: boolean;
    /** False with Reduce effects. */
    readonly drift: boolean;
    readonly layers: readonly FrontLayerSnapshot[];
    /** The highest point of any layer's outline on screen now, band units; null while hidden. */
    readonly firstTop: number | null;
    /** The highest point of the mountains and the drawn outlines now, band units. */
    readonly ridgeTop: number;
  };
  readonly sun: BodySnapshot & {
    /** Spec 053: the disc's strength as drawn (its opacity): 1 open, 0.4 wholly behind the far layer. */
    readonly strength: number;
    /** Spec 053: the far layer's cover of the disc, 0 to 1. */
    readonly covered: number;
  };
  readonly moon: BodySnapshot;
  /** The stars' visibility, 0..1. */
  readonly stars: number;
  /** At the screen's horizontal middle: the top edge, and just above the horizon line. */
  readonly colors: {
    readonly top: RgbSnapshot;
    readonly horizon: RgbSnapshot;
    readonly mountains: RgbSnapshot;
  };
  readonly light: {
    /** The one directional light: the sun's from 0 to 117 s, the moon's from 117 to 180 s. */
    readonly key: {
      readonly source: 'sun' | 'moon';
      readonly color: RgbSnapshot;
      /** 0..1 of the sun's highest. */
      readonly strength: number;
    };
    /** The sky's (hemisphere) light; strength 0..1 of its daylight value. */
    readonly sky: { readonly color: RgbSnapshot; readonly strength: number };
    /**
     * FR-005's light level: about 1 with the sun at its highest. As drawn, darkened by the night
     * (spec 008): at most 0.08 at full night; the strengths above are darkened the same way.
     */
    readonly level: number;
  };
  readonly shadows: {
    /** 0..1; 0 at night. */
    readonly visibility: number;
    /**
     * On-screen direction of the car's shadow, from its foot to a point 1 m along it on the
     * ground: degrees from straight down, positive toward the right. 0 when not visible.
     */
    readonly directionDeg: number;
    /** Length as a multiple of an upright object's height (cot of the sun's elevation); 0 when not visible. */
    readonly length: number;
  };
}

/** A rectangle in CSS px from the viewport's top left. */
export interface RectSnapshot {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export type ButtonIdSnapshot =
  | 'start'
  | 'play'
  | 'car'
  | 'daily'
  | 'together'
  | 'achievements'
  | 'options'
  | 'language'
  | 'volumeDown'
  | 'volumeUp'
  | 'mute'
  | 'effects'
  | 'fullScreen'
  | 'sides'
  | 'previousCar'
  | 'nextCar'
  | 'back'
  | 'raceAgain'
  | 'share'
  | 'invite'
  | 'rematch'
  | 'open'
  | 'menu'
  | 'resume'
  | 'giveUp';

/** The menu as drawn (`specs/003-start-screen/contracts/debug-api.md`). */
export interface MenuSnapshot {
  /** The buttons drawn now, in their order; [] on the race. */
  readonly buttons: readonly {
    readonly id: ButtonIdSnapshot;
    readonly label: string;
    /** `getBoundingClientRect()`, transforms included. */
    readonly rect: RectSnapshot;
    readonly highlighted: boolean;
    readonly settled: boolean;
  }[];
  readonly logo: RectSnapshot | null;
  readonly reducedMotion: boolean;
  /** Ms since the screen on top opened (menu clock). */
  readonly sinceOpenMs: number;
  /** Spec 053: the car screen's line under the name as drawn; null on other screens. */
  readonly note: null | { readonly text: string; readonly rect: RectSnapshot; readonly px: number };
}

export interface SettingsSnapshot {
  readonly language: Language;
  readonly volume: number;
  readonly muted: boolean;
  /** The touch brake's side (spec 006). */
  readonly brakeSide: 'left' | 'right';
  /** Reduce effects (spec 008). */
  readonly reduceEffects: boolean;
  /** The nickname for online rooms, '' until typed (spec 013). */
  readonly nickname: string;
  /** The saved car (spec 022). */
  readonly car: CarId;
  /** The saved full-screen choice (spec 040). */
  readonly fullScreen: boolean;
}

/** Full screen (`specs/040-full-screen/contracts/debug-api.md`). */
export interface FullScreenSnapshot {
  readonly offer: 'switch' | 'addToHome' | 'none';
  readonly active: boolean;
  readonly saved: boolean;
  readonly restorePending: boolean;
  readonly hiddenSinceEntry: boolean;
  /** The options screen's button as drawn, else null. */
  readonly button: null | {
    readonly label: string;
    readonly rect: RectSnapshot;
    readonly line: boolean;
    readonly linePx: number;
  };
}

/** The player's car (`specs/022-choose-car/contracts/debug-api.md`). */
export interface CarChoiceSnapshot {
  /** The car this page plays with: the saved one, or in a room the one its list gives it. */
  readonly chosen: CarId;
  /** The car on the road as drawn last, or null before the first model has arrived. */
  readonly drawn: null | {
    readonly id: CarId;
    readonly model: string;
    /** How far each side of the drawn box lies from the car's centre, in metres. */
    readonly box: {
      readonly left: number;
      readonly right: number;
      readonly front: number;
      readonly rear: number;
    };
    readonly height: number;
  };
  readonly engine: EngineKey;
  readonly loaded: readonly CarId[];
  /** The name as drawn on 'car'; null elsewhere. */
  readonly screen: null | {
    readonly name: string;
    readonly rect: RectSnapshot;
    readonly fontPx: number;
  };
}

/** Online rooms and ghosts (`specs/013-online-rooms-ghosts/contracts/debug-api.md`). */
export interface OnlineSnapshot {
  readonly connection: 'idle' | 'connecting' | 'open' | 'closed' | 'replaced';
  readonly view: 'nickname' | 'rooms' | 'lobby' | 'message' | 'join' | null;
  readonly message: string | null;
  /** The join view a room's link opens on (`specs/051-invite-rematch/contracts/debug-api.md`). */
  readonly join: null | {
    readonly code: string;
    readonly nickname: string;
    readonly source: 'saved' | 'funny' | 'typed';
    readonly focused: 'join' | 'draw' | 'field' | 'back' | null;
    readonly valid: boolean;
    readonly joinRect: RectSnapshot;
    readonly drawRect: RectSnapshot;
    readonly backRect: RectSnapshot;
  };
  /** This page made its room again `again` times since it entered it (spec 051 FR-003). */
  readonly remade: null | { readonly code: string; readonly again: number };
  /** The room's line in the lobby or on the standings (spec 051 FR-008). */
  readonly line: null | {
    readonly kind: 'alone' | 'waitPlayers' | 'waitHost' | 'joined' | 'count' | 'none';
    readonly text: string;
    readonly rect: RectSnapshot | null;
    /** `joined`: the one player's name; `count`: who asked first. */
    readonly names?: readonly string[];
    /** `joined` with two or more. */
    readonly n?: number;
  };
  /** The rematch count under way (spec 051 FR-005), or null. */
  readonly rematch: null | {
    /** Who asked first, as this page names them. */
    readonly by: string;
    readonly ready: readonly number[];
    readonly secondsLeft: number;
    readonly msLeft: number;
    readonly text: string;
    readonly rect: RectSnapshot | null;
    readonly marks: readonly { readonly number: number; readonly rect: RectSnapshot }[];
  };
  /** The lobby's "Link copied" (or "Not shared") line while it shows. */
  readonly copied: null | { readonly text: string; readonly msLeft: number };
  /** The last check after the page was shown again (spec 051 research R6). */
  readonly check: null | {
    readonly hiddenMs: number;
    readonly looked: 'open' | 'closed';
    readonly renewed: boolean;
    readonly msToRoom: number | null;
  };
  /** The last invite's share (spec 051 FR-002). */
  readonly invite: null | {
    readonly from: 'result' | 'daily' | 'standings' | 'lobby';
    readonly code: string;
    readonly text: string;
    readonly path: 'pending' | 'sheet' | 'cancelled' | 'copied' | 'failed' | 'refused';
    readonly copiedMsLeft: number;
    readonly highlightShare: boolean;
  };
  /** An invite from a result making its room, or null. */
  readonly inviting: null | {
    readonly code: string;
    readonly made: boolean;
    readonly unreachable: boolean;
  };
  readonly room: null | {
    readonly code: string;
    readonly link: string;
    /** Spec 049: no `countdown` phase any more. */
    readonly phase: 'lobby' | 'race';
    readonly host: number | null;
    readonly you: number | null;
    readonly seed: number | null;
    /** Open to everyone (`specs/015-open-rooms-messages/contracts/debug-api.md`, to `list`). */
    readonly open: boolean;
    readonly players: readonly {
      readonly number: number;
      /** As this page shows it: the shown name, or "Driver {n}". */
      readonly nickname: string;
      /** The relay's shown name and the typed nickname (spec 051 FR-007). */
      readonly name: string;
      readonly typed: string;
      readonly color: string;
      readonly host: boolean;
      readonly connected: boolean;
      readonly away: boolean;
      readonly racing: boolean;
      readonly car: CarId;
    }[];
  };
  /** The host's switch in the lobby or on the standings; null when it is not offered. */
  readonly switch: null | { readonly on: boolean; readonly rect: RectSnapshot };
  /** The list of open rooms as drawn; null when it is not on screen. */
  readonly list: null | {
    readonly state: 'connecting' | 'open' | 'failed';
    readonly rooms: readonly {
      readonly code: string;
      readonly players: number;
      readonly full: boolean;
      readonly text: string;
      readonly rect: RectSnapshot;
    }[];
    /** What it says in place of rooms, or why a pick was refused. */
    readonly message: string | null;
  };
  readonly startOffered: boolean;
  readonly raceTick: number | null;
  readonly pageTick: number | null;
  readonly away: boolean;
  readonly ghosts: readonly {
    readonly number: number;
    readonly nickname: string;
    readonly color: string;
    readonly car: CarId;
    /** The car it is drawn with now; null when it is not drawn. */
    readonly drawnCar: CarId | null;
    /** Its nitro flames as drawn, 0 to 1 from its status speed (spec 033 FR-007). */
    readonly flames: number;
    readonly statusTick: number | null;
    readonly statusAgeMs: number | null;
    readonly distance: number;
    readonly offset: number;
    readonly gap: number;
    readonly away: boolean;
    readonly stale: boolean;
    readonly drawn: boolean;
    readonly opacity: number;
    /** How much of it shows, 0 to 1: 0 inside the viewer's own car, 1 clear of it. */
    readonly share: number;
    readonly fogHidden: false;
    readonly label: { readonly x: number; readonly y: number } | null;
    readonly marker: null | {
      readonly side: 'ahead' | 'behind';
      readonly text: string;
      readonly rect: RectSnapshot;
    };
  }[];
  readonly messages: {
    readonly sent: number;
    readonly received: number;
    readonly statusRate: number;
    readonly maxStatusBytes: number;
  };
  /** The room's current or last race, from its table (spec 014's contract, as `standings`). */
  readonly race: null | {
    readonly id: number;
    readonly phase: 'open' | 'closing' | 'finished';
    /** This page took part. */
    readonly raced: boolean;
    readonly entries: readonly {
      readonly number: number;
      readonly nickname: string;
      readonly color: string;
      /** `busted` for a player busted by the police (spec 026); `stopped` and `left` (spec 047). */
      readonly status: 'racing' | 'eliminated' | 'busted' | 'stopped' | 'left' | 'winner';
      /** How their race ended, or null while racing (spec 026, spec 047). */
      readonly endKind: 'out' | 'busted' | 'stopped' | 'won' | 'released' | null;
      /** The mark's day (spec 047), the winner's too; null while racing. */
      readonly day: number | null;
      readonly days: number | null;
      readonly distance: number | null;
      readonly overtakes: number | null;
      /** Told by that player's own page. */
      readonly own: boolean | null;
    }[];
    /** While one player races: the best mark of the players out, or null when all others left. */
    readonly best: null | { readonly n: number; readonly day: number; readonly distance: number };
  };
  /** The standings as drawn; null when not shown. */
  readonly standings: null | {
    readonly heading: string;
    readonly rows: readonly {
      readonly place: number;
      readonly number: number;
      readonly nickname: string;
      readonly color: string;
      readonly days: string;
      readonly distance: string;
      /** "1 overtake", "12 ultrapassagens" (spec 047). */
      readonly overtakes: string;
      /** The drawn reason: "Winner", "Winner · Busted", "Target missed", "Stopped driving", "Left". */
      readonly reason: string;
      readonly kinds: readonly ('winner' | 'busted' | 'missed' | 'stopped' | 'left')[];
      /** The overtakes and the reason under the name. */
      readonly twoLine: boolean;
      /** A cell's text is wider than its box. */
      readonly cut: boolean;
      readonly winner: string;
      /** The row's mark (spec 026, spec 047). */
      readonly mark: 'winner' | 'busted' | 'stopped' | 'left' | '';
      readonly own: boolean;
      readonly rect: RectSnapshot;
    }[];
    /** `below`, `beside` or `two-line` (spec 047 research R9). */
    readonly form: 'below' | 'beside' | 'two-line';
    readonly best: string;
    readonly newBest: string;
    readonly message: string;
    readonly rematchOffered: boolean;
    readonly rect: RectSnapshot;
    readonly textPx: number;
  };
  /** The scoreboard of every player as drawn; [] when not shown. */
  readonly rows: readonly {
    readonly place: number;
    readonly number: number;
    readonly nickname: string;
    readonly color: string;
    /** The overtakes left, or "Out · day 1". */
    readonly text: string;
    readonly own: boolean;
    readonly racing: boolean;
    /** Metres at race tick `tick`, or where the player went out. */
    readonly distance: number;
    readonly tick: number;
    readonly rect: RectSnapshot;
    readonly textPx: number;
  }[];
  /** The watching view, after the notice; null otherwise. */
  readonly watching: null | {
    readonly number: number;
    readonly nickname: string;
    readonly text: string;
    readonly color: string;
    /** The followed car as drawn, at this (fractional) race tick. */
    readonly tick: number;
    readonly distance: number;
    readonly offset: number;
    readonly label: RectSnapshot;
    readonly previous: RectSnapshot;
    readonly next: RectSnapshot;
    readonly menu: RectSnapshot;
  };
  /** The notice of the viewer's own elimination while it shows. */
  readonly notice: null | {
    readonly text: string;
    readonly days: string;
    readonly distance: string;
    readonly newBest: string;
    /** Why the player is out and the tip as drawn (spec 050 FR-006); '' for none. */
    readonly reason: string;
    readonly tip: string;
    /** A tip applies but had no room (the four lowest sizes). */
    readonly tipLeftOut: boolean;
    /** 8 000 with a tip, else 4 000; `msLeft` counts down from it. */
    readonly lengthMs: number;
    readonly msLeft: number;
    readonly rect: RectSnapshot;
  };
  /** The quick messages showing on this page (spec 015's contract, as the two below). */
  readonly said: readonly {
    readonly number: number;
    readonly id: number;
    readonly text: string;
    readonly msLeft: number;
    /** On the lobby's line or the scoreboard's row. */
    readonly line: RectSnapshot | null;
    readonly label: RectSnapshot | null;
    readonly marker: RectSnapshot | null;
  }[];
  /** The messages button, in the lobby or over the race; null when not shown. */
  readonly quickButton: RectSnapshot | null;
  /** The eight messages while open. */
  readonly quickChoice: null | {
    readonly rect: RectSnapshot;
    readonly items: readonly {
      readonly id: number;
      readonly text: string;
      readonly rect: RectSnapshot;
    }[];
  };
}

/** The achievements earned, their notices and their list (spec 021 FR-008). */
export interface AchievementsSnapshot {
  readonly earned: readonly string[];
  /** The races this page counted in its room for "Best of three" (spec 051 FR-008), or null. */
  readonly roomRaces: null | {
    readonly code: string;
    readonly races: number;
    readonly lastId: number;
    /** That race's seed, so a room made again that reuses the race number is told apart. */
    readonly lastSeed: number | null;
  };
  /** The notice as drawn; null when none shows. */
  readonly notice: null | {
    readonly id: string;
    readonly text: string;
    readonly place: 'race' | 'watch' | 'result' | 'standings';
    /** Spec 041: where a race's notice stands (`landscape`, `under` the board, or `sky`), else null. */
    readonly where: 'landscape' | 'under' | 'sky' | null;
    readonly msLeft: number;
    readonly rect: RectSnapshot;
  };
  /** Earned and not shown yet, the one on screen left out. */
  readonly waiting: number;
  /**
   * Spec 027 FR-006: the progress toward `byTheBook`, `emergencyConvoy` and `signalReader` while the
   * player drives a race; null on every other screen.
   */
  readonly progress: null | {
    readonly traps: number;
    readonly roles: readonly ('ambulance' | 'fireTruck' | 'police')[];
    readonly signals: number;
    readonly crashFree: boolean;
    /** Spec 033: `fullSend`'s window, `pureEngine`'s day still open, `turboGetaway`'s pursuit. */
    readonly burst: { readonly start: number; readonly passes: number } | null;
    readonly pureOpen: boolean;
    readonly turbo: number | null;
    /** Spec 036: the nitros added by clean radar stretches toward `goodDeal`. */
    readonly radarNitros: number;
    /** Spec 039: `weavingThrough`'s last ticks, `nervesOfSteel`'s day count and whether it holds. */
    readonly close: {
      readonly weave: readonly number[];
      /** The chain of close passes now, for "Thread the needle" (spec 052). */
      readonly chain: number;
      readonly closeDay: number;
      readonly steady: boolean;
    };
    /** Spec 041: the sunrises in a row that carried overtakes, toward `onARoll`. */
    readonly roll: number;
    /** Spec 042: the places entered in the race, in the order entered, toward `grandTour`. */
    readonly places: readonly PlaceSnapshotName[];
  };
  /** The list as drawn on 'achievements'; null elsewhere. */
  readonly list: null | {
    readonly heading: string;
    readonly count: string;
    readonly earned: number;
    readonly namePx: number;
    readonly conditionPx: number;
    /** The part that scrolls; `scrollMax` is 0 when every row shows. */
    readonly rect: RectSnapshot;
    readonly scrollTop: number;
    readonly scrollMax: number;
    readonly rows: readonly {
      readonly id: string;
      readonly earned: boolean;
      readonly name: string;
      readonly condition: string;
      readonly rect: RectSnapshot;
    }[];
  };
}

/** The touch controls (`specs/006-touch-controls/contracts/debug-api.md`). */
export interface TouchSnapshot {
  /** The page has had its first finger touch. */
  readonly on: boolean;
  readonly side: 'left' | 'right';
  readonly safeArea: {
    readonly top: number;
    readonly right: number;
    readonly bottom: number;
    readonly left: number;
  };
  /** The brake button as drawn while the race is on top with touch on; null otherwise. */
  readonly brake: null | {
    readonly rect: RectSnapshot;
    readonly label: string;
    readonly pressed: boolean;
  };
  /** The pause button as drawn; null without one (`specs/017-pause-race/contracts/debug-api.md`). */
  readonly pause: null | { readonly rect: RectSnapshot; readonly label: string };
  /** The Menu button of an online race; null without one (`specs/023-online-race-menu/contracts/debug-api.md`). */
  readonly menu: null | { readonly rect: RectSnapshot; readonly label: string };
  /** The nitro button above the brake (spec 033); `empty` while no nitro is kept. */
  readonly nitro: null | {
    readonly rect: RectSnapshot;
    readonly label: string;
    readonly pressed: boolean;
    readonly empty: boolean;
  };
  /** The joystick as drawn while a finger holds it; null otherwise. */
  readonly joystick: null | {
    readonly centre: { readonly x: number; readonly y: number };
    readonly knob: { readonly x: number; readonly y: number };
    readonly ringRadius: number;
    readonly knobRadius: number;
    readonly steer: number;
  };
  /** The race camera's horizon line in CSS px, the ring is kept below it. */
  readonly horizonY: number;
}

/** The menu during an online race (spec 023 FR-008). */
export interface RaceMenuSnapshot {
  readonly view: 'menu' | 'question';
  readonly rect: RectSnapshot;
  readonly heading: { readonly text: string; readonly rect: RectSnapshot };
  readonly line: { readonly text: string; readonly rect: RectSnapshot };
  readonly buttons: readonly {
    readonly id: string;
    readonly text: string;
    readonly rect: RectSnapshot;
    readonly highlighted: boolean;
  }[];
  readonly volume: {
    readonly value: number;
    readonly text: string;
    readonly rect: RectSnapshot | null;
  };
  readonly muted: boolean;
  readonly language: Language;
}

export type SoundKeySnapshot = 'sound.theme' | 'sound.highlight' | 'sound.press';

export interface AudioSnapshot {
  readonly context: 'none' | 'suspended' | 'running';
  readonly music: 'off' | 'playing' | 'fading';
  readonly theme: 'not-fetched' | 'loading' | 'ready' | 'missing' | 'failed';
  readonly lastCue: { readonly key: SoundKeySnapshot; readonly hasFile: boolean } | null;
  /** Cues asked for since load. */
  readonly cueCount: number;
  /** The master output measured when the snapshot is read; null with no context (spec 012). */
  readonly output: { readonly rms: number } | null;
  /** The race's sounds; null before the page's first race (`specs/012-race-sounds/contracts/debug-api.md`). */
  readonly race: RaceSoundSnapshot | null;
  /** The engine heard on the car screen, its level after the volume and the mute; else null (spec 022). */
  readonly preview: null | {
    readonly engine: EngineKey;
    readonly seconds: number;
    readonly revs: number;
    readonly gear: number;
    readonly playing: boolean;
    readonly level: number;
  };
  /** The music's share of its own level as last set. */
  readonly musicLevel: number;
}

/** A race sound as set by the game: its level after the volume and the mute, 0 to 1. */
export interface VoiceSnapshot {
  /** The context runs, the race's sounds are on and `level > 0`. */
  readonly playing: boolean;
  readonly level: number;
}

export type RaceSoundKeySnapshot =
  | 'sound.engine'
  | 'sound.wind'
  | 'sound.tyres.asphalt'
  | 'sound.tyres.shoulder'
  | 'sound.tyres.snow'
  | 'sound.barrier'
  | 'sound.crash'
  | 'sound.target'
  | 'sound.dayTurn'
  | 'sound.ambience.sunrise'
  | 'sound.ambience.daylight'
  | 'sound.ambience.dusk'
  | 'sound.ambience.night'
  | 'sound.siren'
  | 'sound.fine'
  | 'sound.canister'
  | 'sound.canisterFull'
  | 'sound.closePass';

/** The race's sounds at the race's last tick (spec 012 FR-008). */
export interface RaceSoundSnapshot {
  readonly on: boolean;
  readonly tick: number;
  /** The revs per minute, the gear (1 to 4) and the load (0 to 1) of `tick` (spec 020 FR-008). */
  readonly engine: VoiceSnapshot & {
    readonly revs: number;
    readonly gear: number;
    readonly load: number;
  };
  /** The wind (spec 052: it no longer swells on a close pass). */
  readonly wind: VoiceSnapshot;
  /** The louder of the two tyre sounds (the snow's when equal), and each of them (spec 018 FR-005). */
  readonly tyres: VoiceSnapshot & {
    readonly kind: 'asphalt' | 'shoulder' | 'snow' | 'none';
    readonly snow: VoiceSnapshot;
    readonly dry: VoiceSnapshot & { readonly kind: 'asphalt' | 'shoulder' | 'none' };
  };
  readonly scrape: VoiceSnapshot;
  readonly ambience: {
    readonly inForce: 'sunrise' | 'daylight' | 'dusk' | 'night';
    readonly sunrise: VoiceSnapshot;
    readonly daylight: VoiceSnapshot;
    readonly dusk: VoiceSnapshot;
    readonly night: VoiceSnapshot;
  };
  /** The police siren (spec 026). */
  readonly siren: VoiceSnapshot;
  /** The nitro's sound (spec 033). */
  readonly nitro: VoiceSnapshot;
  readonly events: {
    readonly crash: number;
    readonly barrier: number;
    readonly target: number;
    readonly dayTurn: number;
    /** Speed trap fines (spec 026). */
    readonly fine: number;
    /** Nitro canisters collected (spec 033). */
    readonly canister: number;
    /** Canisters passed over while both tanks were full (spec 035). */
    readonly canisterFull: number;
    /** Nitros added by a radar's line (spec 036), played with `sound.canister`. */
    readonly radarNitro: number;
    /** Ticks with close passes (spec 039), each played with `sound.closePass` (spec 052). */
    readonly closePass: number;
    /** Nitros added by close passes (spec 039), played with `sound.canister` 9 ticks later. */
    readonly closeNitro: number;
  };
  readonly played: {
    readonly crash: number;
    readonly target: number;
    readonly dayTurn: number;
    readonly fine: number;
    readonly canister: number;
    readonly canisterFull: number;
    readonly radarNitro: number;
    /** The fifth mark's collect cue, played 9 race ticks after its close pass (spec 052). */
    readonly closeNitro: number;
    /** Close-pass sounds (spec 052). */
    readonly closePass: number;
  };
  /** The last close-pass sound played since the race's first tick (spec 052 FR-008). */
  readonly closeSound: {
    readonly last: null | {
      readonly tick: number;
      readonly step: number;
      readonly chain: number;
      readonly level: number;
    };
    readonly played: number;
  };
  readonly lastEvent: null | {
    readonly kind:
      | 'crash'
      | 'barrier'
      | 'target'
      | 'dayTurn'
      | 'fine'
      | 'canister'
      | 'canisterFull'
      | 'radarNitro'
      | 'closePass'
      | 'closeNitro';
    readonly tick: number;
  };
  readonly sources: Readonly<Record<RaceSoundKeySnapshot, 'file' | 'generated'>>;
}

/** The car driving behind the menu on the title screens. */
export interface TitleDriveSnapshot {
  readonly tick: number;
  readonly distance: number;
  readonly speed: number;
  readonly offset: number;
  readonly surface: 'road' | 'shoulder' | 'barrier';
}

/** Play's handover; phase 'none' outside it. */
export interface TransitionSnapshot {
  readonly phase: 'none' | 'crossfade' | 'camera';
  readonly sinceActionMs: number;
  readonly overlayOpacity: number;
  readonly cameraT: number;
}

/**
 * Read-only view of the game for automated checks and developers (contract:
 * `specs/001-base-scene/contracts/debug-snapshot.md`, extended by
 * `specs/002-winding-road/contracts/debug-api.md`, `specs/003-start-screen/contracts/debug-api.md`
 * and `specs/004-living-horizon/contracts/debug-api.md`).
 */
export interface DebugSnapshot {
  /** The screen on top; during Play's cross-fade and camera move it is already 'race'. */
  readonly scene:
    | 'first'
    | 'title'
    | 'options'
    | 'race'
    | 'result'
    | 'online'
    | 'pause'
    | 'giveUp'
    | 'achievements'
    | 'car'
    | 'no-webgl';
  /** On every screen except no-webgl (`specs/021-achievements/contracts/debug-api.md`). */
  readonly achievements?: AchievementsSnapshot;
  /** Null until Play together is opened (spec 013). */
  readonly online?: OnlineSnapshot | null;
  /** "Still there? {n}" on the player's own page in an online race (spec 047's contract). */
  readonly stillThere?: null | {
    readonly shown: boolean;
    readonly n: number;
    readonly text: string;
    readonly rect: RectSnapshot;
    readonly px: number;
    readonly opacity: number;
  };
  /** What the last one racing is missing, as drawn (spec 047's contract). */
  readonly missingLine?: null | {
    readonly shown: boolean;
    readonly kind: 'pass' | 'needs' | 'stopped';
    readonly whose: number;
    readonly own: boolean;
    readonly tenths: number | null;
    readonly seconds: number | null;
    readonly text: string;
    readonly best: { readonly n: number; readonly day: number; readonly distance: number };
    readonly rect: RectSnapshot;
    readonly px: number;
    readonly opacity: number;
    /** Spec 050 FR-007: its lines, and true while the arrest scene holds it back on this page. */
    readonly lines: 1 | 2;
    readonly waitsForScene: boolean;
  };
  /**
   * Seed of the race on top or of the last race (`?seed=<n>`, else picked at load for the first
   * race and anew for every later one).
   */
  readonly seed: number;
  /** The best result kept on the device or for the visit (spec 007). */
  readonly best?: null | {
    readonly days: number;
    readonly distance: number;
    readonly overtakes: number;
  };
  /** On 'race': the rolling start's count and the day's goal (spec 049), or null. */
  readonly count?: null | {
    readonly mark: '3' | '2' | '1' | 'go' | null;
    readonly text: string | null;
    readonly rect: CssRect | null;
    readonly px: number | null;
    readonly opacity: number;
    readonly ticksLeft: number;
    readonly goal: null | {
      readonly text: string;
      readonly phase: 'shown' | 'shrinking';
      readonly share: number;
      readonly rect: CssRect;
      readonly px: number;
      readonly opacity: number;
    };
    readonly sizeClass: 'computer' | 'upright' | 'sideways';
    readonly tipWaits: boolean;
  };
  /** On 'race': the first races' tips (spec 049; replaces spec 007's `tip`). */
  readonly tips?: {
    readonly due: boolean;
    readonly shown: null | {
      readonly id: 'steer' | 'brake' | 'nitro' | 'quick';
      readonly form: 'keys' | 'touch';
      readonly text: string;
      readonly keys: readonly string[];
      readonly control: null | 'joystick' | 'nitro' | 'brake' | 'quick';
      readonly side: 'left' | 'right' | null;
      readonly rect: CssRect | null;
      readonly px: number | null;
      readonly capPx: number | null;
      readonly check: boolean;
      readonly hiddenBy: null | 'crash' | 'notice';
    };
    readonly stepped: null | 'nitro' | 'quick';
    readonly quickTicks: number;
    readonly done: readonly string[];
  };
  /** On 'result': the texts as shown; its buttons are in `menu.buttons` (spec 007). */
  readonly result?: {
    readonly heading: string;
    readonly rows: readonly { readonly label: string; readonly value: string }[];
    readonly newBest: boolean;
    readonly newBestText: string;
    /** Why the race ended (spec 050 FR-003), or null (a race stopped). */
    readonly reason: null | {
      readonly kind: 'pursuit' | 'officer' | 'target';
      readonly text: string;
      readonly rect: RectSnapshot;
    };
    /** The tip: its id, text and rect as drawn, null where none or left out for room. */
    readonly tip: {
      readonly id: 'pursuit' | 'trap' | 'crashes' | 'nitro' | 'close' | null;
      readonly text: string;
      readonly rect: RectSnapshot | null;
      readonly leftOut: boolean;
    };
    /** The reason and the tip in the panel, or beside the rows on the lowest screens. */
    readonly form: 'stacked' | 'side';
    readonly crashesLastDay: number;
    readonly rect: CssRect;
    /** The result of a race of the day (spec 043 FR-006). */
    readonly daily: boolean;
  };
  /** The race of the day (`specs/043-race-of-the-day/contracts/debug-api.md`). */
  readonly daily?: DailySnapshot;
  /**
   * On 'title': the best line, or null with no best (spec 007); `trophy` is the mark beside it, or
   * null when the best has under 5 days (spec 011 FR-006).
   */
  readonly titleBest?: null | {
    readonly text: string;
    readonly rect: RectSnapshot;
    readonly trophy: null | { readonly rect: RectSnapshot };
  };
  /** Language the texts are shown in. */
  readonly language: Language;
  /** Car model loaded and drawn; false on `no-webgl`. */
  readonly ready: boolean;
  readonly settings?: SettingsSnapshot;
  /** On every screen with the menus; null with `?race=1` (spec 040). */
  readonly fullScreen?: FullScreenSnapshot | null;
  /** On every screen except no-webgl (spec 022). */
  readonly car?: CarChoiceSnapshot;
  /** On every screen except no-webgl (spec 006). */
  readonly touch?: TouchSnapshot;
  readonly menu?: MenuSnapshot;
  /** On 'pause' and 'giveUp': the heading or the question as drawn; null elsewhere (spec 017). */
  readonly pauseText?: null | {
    readonly text: string;
    readonly rect: RectSnapshot;
    readonly fontPx: number;
  };
  /** The menu during an online race as drawn, or null (`specs/023-online-race-menu/contracts/debug-api.md`). */
  readonly raceMenu?: null | RaceMenuSnapshot;
  readonly audio?: AudioSnapshot;
  /** On the title screen, and on options opened from it. */
  readonly titleDrive?: TitleDriveSnapshot;
  readonly transition?: TransitionSnapshot;
  /** Present when `scene` is `race` or `result`, and on every screen over a paused race. */
  readonly core?: CoreSnapshot;
  readonly race?: RaceSnapshot;
  /** Present when `scene` is `race` (spec 005). */
  readonly scoreboard?: ScoreboardSnapshot;
  readonly drawnVehicles?: readonly DrawnVehicleSnapshot[];
  /** The ids of the nitro canisters drawn now (spec 033): a taken one is not among them. */
  readonly drawnCanisters?: readonly number[];
  /** Each drawn canister's look (spec 034), in the order of `drawnCanisters`. */
  readonly canisterLooks?: readonly CanisterLookSnapshot[];
  /** The nitro's look as drawn (spec 033): flames 0 to 1, the speed lines drawn, the camera's field of view and pull-back. */
  readonly nitro?: {
    readonly flames: number;
    readonly speedLines: number;
    readonly fovDeg: number;
    readonly widen: number;
  };
  readonly camera?: CameraSnapshot & { readonly horizonShare: number };
  readonly viewport?: ViewportSnapshot & { readonly orientation: 'portrait' | 'landscape' };
  readonly renderer?: RendererSnapshot;
  readonly view?: ViewSnapshot;
  /** On every screen that draws the scene. */
  readonly day?: DaySnapshot;
  readonly sky?: SkySnapshot;
  /** On every screen that draws the scene (spec 008). */
  readonly night?: NightSnapshot;
  readonly effects?: EffectsSnapshot;
  /** On every screen that draws the scene (spec 055): the light and dark speed bands. */
  readonly bands?: BandsView;
  /** On every screen that draws the scene (spec 009); none without weather. */
  readonly snow?: SnowSnapshot;
  readonly fog?: FogSnapshot;
  /** On every screen that draws the scene (spec 010). */
  readonly palette?: {
    readonly id: string;
    readonly count: number;
    readonly colors: Readonly<Record<string, string>>;
  };
  readonly landscape?: LandscapeSnapshot;
  /** The places as drawn, on every screen that draws the scene (spec 042). */
  readonly places?: PlacesSnapshot;
  readonly lively?: { readonly car: LivelySnapshot };
  readonly dust?: { readonly active: boolean; readonly puffs: number };
  readonly trail?: {
    readonly active: boolean;
    readonly car: boolean;
    readonly vehicles: number;
    readonly longest: number;
  };
  /** The police as drawn, on every screen that draws a race (spec 026); null with no traffic. */
  readonly police?: PoliceSnapshot | null;
  /** The speed trap's fine notice while it shows (spec 026). */
  readonly fineNotice?: null | {
    /** Which notice holds the place now, the newest (spec 031): the fine, "Radar: OK" or the getaway. */
    readonly kind: 'fine' | 'ok' | 'getaway';
    readonly text: string;
    readonly rect: PoliceRect;
    readonly ticksLeft: number;
    readonly px: number;
  };
  /** The pursuit notice and its getaway (spec 050 contracts/debug-api.md); null when none shows. */
  readonly pursuitNotice?: null | {
    readonly kind: 'pursuit' | 'getaway';
    readonly text: string;
    readonly seconds: number | null;
    readonly ticksLeft: number;
    readonly rect: PoliceRect;
    readonly px: number;
    readonly opacity: number;
    readonly entering: boolean;
    readonly second: null | {
      readonly kind: 'fine' | 'ok';
      readonly text: string;
      readonly rect: PoliceRect;
    };
    readonly secondWaits: boolean;
  };
  /** "You got away!" in the fine notice's place, for 180 race ticks from a clean end (spec 028). */
  readonly getaway?: null | {
    readonly text: string;
    readonly rect: PoliceRect;
    readonly ticksLeft: number;
  };
  /** The word of a close pass at the car (spec 039 contract). */
  readonly closeWord?: {
    readonly shown: boolean;
    readonly text: string;
    readonly side: 'left' | 'right' | null;
    readonly passedSide: 'left' | 'right' | null;
    readonly rect: CssRect | null;
    readonly px: number;
    /** The chain number the word shows: 1 for "Close!", n for "Close! ×n"; 0 while hidden (spec 052). */
    readonly chain: number;
    readonly ticksLeft: number;
    readonly opacity: number;
  };
  /** The total of a chain of 3 or more ended by time, in the word's place (spec 052 contract). */
  readonly closeTotal?: {
    readonly shown: boolean;
    readonly text: string;
    readonly chain: number;
    readonly side: 'left' | 'right' | null;
    readonly rect: CssRect | null;
    readonly px: number;
    readonly ticksLeft: number;
    readonly opacity: number;
  };
  /** The close pass's streak on the road as drawn (spec 039 contract). */
  readonly closeStreak?: {
    readonly shown: boolean;
    readonly opacity: number;
    readonly rect: CssRect | null;
  };
  /** The radar's beam as drawn (spec 037 contract); null with no race drawn. */
  readonly radarBeam?: null | {
    readonly shown: boolean;
    readonly colour: 'red' | 'green' | null;
    readonly rect: CssRect | null;
    readonly steady: boolean;
    readonly strength: number;
    readonly veil: number;
    readonly ahead: number | null;
  };
  /** The large warning in the sky (spec 037 contract), replacing the scoreboard's row. */
  readonly radarSign?: null | {
    readonly shown: boolean;
    readonly state: 'over' | 'within' | null;
    readonly mark: '!' | '✓' | null;
    /** The accessible text, "Radar 120 · {n} m". */
    readonly text: string;
    readonly metres: number | null;
    readonly form: 'full' | 'compact' | null;
    readonly rect: PoliceRect | null;
    /** The horizon line's y minus the rect's bottom (at least 6). */
    readonly abovePx: number | null;
    /** Within 4 px of a visible sun or moon disc. */
    readonly overDisc: boolean;
    readonly px: { readonly number: number; readonly text: number } | null;
  };
  /** The photo of the fine (spec 037 contract), replacing the fine notice. */
  readonly photo?: null | {
    readonly shown: boolean;
    readonly ticksLeft: number;
    readonly rect: PoliceRect | null;
    readonly pictureRect: PoliceRect | null;
    /** The accessible text, "Fined: 200 km/h, +10". */
    readonly text: string;
    readonly speed: string;
    readonly added: string;
    readonly moving: boolean;
    /** Photos copied since the page loaded. */
    readonly taken: number;
    /** Where the print stands (spec 038): in the sky on an upright phone, else below the horizon line. */
    readonly where: 'sky' | 'below' | null;
  };
}

/** What the game does when the debug API is asked to pause, resume or step the race. */
export interface DebugControls {
  pause(): void;
  resume(): void;
  /** Called only with a whole number ≥ 0. */
  step(ticks: number): void;
  /** Called only with a share of the day, 0 ≤ share < 1 (`isDayShare`). */
  setTimeOfDay(share: number): void;
}

/**
 * Debug and test API, installed only with `?debug=1` as `window.__dawn` (contract:
 * `specs/002-winding-road/contracts/debug-api.md`).
 */
export interface DebugApi {
  snapshot(): DebugSnapshot;
  /**
   * Stops the drive that runs now (the title drive or the race) and stays on across screens: a race
   * created by Play while paused starts paused at tick 0. Does nothing when already paused.
   */
  pause(): void;
  /** Continues from the same state; the paused time is not caught up. Does nothing when running. */
  resume(): void;
  /**
   * While paused: advances exactly `ticks` ticks (a whole number ≥ 0), each with the input command
   * the keyboard gives at that moment, then draws once. While running, during Play's handover, on
   * the first screen, during the player's pause, or for any other value of `ticks`: does nothing.
   */
  step(ticks: number): void;
  /**
   * Sets the day of the drive on screen to `share` (0 ≤ share < 1) at once: its debug offset puts
   * its current tick at round(share × 10 800), and the picture is redrawn before the call returns,
   * also while paused; the day keeps passing from there. The race's tick, car and road do not
   * change. Any other value, and any call on the `no-webgl` screen, does nothing. A new drive starts
   * again at `?tod`'s share, or at sunrise without it.
   */
  setTimeOfDay(share: number): void;
}

declare global {
  interface Window {
    __dawn?: DebugApi;
  }
}

/** Freezes a value and every object inside it, so a snapshot cannot be changed by its reader. */
function deepFreeze<T>(value: T): T {
  if (value !== null && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value)) deepFreeze(child);
  }
  return value;
}

/** Controls of a game whose race does not run (the `no-webgl` screen): every call does nothing. */
const NO_CONTROLS: DebugControls = Object.freeze({
  pause: () => undefined,
  resume: () => undefined,
  step: () => undefined,
  setTimeOfDay: () => undefined,
});

/** A whole number ≥ 0 that `step` may run: a finite, non-negative integer of type number. */
function isTickCount(ticks: unknown): ticks is number {
  return typeof ticks === 'number' && Number.isSafeInteger(ticks) && ticks >= 0;
}

/** A share of the day that `setTimeOfDay` accepts: a finite number of type number, 0 ≤ value < 1. */
export function isDayShare(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value < 1;
}

/**
 * Installs `window.__dawn`: `read` gives the current snapshot (deep-frozen before it is returned),
 * `controls` pause, resume and step the race. Without `controls` the three calls do nothing.
 */
export function installDebugApi(
  read: () => DebugSnapshot,
  controls: DebugControls = NO_CONTROLS,
): DebugApi {
  const api: DebugApi = Object.freeze({
    snapshot: () => deepFreeze(read()),
    pause: () => {
      controls.pause();
    },
    resume: () => {
      controls.resume();
    },
    step: (ticks: number) => {
      if (isTickCount(ticks)) controls.step(ticks);
    },
    setTimeOfDay: (share: number) => {
      if (isDayShare(share)) controls.setTimeOfDay(share);
    },
  });
  window.__dawn = api;
  return api;
}

/** The race of the day as the page sees it (spec 043, `specs/043-race-of-the-day/contracts/debug-api.md`). */
export interface DailySnapshot {
  /** The device's local date now ('YYYY-MM-DD') and its race's seed. */
  readonly today: { readonly date: string; readonly seed: number };
  /** The race on top is a race of the day: its start date and seed (equal to `snapshot().seed`). */
  readonly onTop: null | { readonly date: string; readonly seed: number };
  /** The saved day's best of today's date, as the game reads it. */
  readonly saved: null | {
    readonly date: string;
    readonly days: number;
    readonly distance: number;
    readonly overtakes: number;
    readonly end: number;
    readonly car: CarId;
    readonly improvements: number;
    /** Kept ticks in its track. */
    readonly kept: number;
    /** Length of the saved text. */
    readonly chars: number;
  };
  /** The ghost of the race on top as the last draw placed it; `label` and `marker` null behind a menu. */
  readonly ghost: null | {
    readonly tick: number;
    readonly place: {
      readonly distance: number;
      readonly offset: number;
      readonly heading: number;
    };
    readonly gap: number;
    readonly end: number;
    readonly car: CarId;
    readonly drawnCar: CarId | null;
    readonly drawn: boolean;
    /** As drawn: 0.5 × share × fade, 0 when not drawn. */
    readonly opacity: number;
    readonly share: number;
    readonly fade: number;
    readonly label: null | {
      readonly text: string;
      readonly x: number;
      readonly y: number;
      readonly opacity: number;
    };
    readonly marker: null | {
      readonly text: string;
      readonly side: 'ahead' | 'behind';
      readonly rect: RectSnapshot | null;
      readonly opacity: number;
    };
  };
  /** The last Share press of this page. */
  readonly share: null | {
    readonly text: string;
    readonly url: string;
    readonly path: 'sheet' | 'aborted' | 'copied' | 'failed' | 'pending';
    readonly copiedMsLeft: number;
    /** Share's label as drawn now. */
    readonly label: string;
  };
}
