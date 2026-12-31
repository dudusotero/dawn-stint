import {
  Vector2,
  Vector3,
  type IUniform,
  type Material,
  type WebGLProgramParametersWithUniforms,
} from 'three';
import { BEND_RADIUS, ROTATION_DEG } from './framing';
import { EDGE, FADE_FROM, FADE_TO, type Bands } from './speed-bands';
import { FOG_CLEAR, FOG_HIDDEN, NO_SNOW, SNOW_REACH, SNOW_SLOPE } from './weather-look';

/**
 * The curved ground: a vertex-shader patch that drops every vertex by `f² / (2R)` after the world
 * transform, where `f` is the vertex's ground distance from the car measured along the camera's
 * heading. Points at the same `f` land on the same screen row (the camera has no roll), so the
 * horizon is a straight, level line and the road and scenery beyond it go down behind the ground's
 * own curve (research R2). The formula mirrors `bendDrop` in `framing.ts`, which the debug
 * snapshot and the framing test use; change both together. Presentation only (constitution III).
 */

export interface BendUniforms {
  readonly uBendRadius: IUniform<number>;
  /** The car's ground position (x, z); a later slice moves it with the car. */
  readonly uBendOrigin: IUniform<Vector2>;
  /** Unit vector of the camera's heading on the ground (x, z). */
  readonly uBendHeading: IUniform<Vector2>;
  /**
   * The weather as drawn (specs 009 and 018), read by the same patch's fragment terms: the car's
   * centre on the flat ground (x, z), from which the fog's distances are measured and the snow's
   * along `uSnowAxis` (the road's heading at the car, a unit vector on the ground).
   */
  readonly uWeatherCar: IUniform<Vector2>;
  readonly uSnowAxis: IUniform<Vector2>;
  /** The snow's two ramps at the car (`SnowLook`); the cover ahead is `coverAhead`. */
  readonly uSnowArriving: IUniform<number>;
  readonly uSnowLeaving: IUniform<number>;
  /** The fog's amount 0..1. */
  readonly uFogAmount: IUniform<number>;
  /** The fog's colour in output (sRGB) values: it is mixed after the colour space conversion. */
  readonly uFogColor: IUniform<Vector3>;
  /** The speed bands' shift (`bandShift`), and how strongly they show: 0 with Reduce effects, else 1. */
  readonly uBandShift: IUniform<number>;
  readonly uBandShare: IUniform<number>;
}

/**
 * How the fog covers a material: `mix` toward its colour, `fade` its alpha (transparent overlays),
 * `none` not at all (the online ghosts, spec 013 FR-004).
 */
export type FogMode = 'mix' | 'fade' | 'none';

export interface WeatherOptions {
  /**
   * The snow's colour for this material as an sRGB hex, and how far it is mixed in per unit of
   * cover (0 for none); above 1 the colour is fully reached before full snow, at cover 1 ÷ mix.
   */
  readonly snow?: { readonly tint: number; readonly mix: number };
  readonly fog?: FogMode;
  /**
   * The fog's distances for this material, from the car's centre (spec 009's 15 m and 25 m by
   * default). Another reach is another program, compiled with the material's first draw.
   */
  readonly fogReach?: { readonly clear: number; readonly hidden: number };
  /**
   * The ground's colour by place (spec 042 FR-002): the material's colour is replaced by a blend of
   * two colours along the road's heading from the car, as the snow's cover is. Only the ground.
   */
  readonly place?: PlaceGroundUniforms;
  /**
   * The landscape's marks (spec 042, plan D14): each vertex's `aPaint` says how much of its object's
   * `instanceColor` it takes (x, the walls) and how much it glows with the windows' light (y),
   * mixed in after the lights and the output conversion and before the fog. Only the landscape.
   */
  readonly glow?: GlowUniforms;
  /** The light and dark bands that show the speed (`speed-bands.ts`), drawn over the snow. */
  readonly bands?: Bands;
}

/** The windows' light: its colour (sRGB output values) and how strongly it shows (0..1). */
export interface GlowUniforms {
  readonly uGlow: IUniform<number>;
  readonly uGlowColor: IUniform<Vector3>;
}

export function createGlowUniforms(colour: number): GlowUniforms {
  return {
    uGlow: { value: 0 },
    uGlowColor: {
      value: new Vector3(
        ((colour >> 16) & 255) / 255,
        ((colour >> 8) & 255) / 255,
        (colour & 255) / 255,
      ),
    },
  };
}

/** The ground's two colours (linear) and where the blend runs, metres along the axis from the car. */
export interface PlaceGroundUniforms {
  readonly uPlaceFrom: IUniform<Vector3>;
  readonly uPlaceTo: IUniform<Vector3>;
  readonly uPlaceStart: IUniform<number>;
  readonly uPlaceEnd: IUniform<number>;
}

export function createPlaceGroundUniforms(colour: number): PlaceGroundUniforms {
  return {
    uPlaceFrom: { value: linearOf(colour) },
    uPlaceTo: { value: linearOf(colour) },
    uPlaceStart: { value: 0 },
    uPlaceEnd: { value: 1 },
  };
}

/** Writes an sRGB hex colour into a linear uniform. */
export function setLinear(target: Vector3, hex: number): void {
  target.set(
    srgbToLinear(((hex >> 16) & 255) / 255),
    srgbToLinear(((hex >> 8) & 255) / 255),
    srgbToLinear((hex & 255) / 255),
  );
}

/**
 * One shared set of uniforms; every bent material reads the same objects. The heading turns from
 * +Z toward −X, mirroring `frameFor` in `framing.ts`, so the road leans toward the top left.
 */
export function createBendUniforms(): BendUniforms {
  const rotation = (ROTATION_DEG * Math.PI) / 180;
  return {
    uBendRadius: { value: BEND_RADIUS },
    uBendOrigin: { value: new Vector2(0, 0) },
    uBendHeading: { value: new Vector2(-Math.sin(rotation), Math.cos(rotation)) },
    uWeatherCar: { value: new Vector2(0, 0) },
    uSnowAxis: { value: new Vector2(0, 1) },
    uSnowArriving: { value: NO_SNOW.arriving },
    uSnowLeaving: { value: NO_SNOW.leaving },
    uFogAmount: { value: 0 },
    uFogColor: { value: new Vector3(0, 0, 0) },
    uBandShift: { value: 0 },
    uBandShare: { value: 1 },
  };
}

/** An sRGB channel (0..1) in linear values, as Three's colour management converts it. */
export function srgbToLinear(c: number): number {
  return c < 0.04045 ? c * 0.0773993808 : Math.pow(c * 0.9478672986 + 0.0521327014, 2.4);
}

/** An sRGB hex colour as linear (r, g, b). */
function linearOf(hex: number): Vector3 {
  return new Vector3(
    srgbToLinear(((hex >> 16) & 255) / 255),
    srgbToLinear(((hex >> 8) & 255) / 255),
    srgbToLinear((hex & 255) / 255),
  );
}

/** A number as a GLSL float literal. */
const glslFloat = (value: number): string => value.toFixed(8);

const DECLARATIONS = /* glsl */ `
uniform float uBendRadius;
uniform vec2 uBendOrigin;
uniform vec2 uBendHeading;
varying vec2 vWeatherXZ;
`;

const FRAGMENT_DECLARATIONS = /* glsl */ `
varying vec2 vWeatherXZ;
uniform vec2 uWeatherCar;
uniform vec2 uSnowAxis;
uniform float uSnowArriving;
uniform float uSnowLeaving;
uniform vec3 uSnowTint;
uniform float uSnowMix;
uniform float uFogAmount;
uniform vec3 uFogColor;
`;

// Replaces <color_vertex> for the landscape: the object's own colour only where the vertex is a
// wall, and the glow's share passed on.
const GLOW_COLOR_VERTEX = /* glsl */ `
vColor = vec4( 1.0 );
#ifdef USE_COLOR
	vColor.rgb *= color.rgb;
#endif
#ifdef USE_INSTANCING_COLOR
	vColor.rgb *= mix( vec3( 1.0 ), instanceColor.rgb, aPaint.x );
#endif
vGlowShare = aPaint.y;
`;
const GLOW_FRAGMENT = /* glsl */ `
gl_FragColor.rgb = mix( gl_FragColor.rgb, uGlowColor, clamp( vGlowShare * uGlow, 0.0, 1.0 ) );
`;

// After <color_fragment>, before the snow: the ground's colour by place (spec 042), blended with
// smoothstep along the road's heading from the car, so farther ground turns ahead of nearer ground.
const PLACE_FRAGMENT = /* glsl */ `
{
	float placeLead = dot( vWeatherXZ - uWeatherCar, uSnowAxis );
	float placeU = clamp( ( placeLead - uPlaceStart ) / max( uPlaceEnd - uPlaceStart, 0.001 ), 0.0, 1.0 );
	diffuseColor.rgb = mix( uPlaceFrom, uPlaceTo, placeU * placeU * ( 3.0 - 2.0 * placeU ) );
}
`;
const PLACE_DECLARATIONS = /* glsl */ `
uniform vec3 uPlaceFrom;
uniform vec3 uPlaceTo;
uniform float uPlaceStart;
uniform float uPlaceEnd;
`;

// In the snow's block, after its mix: the light and dark bands across the world's z, soft at their
// edges and fading where a pixel covers much of a period. `bandFactor` of `speed-bands.ts` is the
// same formula, change both together. `uBand` holds the material's period, amount and share in snow.
const BANDS_DECLARATIONS = /* glsl */ `
uniform float uBandShift;
uniform float uBandShare;
uniform vec3 uBand;
`;
const BANDS_FRAGMENT = /* glsl */ `
	float bandU = ( vWeatherXZ.y + uBandShift ) / uBand.x;
	float bandW = max( fwidth( bandU ), 0.0001 );
	float bandLight = smoothstep( 0.25 - ${glslFloat(EDGE)} * bandW, 0.25 + ${glslFloat(EDGE)} * bandW, abs( fract( bandU ) - 0.5 ) );
	float bandNear = 1.0 - smoothstep( ${glslFloat(FADE_FROM)}, ${glslFloat(FADE_TO)}, bandW );
	diffuseColor.rgb *= 1.0 + uBandShare * uBand.y * mix( 1.0, uBand.z, snowCover ) * bandNear * ( 2.0 * bandLight - 1.0 );
`;

// After <color_fragment>: the diffuse colour (map and vertex colours included, before the lights)
// mixed toward the material's snow tint by the snow's cover at the place: `coverAhead` of
// `weather-look.ts`, change both together (spec 018 FR-003).
const snowFragment = (bands: boolean): string => /* glsl */ `
{
	float snowLead = clamp( dot( vWeatherXZ - uWeatherCar, uSnowAxis ), 0.0, ${glslFloat(SNOW_REACH)} ) * ${glslFloat(SNOW_SLOPE)};
	float snowCover = clamp( min( uSnowArriving + snowLead, uSnowLeaving - snowLead ), 0.0, 1.0 );
	diffuseColor.rgb = mix( diffuseColor.rgb, uSnowTint, min( snowCover * uSnowMix, 1.0 ) );
${bands ? BANDS_FRAGMENT : ''}}
`;

// At <fog_fragment>, after the lights and the output conversion, so the fog wins over the beam
// (research R5): the share by the ground distance from the car's centre.
const fogShare = (clear: number, hidden: number): string => /* glsl */ `
float weatherFog = uFogAmount * clamp( ( length( vWeatherXZ - uWeatherCar ) - ${glslFloat(clear)} ) / ${glslFloat(hidden - clear)}, 0.0, 1.0 );
`;
const fogFragment = (fog: FogMode, clear: number, hidden: number): string => {
  if (fog === 'none') return '';
  const share = fogShare(clear, hidden);
  return fog === 'mix'
    ? `${share}gl_FragColor.rgb = mix( gl_FragColor.rgb, uFogColor, weatherFog );\n`
    : `${share}gl_FragColor.a *= 1.0 - weatherFog;\n`;
};

// Replaces <project_vertex>: the same transforms, split at the world position so the drop applies
// in world space, to `gl_Position` only. `mvPosition`, which Three's lights read as the fragment's
// view position, stays the flat world's, so a light with a place (the headlight beam, spec 008
// research R3) lights the road where the rules have it; the shadow chunks keep their unbent world
// position too (the drop near the car, where the shadow falls, is a few centimetres).
const PROJECT_VERTEX = /* glsl */ `
vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_BATCHING
	mvPosition = batchingMatrix * mvPosition;
#endif
#ifdef USE_INSTANCING
	mvPosition = instanceMatrix * mvPosition;
#endif
vec4 bendWorld = modelMatrix * mvPosition;
vWeatherXZ = bendWorld.xz;
mvPosition = viewMatrix * bendWorld;
float bendF = dot( bendWorld.xz - uBendOrigin, uBendHeading );
bendWorld.y -= bendF * bendF / ( 2.0 * uBendRadius );
gl_Position = projectionMatrix * ( viewMatrix * bendWorld );
`;

/** Materials already patched; a material shared by several meshes is bent once. */
const bent = new WeakSet<Material>();

/**
 * Makes `material` draw on the curved ground, under the snow and the fog (spec 009): both terms
 * are compiled in from the first frame and do nothing while their uniforms are 0, so no program is
 * compiled when the weather comes. `weather.snow` gives the material's snow tint (none by default),
 * `weather.fog` how the fog covers it (`mix` by default). Meshes using it must set
 * `frustumCulled = false`: their unbent bounds can lie outside the view while the bent vertices
 * are inside it. Calling it again on the same material does nothing (a model's meshes may share
 * one material).
 */
export function applyBend(
  material: Material,
  uniforms: BendUniforms,
  weather: WeatherOptions = {},
): void {
  if (bent.has(material)) return;
  bent.add(material);
  const fog = weather.fog ?? 'mix';
  const clear = weather.fogReach?.clear ?? FOG_CLEAR;
  const hidden = weather.fogReach?.hidden ?? FOG_HIDDEN;
  const reach = weather.fogReach === undefined ? '' : `-${clear}-${hidden}`;
  const place = weather.place;
  const glow = weather.glow;
  const bands = weather.bands;
  const key = `${material.customProgramCacheKey()}|dawn-bend|fog-${fog}${reach}${place ? '|place' : ''}${glow ? '|glow' : ''}${bands ? '|bands' : ''}`;
  const fogGlsl = fogFragment(fog, clear, hidden);
  // This material's own snow tint, in linear values like its diffuse colour.
  const own = {
    uSnowTint: { value: linearOf(weather.snow?.tint ?? 0xffffff) },
    uSnowMix: { value: weather.snow?.mix ?? 0 },
    ...(bands ? { uBand: { value: new Vector3(bands.period, bands.amount, bands.inSnow) } } : {}),
  };
  const previous = material.onBeforeCompile.bind(material);
  material.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms, renderer) => {
    previous(shader, renderer);
    Object.assign(shader.uniforms, uniforms, own, place ?? {}, glow ?? {});
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>\n${DECLARATIONS}${glow ? 'attribute vec2 aPaint;\nvarying float vGlowShare;\n' : ''}`,
      )
      .replace('#include <project_vertex>', PROJECT_VERTEX);
    if (glow) {
      shader.vertexShader = shader.vertexShader.replace(
        '#include <color_vertex>',
        GLOW_COLOR_VERTEX,
      );
    }
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\n${FRAGMENT_DECLARATIONS}${bands ? BANDS_DECLARATIONS : ''}${place ? PLACE_DECLARATIONS : ''}${glow ? 'uniform float uGlow;\nuniform vec3 uGlowColor;\nvarying float vGlowShare;\n' : ''}`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>\n${place ? PLACE_FRAGMENT : ''}${snowFragment(bands !== undefined)}`,
      )
      .replace(
        '#include <fog_fragment>',
        `${glow ? GLOW_FRAGMENT : ''}#include <fog_fragment>\n${fogGlsl}`,
      );
  };
  material.customProgramCacheKey = () => key;
  material.needsUpdate = true;
}
