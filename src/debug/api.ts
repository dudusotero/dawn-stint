import type { Language } from '../ui/text';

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

/** `renderer.info.memory`. */
export interface RendererSnapshot {
  readonly geometries: number;
  readonly textures: number;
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
}

/**
 * Read-only view of the game for automated checks and developers (contract:
 * `specs/001-base-scene/contracts/debug-snapshot.md`, extended by
 * `specs/002-winding-road/contracts/debug-api.md`).
 */
export interface DebugSnapshot {
  /** The screen on top: the race scene, or the message of a browser without 3D graphics. */
  readonly scene: 'race' | 'no-webgl';
  /** Seed of the game rules (`?seed=<n>`, or picked at load). */
  readonly seed: number;
  /** Language the texts are shown in. */
  readonly language: Language;
  /** Car model loaded and drawn; false on `no-webgl`. */
  readonly ready: boolean;
  /** The blocks below are present only when `scene` is `race`. */
  readonly core?: CoreSnapshot;
  readonly camera?: CameraSnapshot;
  readonly viewport?: ViewportSnapshot;
  readonly renderer?: RendererSnapshot;
  readonly view?: ViewSnapshot;
}

/**
 * Debug and test API, installed only with `?debug=1` as `window.__dawn`. Features extend the
 * snapshot with the race state and add pause and step controls.
 */
export interface DebugApi {
  snapshot(): DebugSnapshot;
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

export function installDebugApi(read: () => DebugSnapshot): DebugApi {
  const api: DebugApi = Object.freeze({ snapshot: () => deepFreeze(read()) });
  window.__dawn = api;
  return api;
}
