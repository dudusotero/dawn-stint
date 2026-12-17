import {
  AdditiveBlending,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  DataTexture,
  DynamicDrawUsage,
  InstancedMesh,
  LinearFilter,
  Matrix4,
  MeshBasicMaterial,
  Points,
  PointsMaterial,
  Quaternion,
  RGBAFormat,
  SRGBColorSpace,
  Vector3,
} from 'three';
import { applyBend, type BendUniforms } from './bend';
import type { Rgb } from './day-sky';
import {
  LAMP_DEPTH,
  glowColour,
  headColour,
  lampPlaces,
  tailColour,
  type LampPlace,
} from './lamps';

/** A glow's size in metres (Three's attenuated point size). */
const GLOW_SIZE = 1.2;
/** How far behind (or ahead of) its lamp a glow sits, metres. */
const GLOW_OUT = 0.08;
/** Lamps waiting for use stand this far below the ground. */
const PARKED_Y = -1000;

/** The lamps of every vehicle drawn: one instanced mesh and one points object (research R6). */
export interface LampMeshes {
  readonly mesh: InstancedMesh;
  readonly glow: Points;
  /** Starts a frame's lamps. */
  begin(): void;
  /**
   * Adds a vehicle's lamps: standing at (x, z) around the floating origin, turned by `yaw`, its
   * drawn footprint `length` × `width` and `height` tall; tail lights at the night `share` (the
   * brake's colour while `braking`), and headlights when `head`.
   */
  add(
    x: number,
    z: number,
    yaw: number,
    length: number,
    width: number,
    height: number,
    share: number,
    braking: boolean,
    head: boolean,
  ): void;
  /** Ends the frame: only the lamps added are drawn. */
  end(): void;
  /**
   * Reduce effects: the glow drawn or not from now on. It is drawn in the first frame whatever
   * this says, so showing it later uploads nothing.
   */
  setGlow(on: boolean): void;
  glowOn(): boolean;
}

/** A radial gradient, white in the middle to black at the rim (the glow's additive shape). */
function radialTexture(): DataTexture {
  const size = 32;
  const data = new Uint8Array(size * size * 4);
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const dx = (i + 0.5) / size - 0.5;
      const dy = (j + 0.5) / size - 0.5;
      const r = Math.min(1, Math.sqrt(dx * dx + dy * dy) * 2);
      const k = (1 - r) * (1 - r);
      const value = Math.round(255 * k);
      data.set([value, value, value, 255], (j * size + i) * 4);
    }
  }
  const texture = new DataTexture(data, size, size, RGBAFormat);
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Creates the lamps for at most `maxLamps` lamps. Both objects are bent with the ground, never
 * culled, and drawn from the first frame with the lamps added then; afterwards a frame changes only
 * matrices, colours, positions and the two counts, so nothing is created or uploaded anew.
 */
export function createLampMeshes(uniforms: BendUniforms, maxLamps: number): LampMeshes {
  const material = new MeshBasicMaterial({ color: 0xffffff });
  applyBend(material, uniforms);
  const mesh = new InstancedMesh(new BoxGeometry(1, 1, 1), material, maxLamps);
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  mesh.frustumCulled = false;
  const black = new Color(0, 0, 0);
  const parked = new Matrix4().makeTranslation(0, PARKED_Y, 0);
  for (let i = 0; i < maxLamps; i++) {
    mesh.setMatrixAt(i, parked);
    // Creates the instance colour attribute before the first draw (no recompile later).
    mesh.setColorAt(i, black);
  }
  mesh.instanceColor?.setUsage(DynamicDrawUsage);

  const positions = new BufferAttribute(new Float32Array(maxLamps * 3), 3);
  positions.setUsage(DynamicDrawUsage);
  const colours = new BufferAttribute(new Float32Array(maxLamps * 3), 3);
  colours.setUsage(DynamicDrawUsage);
  const glowGeometry = new BufferGeometry();
  glowGeometry.setAttribute('position', positions);
  glowGeometry.setAttribute('color', colours);
  const glowMaterial = new PointsMaterial({
    size: GLOW_SIZE,
    sizeAttenuation: true,
    map: radialTexture(),
    vertexColors: true,
    transparent: true,
    blending: AdditiveBlending,
    depthWrite: false,
  });
  // Additive: the fog fades the glow out instead of painting it (spec 009 research R5).
  applyBend(glowMaterial, uniforms, { fog: 'fade' });
  const glow = new Points(glowGeometry, glowMaterial);
  glow.frustumCulled = false;
  let glowWanted = true;
  // The glow is drawn in the first frame whatever `glowWanted` says.
  let primed = false;

  let count = 0;
  const matrix = new Matrix4();
  const position = new Vector3();
  const rotation = new Quaternion();
  const up = new Vector3(0, 1, 0);
  const scale = new Vector3();
  const colour = new Color();
  const lampRgb = { r: 0, g: 0, b: 0 };
  const glowRgb = { r: 0, g: 0, b: 0 };

  function lamp(
    x: number,
    z: number,
    sin: number,
    cos: number,
    place: LampPlace,
    lampColour: Rgb,
    glowColourOf: Rgb,
  ): void {
    if (count >= maxLamps) return;
    // The vehicle's frame turned by its yaw: local x → (cos, −sin), local z → (sin, cos).
    const wx = x + place.x * cos + place.z * sin;
    const wz = z - place.x * sin + place.z * cos;
    position.set(wx, place.y, wz);
    scale.set(place.width, place.height, LAMP_DEPTH);
    matrix.compose(position, rotation, scale);
    mesh.setMatrixAt(count, matrix);
    colour.setRGB(lampColour.r, lampColour.g, lampColour.b, SRGBColorSpace);
    mesh.setColorAt(count, colour);
    const out = place.z > 0 ? GLOW_OUT : -GLOW_OUT;
    positions.setXYZ(count, wx + out * sin, place.y, wz + out * cos);
    colour.setRGB(glowColourOf.r, glowColourOf.g, glowColourOf.b, SRGBColorSpace);
    colours.setXYZ(count, colour.r, colour.g, colour.b);
    count += 1;
  }

  return {
    mesh,
    glow,
    begin() {
      count = 0;
    },
    add(x, z, yaw, length, width, height, share, braking, head) {
      const sin = Math.sin(yaw);
      const cos = Math.cos(yaw);
      rotation.setFromAxisAngle(up, yaw);
      tailColour(share, braking, lampRgb);
      glowColour('tail', share, braking, glowRgb);
      for (const place of lampPlaces(length, width, height, 'rear')) {
        lamp(x, z, sin, cos, place, lampRgb, glowRgb);
      }
      if (!head) return;
      headColour(share, lampRgb);
      glowColour('head', share, false, glowRgb);
      for (const place of lampPlaces(length, width, height, 'front')) {
        lamp(x, z, sin, cos, place, lampRgb, glowRgb);
      }
    },
    end() {
      mesh.count = count;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      glowGeometry.setDrawRange(0, count);
      positions.needsUpdate = true;
      colours.needsUpdate = true;
      glow.visible = glowWanted || !primed;
      primed = true;
    },
    setGlow(on) {
      glowWanted = on;
      if (primed) glow.visible = on;
    },
    glowOn: () => glowWanted,
  };
}
