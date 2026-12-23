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
  lightBarColour,
  signalColour,
  signalPlaces,
  tailColour,
  type LampPlace,
} from './lamps';
import { lightBarPlaces } from './police-look';

/** A glow's size in metres (Three's attenuated point size). */
const GLOW_SIZE = 1.2;
/**
 * A turn signal's glow in metres (spec 025 FR-006): twice a tail light's, so it reads by day on a
 * phone.
 */
export const SIGNAL_GLOW_SIZE = 2.4;
/** How far behind (or ahead of) its lamp a glow sits, metres. */
const GLOW_OUT = 0.08;
/** Lamps waiting for use stand this far below the ground. */
const PARKED_Y = -1000;

/** The lamps of every vehicle drawn: one instanced mesh and one points object (research R6). */
export interface LampMeshes {
  readonly mesh: InstancedMesh;
  readonly glow: Points;
  /** The turn signals' glow (spec 025): never hidden by Reduce effects. */
  readonly signalGlow: Points;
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
  /**
   * Adds a vehicle's turn signal (spec 025): two amber lamps on its `side`, standing as for `add`,
   * and while `lit` their glow.
   */
  signal(
    x: number,
    z: number,
    yaw: number,
    length: number,
    width: number,
    height: number,
    side: 'left' | 'right',
    lit: boolean,
  ): void;
  /**
   * Adds a police car's light bar (spec 026): its red (left) and blue (right) halves, standing as
   * for `add`; `lit` names the half lit now, which glows like a turn signal, or null for a dark bar.
   */
  lightBar(
    x: number,
    z: number,
    yaw: number,
    length: number,
    width: number,
    height: number,
    lit: 'red' | 'blue' | null,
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
export function radialTexture(): DataTexture {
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

  const texture = radialTexture();
  /** A glow of `size` metres for at most `max` lamps, its buffers and its points. */
  function glowOf(size: number, max: number) {
    const positions = new BufferAttribute(new Float32Array(max * 3), 3);
    positions.setUsage(DynamicDrawUsage);
    const colours = new BufferAttribute(new Float32Array(max * 3), 3);
    colours.setUsage(DynamicDrawUsage);
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', positions);
    geometry.setAttribute('color', colours);
    const glowMaterial = new PointsMaterial({
      size,
      sizeAttenuation: true,
      map: texture,
      vertexColors: true,
      transparent: true,
      blending: AdditiveBlending,
      depthWrite: false,
    });
    // Additive: the fog fades the glow out instead of painting it (spec 009 research R5). Both
    // glows have the same setup, so they share one program.
    applyBend(glowMaterial, uniforms, { fog: 'fade' });
    const points = new Points(geometry, glowMaterial);
    points.frustumCulled = false;
    return { positions, colours, geometry, points, count: 0, max };
  }
  const tails = glowOf(GLOW_SIZE, maxLamps);
  const signals = glowOf(SIGNAL_GLOW_SIZE, maxLamps);
  const glow = tails.points;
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
    glowColourOf: Rgb | null,
    target: typeof tails,
  ): void {
    if (count >= maxLamps) return;
    // The vehicle's frame turned by its yaw: local x → (cos, −sin), local z → (sin, cos).
    const wx = x + place.x * cos + place.z * sin;
    const wz = z - place.x * sin + place.z * cos;
    position.set(wx, place.y, wz);
    scale.set(place.width, place.height, place.depth ?? LAMP_DEPTH);
    matrix.compose(position, rotation, scale);
    mesh.setMatrixAt(count, matrix);
    colour.setRGB(lampColour.r, lampColour.g, lampColour.b, SRGBColorSpace);
    mesh.setColorAt(count, colour);
    count += 1;
    if (glowColourOf === null || target.count >= target.max) return;
    // Out from the lamp's face: along the vehicle for an end lamp, across it for a side lamp.
    const along = place.depth === undefined ? (place.z > 0 ? GLOW_OUT : -GLOW_OUT) : 0;
    const across = place.depth === undefined ? 0 : place.x > 0 ? GLOW_OUT : -GLOW_OUT;
    target.positions.setXYZ(
      target.count,
      wx + along * sin + across * cos,
      place.y,
      wz + along * cos - across * sin,
    );
    colour.setRGB(glowColourOf.r, glowColourOf.g, glowColourOf.b, SRGBColorSpace);
    target.colours.setXYZ(target.count, colour.r, colour.g, colour.b);
    target.count += 1;
  }

  return {
    mesh,
    glow,
    signalGlow: signals.points,
    begin() {
      count = 0;
      tails.count = 0;
      signals.count = 0;
    },
    add(x, z, yaw, length, width, height, share, braking, head) {
      const sin = Math.sin(yaw);
      const cos = Math.cos(yaw);
      rotation.setFromAxisAngle(up, yaw);
      tailColour(share, braking, lampRgb);
      glowColour('tail', share, braking, glowRgb);
      for (const place of lampPlaces(length, width, height, 'rear')) {
        lamp(x, z, sin, cos, place, lampRgb, glowRgb, tails);
      }
      if (!head) return;
      headColour(share, lampRgb);
      glowColour('head', share, false, glowRgb);
      for (const place of lampPlaces(length, width, height, 'front')) {
        lamp(x, z, sin, cos, place, lampRgb, glowRgb, tails);
      }
    },
    signal(x, z, yaw, length, width, height, side, lit) {
      const sin = Math.sin(yaw);
      const cos = Math.cos(yaw);
      rotation.setFromAxisAngle(up, yaw);
      signalColour(lit, lampRgb);
      // The glow at full brightness by day and night alike, only while lit.
      signalColour(true, glowRgb);
      for (const place of signalPlaces(length, width, height, side)) {
        lamp(x, z, sin, cos, place, lampRgb, lit ? glowRgb : null, signals);
      }
    },
    lightBar(x, z, yaw, length, width, height, lit) {
      const sin = Math.sin(yaw);
      const cos = Math.cos(yaw);
      rotation.setFromAxisAngle(up, yaw);
      const halves = ['red', 'blue'] as const;
      lightBarPlaces(length, width, height).forEach((place, i) => {
        const half = halves[i] as 'red' | 'blue';
        const on = lit === half;
        lightBarColour(half, on, lampRgb);
        lamp(x, z, sin, cos, place, lampRgb, null, signals);
        if (!on || signals.count >= signals.max) return;
        // The glow just above the lit half, by day and night alike (a warning, like the signals).
        signals.positions.setXYZ(
          signals.count,
          x + place.x * cos + place.z * sin,
          place.y + place.height,
          z - place.x * sin + place.z * cos,
        );
        colour.setRGB(lampRgb.r, lampRgb.g, lampRgb.b, SRGBColorSpace);
        signals.colours.setXYZ(signals.count, colour.r, colour.g, colour.b);
        signals.count += 1;
      });
    },
    end() {
      mesh.count = count;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      // The first frame draws one parked signal glow, so its buffers are uploaded at load.
      if (!primed && signals.count === 0) {
        signals.positions.setXYZ(0, 0, PARKED_Y, 0);
        signals.colours.setXYZ(0, 0, 0, 0);
        signals.count = 1;
      }
      for (const target of [tails, signals]) {
        target.geometry.setDrawRange(0, target.count);
        target.positions.needsUpdate = true;
        target.colours.needsUpdate = true;
      }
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
