import {
  Vector2,
  Vector3,
  type IUniform,
  type Material,
  type WebGLProgramParametersWithUniforms,
} from 'three';
import { BEND_RADIUS, ROTATION_DEG } from './framing';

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
   * The weather as drawn (spec 009, research R3 to R5), read by the same patch's fragment terms:
   * the car's centre on the flat ground (x, z), from which the fog's distances are measured and the
   * snow's front along `uSnowAxis` (the road's heading at the car, a unit vector on the ground).
   */
  readonly uWeatherCar: IUniform<Vector2>;
  readonly uSnowAxis: IUniform<Vector2>;
  /** The snow's cover is `uSnowBase + uSnowSign × smoothstep(front − 1, front + 1, along)`. */
  readonly uSnowFront: IUniform<number>;
  readonly uSnowBase: IUniform<number>;
  readonly uSnowSign: IUniform<number>;
  /** The fog's amount 0..1 and its clear and hidden distances in metres. */
  readonly uFogAmount: IUniform<number>;
  readonly uFogClear: IUniform<number>;
  readonly uFogHidden: IUniform<number>;
  /** The fog's colour in output (sRGB) values: it is mixed after the colour space conversion. */
  readonly uFogColor: IUniform<Vector3>;
}

/**
 * How the fog covers a material: `mix` toward its colour, `fade` its alpha (transparent overlays),
 * `none` not at all (the online ghosts, spec 013 FR-004).
 */
export type FogMode = 'mix' | 'fade' | 'none';

export interface WeatherOptions {
  /** The snow's colour for this material as an sRGB hex, and how far it is mixed in (0 for none). */
  readonly snow?: { readonly tint: number; readonly mix: number };
  readonly fog?: FogMode;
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
    uSnowFront: { value: 0 },
    uSnowBase: { value: 0 },
    uSnowSign: { value: 0 },
    uFogAmount: { value: 0 },
    uFogClear: { value: 60 },
    uFogHidden: { value: 60 },
    uFogColor: { value: new Vector3(0, 0, 0) },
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
uniform float uSnowFront;
uniform float uSnowBase;
uniform float uSnowSign;
uniform vec3 uSnowTint;
uniform float uSnowMix;
uniform float uFogAmount;
uniform float uFogClear;
uniform float uFogHidden;
uniform vec3 uFogColor;
`;

// After <color_fragment>: the diffuse colour (map and vertex colours included, before the lights)
// mixed toward the material's snow tint where the snow covers the ground (research R3, R4).
const SNOW_FRAGMENT = /* glsl */ `
{
	float snowAlong = dot( vWeatherXZ - uWeatherCar, uSnowAxis );
	float snowCover = uSnowBase + uSnowSign * smoothstep( uSnowFront - 1.0, uSnowFront + 1.0, snowAlong );
	diffuseColor.rgb = mix( diffuseColor.rgb, uSnowTint, clamp( snowCover, 0.0, 1.0 ) * uSnowMix );
}
`;

// At <fog_fragment>, after the lights and the output conversion, so the fog wins over the beam
// (research R5): the share by the ground distance from the car's centre.
const FOG_SHARE = /* glsl */ `
float weatherFog = uFogAmount * clamp( ( length( vWeatherXZ - uWeatherCar ) - uFogClear ) / max( uFogHidden - uFogClear, 0.000001 ), 0.0, 1.0 );
`;
const FOG_FRAGMENT: Record<FogMode, string> = {
  mix: `${FOG_SHARE}gl_FragColor.rgb = mix( gl_FragColor.rgb, uFogColor, weatherFog );\n`,
  fade: `${FOG_SHARE}gl_FragColor.a *= 1.0 - weatherFog;\n`,
  none: '',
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
  const key = `${material.customProgramCacheKey()}|dawn-bend|fog-${fog}`;
  // This material's own snow tint, in linear values like its diffuse colour.
  const own = {
    uSnowTint: { value: linearOf(weather.snow?.tint ?? 0xffffff) },
    uSnowMix: { value: weather.snow?.mix ?? 0 },
  };
  const previous = material.onBeforeCompile.bind(material);
  material.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms, renderer) => {
    previous(shader, renderer);
    Object.assign(shader.uniforms, uniforms, own);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${DECLARATIONS}`)
      .replace('#include <project_vertex>', PROJECT_VERTEX);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${FRAGMENT_DECLARATIONS}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${SNOW_FRAGMENT}`)
      .replace('#include <fog_fragment>', `#include <fog_fragment>\n${FOG_FRAGMENT[fog]}`);
  };
  material.customProgramCacheKey = () => key;
  material.needsUpdate = true;
}
