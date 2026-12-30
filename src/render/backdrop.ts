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
import { LAMP_COLOURS } from './lamps';
import {
  CITY_OUTLINE,
  CITY_WINDOWS,
  COAST_OUTLINE,
  DESERT_OUTLINE,
  LIGHTHOUSE_DIM,
  LIGHTHOUSE_LAMP,
  lighthouseLamp,
  windowGlow,
  type Outline,
  type OutlineShares,
} from './place-look';

/** The weather over the backdrop (spec 009 research R6), all 0 without weather. */
export interface BackdropWeather {
  /** 0..1: everything mixed toward `fogColor` (sRGB), the stars faded out. */
  readonly fog: number;
  readonly fogColor: Rgb;
  /** 0..1: the mountains' whitening. */
  readonly snow: number;
}

/** The countryside's mountains alone (the first screen, the title drive, the countryside). */
const MOUNTAINS_ONLY: OutlineShares = Object.freeze({ mountains: 1, coast: 0, desert: 0, city: 0 });

/** The places' lights on the horizon (spec 042): the night share, the drawn tick, Reduce effects. */
export interface BackdropLights {
  readonly night: number;
  readonly tick: number;
  readonly reduced: boolean;
}

const DARK: BackdropLights = Object.freeze({ night: 0, tick: 0, reduced: false });

/** The lighthouse lamp's radius, viewport heights: dim, and added at the flash's peak. */
const LAMP_RADIUS = 0.0025;
const LAMP_SWELL = 0.0045;
const LAMP_SIDES = 12;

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
    outlines?: OutlineShares,
    lights?: BackdropLights,
  ): BackdropLayout;
  /**
   * The places' lights as last drawn: the skyline windows' glow and the lighthouse lamp's strength
   * (0 when hidden).
   */
  placeLights(): { readonly windows: number; readonly lighthouse: number };
  /** Each outline's share as last drawn (spec 042): its height is the strip's times its share. */
  outlineShares(): OutlineShares;
  /** Every outline is drawn after the stars, the moon and the sun, which test no depth (spec 042 FR-004). */
  starsBehind(): boolean;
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
  const mountainGeometry = ridgeGeometry(RIDGE.map((h, i) => [i / (RIDGE.length - 1), h] as const));
  const mountainMaterial = backdropMaterial({});
  const mountains = new Mesh(mountainGeometry, mountainMaterial);
  // The places' outlines (spec 042 FR-002, FR-004): strips like the mountains', after the stars,
  // the moon and the sun, so no star shows in front of them; they sink and rise with their share.
  // The places' outlines (spec 042): the desert's mesas take the mountains' colour; the coast and
  // the city carry their lights in their own vertices (the lighthouse's lamp, the skyline's
  // windows), so a light costs no draw call of its own.
  const desertGeometry = ridgeGeometry(DESERT_OUTLINE);
  const desert = new Mesh(desertGeometry, mountainMaterial);
  const outlineMaterial = backdropMaterial({ vertexColors: true });
  const coastGeometry = ridgeGeometry(COAST_OUTLINE, [], LAMP_SIDES * 3);
  const coast = new Mesh(coastGeometry, outlineMaterial);
  const cityGeometry = ridgeGeometry(CITY_OUTLINE, CITY_WINDOWS);
  const city = new Mesh(cityGeometry, outlineMaterial);
  let shares: OutlineShares = MOUNTAINS_ONLY;
  let windowsNow = 0;
  let lampNow = 0;
  const ridgeLinear = new Color();
  const lightLinear = new Color();
  // Every outline is drawn on the first frame, so its geometry is uploaded at load.
  let primed = false;

  const silhouettes = [mountains, desert, coast, city];
  const layers = [sky, stars, moon, sun, ...silhouettes];
  layers.forEach((layer, order) => {
    layer.renderOrder = order;
    layer.frustumCulled = false;
  });
  scene.add(...layers);

  function starsBehind(): boolean {
    const last = Math.max(stars.renderOrder, moon.renderOrder, sun.renderOrder);
    return !starMaterial.depthTest && silhouettes.every((mesh) => mesh.renderOrder > last);
  }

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
    outlines: OutlineShares = MOUNTAINS_ONLY,
    lights: BackdropLights = DARK,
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
    const strip = layout.mountains.base - layout.mountains.peak;
    shares = outlines;
    for (const [mesh, share] of [
      [mountains, outlines.mountains],
      [desert, outlines.desert],
      [coast, outlines.coast],
      [city, outlines.city],
    ] as const) {
      mesh.visible = share > 0 || !primed;
      mesh.position.set(0, 1 - layout.mountains.base, 0);
      mesh.scale.set(1, Math.max(share, 1e-3) * strip, 1);
    }
    primed = true;

    // The skyline's windows (the owner's 0.85 of the night share, hidden by the fog) and the
    // lighthouse's lamp, written into the outlines' own vertex colours.
    ridgeLinear.setRGB(ridge.r, ridge.g, ridge.b, SRGBColorSpace);
    windowsNow = outlines.city > 0 ? windowGlow(lights.night) * (1 - fog) : 0;
    lightLinear.setRGB(
      LAMP_COLOURS.windowLight.r,
      LAMP_COLOURS.windowLight.g,
      LAMP_COLOURS.windowLight.b,
      SRGBColorSpace,
    );
    paint(cityGeometry, ridgeLinear, lightLinear.lerp(ridgeLinear, 1 - windowsNow));
    const raw = lighthouseLamp(lights.tick, outlines.coast, lights.night, lights.reduced);
    lampNow = raw * (1 - fog);
    const flash =
      raw > 0 && !lights.reduced
        ? Math.max(0, (raw / lights.night - LIGHTHOUSE_DIM) / (1 - LIGHTHOUSE_DIM))
        : 0;
    const radius = raw > 0 ? LAMP_RADIUS + LAMP_SWELL * flash : 0;
    placeLamp(coastGeometry, radius / aspect, radius / Math.max(outlines.coast * strip, 1e-3));
    lightLinear.setRGB(
      LAMP_COLOURS.lighthouse.r,
      LAMP_COLOURS.lighthouse.g,
      LAMP_COLOURS.lighthouse.b,
      SRGBColorSpace,
    );
    paint(
      coastGeometry,
      ridgeLinear,
      lightLinear.lerp(ridgeLinear, lampNow > 0 ? 1 - Math.min(1, 0.5 + lampNow / 2) : 1),
    );
    return layout;
  }

  function dispose(): void {
    scene.clear();
    for (const geometry of [
      skyGeometry,
      starGeometry,
      discGeometry,
      mountainGeometry,
      desertGeometry,
      coastGeometry,
      cityGeometry,
    ]) {
      geometry.dispose();
    }
    const materials = [
      skyMaterial,
      starMaterial,
      moonMaterial,
      sunMaterial,
      mountainMaterial,
      outlineMaterial,
    ];
    for (const material of materials) material.dispose();
  }

  return {
    scene,
    camera,
    update,
    outlineShares: () => shares,
    placeLights: () => ({ windows: windowsNow, lighthouse: lampNow }),
    starsBehind,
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

/**
 * A ridge strip: for each (x, height) point a vertex below the horizon (y = −1) and one on it; then
 * a quad per light rectangle (left, bottom, right, top) and `fan` more vertices for a lamp, drawn
 * after the ridge (the same mesh, so in index order). `userData.lights` is the first light vertex.
 */
function ridgeGeometry(
  points: Outline,
  rects: readonly (readonly [number, number, number, number])[] = [],
  fan = 0,
): BufferGeometry {
  const last = points.length - 1;
  const ridge = points.length * 2;
  const count = ridge + rects.length * 4 + fan;
  const positions = new Float32Array(count * 3);
  const index: number[] = [];
  points.forEach(([x, h], i) => {
    positions.set([x, -1, 0, x, h, 0], i * 6);
    if (i < last) index.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
  });
  rects.forEach(([x0, y0, x1, y1], i) => {
    const v = ridge + i * 4;
    positions.set([x0, y0, 0, x1, y0, 0, x1, y1, 0, x0, y1, 0], v * 3);
    index.push(v, v + 1, v + 2, v, v + 2, v + 3);
  });
  for (let i = 0; i < fan; i++) index.push(ridge + rects.length * 4 + i);
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  if (rects.length > 0 || fan > 0) {
    geometry.setAttribute('color', new BufferAttribute(new Float32Array(count * 3).fill(1), 3));
  }
  geometry.setIndex(index);
  geometry.userData.lights = ridge;
  return geometry;
}

/** The ridge's vertices in `ridge`, the light's in `light` (linear colours). */
function paint(geometry: BufferGeometry, ridge: Color, light: Color): void {
  const colours = geometry.getAttribute('color') as BufferAttribute;
  const first = geometry.userData.lights as number;
  for (let i = 0; i < colours.count; i++) {
    const c = i < first ? ridge : light;
    colours.setXYZ(i, c.r, c.g, c.b);
  }
  colours.needsUpdate = true;
}

/** The lighthouse lamp's triangles at its place, `rx` wide and `ry` high in the outline's units. */
function placeLamp(geometry: BufferGeometry, rx: number, ry: number): void {
  const positions = geometry.getAttribute('position') as BufferAttribute;
  const first = geometry.userData.lights as number;
  const { x, height } = LIGHTHOUSE_LAMP;
  for (let i = 0; i < LAMP_SIDES; i++) {
    const a0 = (i / LAMP_SIDES) * Math.PI * 2;
    const a1 = ((i + 1) / LAMP_SIDES) * Math.PI * 2;
    const v = first + i * 3;
    positions.setXYZ(v, x, height, 0);
    positions.setXYZ(v + 1, x + Math.cos(a0) * rx, height + Math.sin(a0) * ry, 0);
    positions.setXYZ(v + 2, x + Math.cos(a1) * rx, height + Math.sin(a1) * ry, 0);
  }
  positions.needsUpdate = true;
}
