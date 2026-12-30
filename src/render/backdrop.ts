import {
  BufferAttribute,
  BufferGeometry,
  CircleGeometry,
  Color,
  Mesh,
  MeshBasicMaterial,
  OrthographicCamera,
  Points,
  PointsMaterial,
  SRGBColorSpace,
  Scene,
} from 'three';
import { createRng, nextFloat } from '../core/rng';
import { backdropLayout, type BackdropLayout, type DiscPlace } from './backdrop-layout';
import type { Rgb, SkyState } from './day-sky';

/** The weather over the backdrop (spec 009 research R6), all 0 without weather. */
export interface BackdropWeather {
  /** 0..1: everything mixed toward `fogColor` (sRGB), the stars faded out. */
  readonly fog: number;
  readonly fogColor: Rgb;
  /** 0..1: the mountains' whitening. */
  readonly snow: number;
}

/** Prototype: how much of each place there is, for the far outlines, with the night's share. */
export interface PlaceShares {
  readonly country: number;
  readonly coast: number;
  readonly desert: number;
  readonly city: number;
  readonly night: number;
  readonly tick: number;
}

const CLEAR: BackdropWeather = Object.freeze({ fog: 0, fogColor: { r: 0, g: 0, b: 0 }, snow: 0 });

/** The snow's mountains (sRGB) and how far they whiten at most. */
const SNOW_RIDGE: Rgb = Object.freeze({ r: 0.86, g: 0.89, b: 0.93 });
const SNOW_RIDGE_MIX = 0.7;

/**
 * The screen-space backdrop drawn before the 3D scene (spec 001 research R3, spec 004 research R4,
 * R5, R9): the sky gradient, the stars, the moon and the sun, and a strip of mountain silhouettes
 * standing on the horizon line, in that order, so the bodies rise and set behind the mountains. Its
 * orthographic camera maps x 0..1 left to right and y 0..1 bottom to top; shares (y from the top)
 * become `1 − y`. Everything is built once; `update` only writes colours, vertices, positions,
 * scales, opacity and visibility.
 */
export interface Backdrop {
  readonly scene: Scene;
  readonly camera: OrthographicCamera;
  /**
   * Draws the sky of the moment for the horizon share and the viewport aspect: the gradient's and
   * the mountains' colours, the sun's and the moon's places, the stars; returns the layout used.
   * The weather (spec 009) whitens the mountains in the snow and hides everything in the fog, the
   * horizon line staying where it is.
   */
  update(
    horizonShare: number,
    aspect: number,
    sky: SkyState,
    weather?: BackdropWeather,
    places?: PlaceShares,
  ): BackdropLayout;
  /** The stars' size follows the drawing buffer's pixels: call on every resize. */
  setPixelRatio(ratio: number): void;
  /**
   * Draws the first `count` stars (at most `STAR_COUNT`): Reduce effects draws half (spec 008). The
   * stars' places come from a seeded random draw, so any first half is spread over the sky; only the
   * draw range changes, nothing is uploaded.
   */
  setStarCount(count: number): void;
  /** The stars drawn now. */
  starCount(): number;
  dispose(): void;
}

const SUN_COLOR = 0xffe7a3;
/** The full moon, pale and cool (research R9). */
const MOON_COLOR = 0xe8ecff;
/** The night sky's stars: how many, the fixed seed of their places (the same sky every race). */
export const STAR_COUNT = 160;
const STAR_SEED = 0x5eed_57a2;
/** A star's size in CSS pixels, and the dimmest star's brightness (the brightest is 1). */
const STAR_SIZE = 2;
const STAR_DIMMEST = 0.45;

/** Silhouette heights across the width (0..1 of the strip's height), left to right; hand-drawn. */
const RIDGE = [
  0.35, 0.5, 0.42, 0.62, 0.8, 0.66, 0.48, 0.55, 0.38, 0.3, 0.45, 0.7, 1, 0.78, 0.6, 0.52, 0.4, 0.58,
  0.74, 0.56, 0.36, 0.44, 0.6, 0.5, 0.38,
];

/** Prototype: the far outlines of the places, as (x, height) points left to right. */
type Outline = readonly (readonly [number, number])[];
const COAST: Outline = [
  [0, 0.52],
  [0.05, 0.6],
  [0.1, 0.5],
  [0.16, 0.58],
  [0.22, 0.44],
  [0.29, 0.36],
  [0.34, 0.27],
  [0.3915, 0.22],
  [0.3916, 0.24],
  [0.393, 0.7],
  [0.3931, 0.76],
  [0.3969, 0.76],
  [0.397, 0.7],
  [0.3984, 0.24],
  [0.3985, 0.2],
  [0.44, 0.13],
  [0.48, 0.05],
  [0.5, -0.05],
  [0.63, -0.05],
  [0.66, 0.1],
  [0.69, 0.26],
  [0.715, 0.31],
  [0.75, 0.22],
  [0.79, 0.08],
  [0.81, -0.05],
  [0.89, -0.05],
  [0.91, 0.08],
  [0.93, 0.14],
  [0.96, 0.06],
  [0.98, -0.05],
  [1, -0.05],
];
const DESERT: Outline = [
  [0, 0.16],
  [0.03, 0.2],
  [0.045, 0.62],
  [0.05, 0.66],
  [0.145, 0.66],
  [0.15, 0.6],
  [0.165, 0.34],
  [0.2, 0.2],
  [0.27, 0.13],
  [0.295, 0.18],
  [0.302, 0.78],
  [0.306, 0.84],
  [0.322, 0.84],
  [0.326, 0.76],
  [0.334, 0.2],
  [0.36, 0.14],
  [0.43, 0.12],
  [0.455, 0.2],
  [0.47, 0.5],
  [0.475, 0.54],
  [0.535, 0.54],
  [0.54, 0.5],
  [0.56, 0.24],
  [0.6, 0.12],
  [0.655, 0.14],
  [0.67, 0.42],
  [0.68, 0.94],
  [0.684, 1],
  [0.79, 1],
  [0.795, 0.94],
  [0.806, 0.56],
  [0.86, 0.5],
  [0.868, 0.24],
  [0.91, 0.13],
  [0.95, 0.17],
  [1, 0.14],
];
/** The towers of the skyline: left edge, width, height. */
const TOWERS: readonly (readonly [number, number, number])[] = [
  [0, 0.03, 0.34],
  [0.032, 0.026, 0.5],
  [0.06, 0.036, 0.4],
  [0.098, 0.022, 0.62],
  [0.122, 0.034, 0.46],
  [0.158, 0.026, 0.74],
  [0.186, 0.036, 0.52],
  [0.224, 0.024, 0.88],
  [0.25, 0.034, 0.6],
  [0.286, 0.028, 0.7],
  [0.316, 0.036, 0.44],
  [0.354, 0.026, 0.56],
  [0.382, 0.036, 0.36],
  [0.42, 0.028, 0.48],
  [0.45, 0.034, 0.34],
  [0.486, 0.026, 0.42],
  [0.514, 0.036, 0.3],
  [0.552, 0.028, 0.5],
  [0.582, 0.034, 0.4],
  [0.618, 0.026, 0.66],
  [0.646, 0.036, 0.5],
  [0.684, 0.026, 0.8],
  [0.712, 0.034, 0.58],
  [0.748, 0.026, 1],
  [0.776, 0.036, 0.64],
  [0.814, 0.026, 0.76],
  [0.842, 0.034, 0.48],
  [0.878, 0.026, 0.6],
  [0.906, 0.034, 0.42],
  [0.942, 0.026, 0.52],
  [0.97, 0.03, 0.36],
];
const CITY: Outline = TOWERS.flatMap(([x, w, h], i): [number, number][] => {
  const e = 0.0002;
  const spire: [number, number][] =
    i % 6 === 5
      ? [
          [x + w * 0.48, h],
          [x + w * 0.49, h + 0.2],
          [x + w * 0.51, h + 0.2],
          [x + w * 0.52, h],
        ]
      : [];
  return [[x, 0.2], [x + e, h], ...spire, [x + w - e, h], [x + w, 0.2]];
});

export function createBackdrop(): Backdrop {
  const scene = new Scene();
  const camera = new OrthographicCamera(0, 1, 1, 0, -1, 1);
  const color = new Color();

  // Sky: a full-screen quad of four rows (top, middle, horizon, below), two vertices each. The
  // middle row is the mix of the top and the horizon; the row below the horizon (under the ground)
  // keeps the horizon's colour.
  const skyPositions = new BufferAttribute(new Float32Array(8 * 3), 3);
  const skyColors = new BufferAttribute(new Float32Array(8 * 3), 3);
  const skyGeometry = new BufferGeometry();
  skyGeometry.setAttribute('position', skyPositions);
  skyGeometry.setAttribute('color', skyColors);
  skyGeometry.setIndex([0, 2, 1, 1, 2, 3, 2, 4, 3, 3, 4, 5, 4, 6, 5, 5, 6, 7]);
  const skyMaterial = backdropMaterial({ vertexColors: true });
  const sky = new Mesh(skyGeometry, skyMaterial);

  // Stars: places drawn once from a fixed seed as (x, v), v a share of the star band from the top
  // down to the mountains' peak; each with its own brightness.
  const rng = createRng(STAR_SEED);
  const starPlaces = new Float32Array(STAR_COUNT * 2);
  const starColors = new Float32Array(STAR_COUNT * 3);
  for (let i = 0; i < STAR_COUNT; i++) {
    starPlaces[i * 2] = nextFloat(rng);
    starPlaces[i * 2 + 1] = nextFloat(rng);
    const brightness = STAR_DIMMEST + (1 - STAR_DIMMEST) * nextFloat(rng);
    starColors.fill(brightness, i * 3, i * 3 + 3);
  }
  const starPositions = new BufferAttribute(new Float32Array(STAR_COUNT * 3), 3);
  const starGeometry = new BufferGeometry();
  starGeometry.setAttribute('position', starPositions);
  starGeometry.setAttribute('color', new BufferAttribute(starColors, 3));
  const starMaterial = new PointsMaterial({
    size: STAR_SIZE,
    sizeAttenuation: false,
    vertexColors: true,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    fog: false,
  });
  // The stars stay visible and fade by opacity only (0 by day draws nothing): a `visible` toggle
  // would upload their geometry and shader program at the first nightfall, so the renderer's
  // geometry and program counts would grow during the race (SC-006).
  starMaterial.opacity = 0;
  const stars = new Points(starGeometry, starMaterial);
  // The star band's bottom the positions were last written for; NaN before the first update.
  let starBottom = Number.NaN;

  // Sun and moon: one unit disc, scaled to the layout's radius on each axis.
  const discGeometry = new CircleGeometry(1, 48);
  const moonMaterial = backdropMaterial({ color: MOON_COLOR });
  const moon = new Mesh(discGeometry, moonMaterial);
  const sunMaterial = backdropMaterial({ color: SUN_COLOR });
  const sun = new Mesh(discGeometry, sunMaterial);

  // Mountains: a strip over the full width with the horizon at y = 0 and the ridge at its heights
  // (0..1), placed on the horizon line and scaled to the strip's height share. The base row sits
  // one strip-height below the horizon, under the ground, so no sky shows between them.
  const mountainGeometry = ridgeGeometry();
  const mountainMaterial = backdropMaterial({});
  const mountains = new Mesh(mountainGeometry, mountainMaterial);
  const outlines = {
    country: mountains,
    coast: new Mesh(outlineGeometry(COAST), mountainMaterial),
    desert: new Mesh(outlineGeometry(DESERT), mountainMaterial),
    city: new Mesh(outlineGeometry(CITY), mountainMaterial),
  };
  // The skyline's lit windows and the lighthouse's lamp, at night.
  const windowMaterial = backdropMaterial({ color: 0xffcf8a });
  windowMaterial.opacity = 0;
  const cityWindows = new Mesh(windowGeometry(), windowMaterial);
  const lampMaterial = backdropMaterial({ color: 0xffdf9a });
  const lighthouse = new Mesh(discGeometry, lampMaterial);

  const layers = [
    sky,
    stars,
    moon,
    sun,
    mountains,
    outlines.coast,
    outlines.desert,
    outlines.city,
    cityWindows,
    lighthouse,
  ];
  layers.forEach((layer, order) => {
    layer.renderOrder = order;
    layer.frustumCulled = false;
  });
  scene.add(...layers);

  /** Places the sky's row `row` at the share `share` from the top. */
  function setRowAt(row: number, share: number): void {
    skyPositions.setXYZ(row * 2, 0, 1 - share, 0);
    skyPositions.setXYZ(row * 2 + 1, 1, 1 - share, 0);
  }

  /** Writes an sRGB colour (0..1, as `skyAt` gives it) into the sky's colour attribute at `row`. */
  function setRow(row: number, r: number, g: number, b: number): void {
    color.setRGB(r, g, b, SRGBColorSpace);
    skyColors.setXYZ(row * 2, color.r, color.g, color.b);
    skyColors.setXYZ(row * 2 + 1, color.r, color.g, color.b);
  }

  function placeDisc(mesh: Mesh, place: DiscPlace): void {
    mesh.visible = place.visible;
    mesh.position.set(place.x, 1 - place.y, 0);
    mesh.scale.set(place.radiusX, place.radius, 1);
  }

  const SUN = new Color(SUN_COLOR);
  const MOON = new Color(MOON_COLOR);
  const fogLinear = new Color();

  /** `c` mixed toward the fog by `fog` (sRGB values). */
  function fogged(c: Rgb, fog: number, into: Rgb): { r: number; g: number; b: number } {
    return {
      r: c.r + (into.r - c.r) * fog,
      g: c.g + (into.g - c.g) * fog,
      b: c.b + (into.b - c.b) * fog,
    };
  }

  function update(
    horizonShare: number,
    aspect: number,
    state: SkyState,
    weather: BackdropWeather = CLEAR,
    places: PlaceShares = { country: 1, coast: 0, desert: 0, city: 0, night: 0, tick: 0 },
  ): BackdropLayout {
    const layout = backdropLayout(horizonShare, aspect, state);
    const { fog, fogColor } = weather;
    setRowAt(0, 0);
    setRowAt(1, horizonShare / 2);
    setRowAt(2, horizonShare);
    setRowAt(3, 1);
    skyPositions.needsUpdate = true;
    const top = fogged(state.colors.top, fog, fogColor);
    const horizon = fogged(state.colors.horizon, fog, fogColor);
    setRow(0, top.r, top.g, top.b);
    setRow(1, (top.r + horizon.r) / 2, (top.g + horizon.g) / 2, (top.b + horizon.b) / 2);
    setRow(2, horizon.r, horizon.g, horizon.b);
    setRow(3, horizon.r, horizon.g, horizon.b);
    skyColors.needsUpdate = true;

    const bottom = layout.stars.bottom;
    if (bottom !== starBottom) {
      starBottom = bottom;
      for (let i = 0; i < STAR_COUNT; i++) {
        const x = starPlaces[i * 2] ?? 0;
        const v = starPlaces[i * 2 + 1] ?? 0;
        starPositions.setXYZ(i, x, 1 - v * bottom, 0);
      }
      starPositions.needsUpdate = true;
    }
    starMaterial.opacity = state.stars * (1 - fog);

    placeDisc(sun, layout.sun);
    placeDisc(moon, layout.moon);

    // The sun and the moon melt into the fog (linear mix of their colours toward the fog's).
    fogLinear.setRGB(fogColor.r, fogColor.g, fogColor.b, SRGBColorSpace);
    sunMaterial.color.copy(SUN).lerp(fogLinear, fog);
    moonMaterial.color.copy(MOON).lerp(fogLinear, fog);

    const snowy = fogged(state.colors.mountains, weather.snow * SNOW_RIDGE_MIX, SNOW_RIDGE);
    const ridge = fogged(snowy, fog, fogColor);
    mountainMaterial.color.setRGB(ridge.r, ridge.g, ridge.b, SRGBColorSpace);
    const rise = layout.mountains.base - layout.mountains.peak;
    const base = 1 - layout.mountains.base;
    for (const [name, mesh] of Object.entries(outlines)) {
      const share = places[name as keyof typeof outlines];
      mesh.visible = share > 0;
      mesh.position.set(0, base, 0);
      mesh.scale.set(1, Math.max(1e-4, rise * share * (name === 'city' ? 1.15 : 1)), 1);
    }
    cityWindows.visible = places.city > 0 && places.night > 0;
    cityWindows.position.set(0, base, 0);
    cityWindows.scale.set(1, Math.max(1e-4, rise * places.city * 1.15), 1);
    windowMaterial.opacity = 0.85 * places.night * (1 - fog);
    const turn = (places.tick % 240) / 240;
    const flash = Math.max(0, 1 - Math.abs(turn - 0.5) * 9);
    lighthouse.visible = places.coast > 0.98 && places.night > 0;
    lighthouse.position.set(0.395, base + rise * 0.8, 0);
    const lamp = 0.0025 + 0.0045 * flash;
    lighthouse.scale.set(lamp / aspect, lamp, 1);
    lampMaterial.opacity = places.night * (0.35 + 0.65 * flash) * (1 - fog);
    return layout;
  }

  function dispose(): void {
    scene.clear();
    for (const geometry of [skyGeometry, starGeometry, discGeometry, mountainGeometry]) {
      geometry.dispose();
    }
    const materials = [skyMaterial, starMaterial, moonMaterial, sunMaterial, mountainMaterial];
    for (const material of materials) material.dispose();
  }

  return {
    scene,
    camera,
    update,
    setPixelRatio(ratio) {
      starMaterial.size = STAR_SIZE * ratio;
    },
    setStarCount(count) {
      starGeometry.setDrawRange(0, Math.max(0, Math.min(STAR_COUNT, count)));
    },
    starCount: () => Math.min(STAR_COUNT, starGeometry.drawRange.count),
    dispose,
  };
}

/**
 * Every backdrop material is transparent (drawn at full opacity) like the stars' material: three
 * draws opaque objects before transparent ones whatever their `renderOrder`, so with one kind for
 * all the layers are drawn in `renderOrder` and the moon, the sun and the mountains cover the stars.
 */
function backdropMaterial(options: { color?: number; vertexColors?: boolean }): MeshBasicMaterial {
  return new MeshBasicMaterial({
    ...options,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    fog: false,
  });
}

/** The ridge strip: for each ridge point a vertex below the horizon (y = −1) and one on the ridge. */
function ridgeGeometry(): BufferGeometry {
  const last = RIDGE.length - 1;
  const positions = new Float32Array(RIDGE.length * 2 * 3);
  const index: number[] = [];
  RIDGE.forEach((h, i) => {
    positions.set([i / last, -1, 0, i / last, h, 0], i * 6);
    if (i < last) index.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  geometry.setIndex(index);
  return geometry;
}

function outlineGeometry(points: Outline): BufferGeometry {
  const positions = new Float32Array(points.length * 2 * 3);
  const index: number[] = [];
  points.forEach(([x, h], i) => {
    positions.set([x, -1, 0, x, h, 0], i * 6);
    if (i < points.length - 1)
      index.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  geometry.setIndex(index);
  return geometry;
}

/** Small lit squares on the skyline's towers. */
function windowGeometry(): BufferGeometry {
  const rng = createRng(0x5eed_c17e);
  const p: number[] = [];
  for (const [x, w, h] of TOWERS) {
    for (let r = 0; r < 9; r++) {
      const y = 0.12 + r * 0.1;
      if (y > h - 0.08) break;
      for (let c = 0; c < 4; c++) {
        if (nextFloat(rng) > 0.42) continue;
        const x0 = x + w * (0.14 + c * 0.2);
        const x1 = x0 + w * 0.11;
        const y1 = y + 0.05;
        p.push(x0, y, 0, x1, y, 0, x1, y1, 0, x0, y, 0, x1, y1, 0, x0, y1, 0);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(p), 3));
  return geometry;
}
