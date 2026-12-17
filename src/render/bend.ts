import {
  Vector2,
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
  };
}

const DECLARATIONS = /* glsl */ `
uniform float uBendRadius;
uniform vec2 uBendOrigin;
uniform vec2 uBendHeading;
`;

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
mvPosition = viewMatrix * bendWorld;
float bendF = dot( bendWorld.xz - uBendOrigin, uBendHeading );
bendWorld.y -= bendF * bendF / ( 2.0 * uBendRadius );
gl_Position = projectionMatrix * ( viewMatrix * bendWorld );
`;

/** Materials already patched; a material shared by several meshes is bent once. */
const bent = new WeakSet<Material>();

/**
 * Makes `material` draw on the curved ground. Meshes using it must set `frustumCulled = false`:
 * their unbent bounds can lie outside the view while the bent vertices are inside it. Calling it
 * again on the same material does nothing (a model's meshes may share one material).
 */
export function applyBend(material: Material, uniforms: BendUniforms): void {
  if (bent.has(material)) return;
  bent.add(material);
  const key = `${material.customProgramCacheKey()}|dawn-bend`;
  const previous = material.onBeforeCompile.bind(material);
  material.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms, renderer) => {
    previous(shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${DECLARATIONS}`)
      .replace('#include <project_vertex>', PROJECT_VERTEX);
  };
  material.customProgramCacheKey = () => key;
  material.needsUpdate = true;
}
