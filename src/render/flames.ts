/**
 * The nitro's flames (spec 033 FR-005, FR-007; plan D13): two additive cones at a car's exhaust,
 * pointing back, a hot inner cone in each, and one soft glow between them. Light, not a surface,
 * so they take the lamps' warm colours. Made once per car (the player's and each ghost slot) and
 * hidden while unused; `set` only scales and shows them, so nothing is created per frame.
 */
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  ConeGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  Points,
  PointsMaterial,
} from 'three';
import { swatch } from '../assets/palette';
import { applyBend, type BendUniforms, type WeatherOptions } from './bend';
import { radialTexture } from './lamp-meshes';

/** The flames' full length and radius behind the exhaust, in metres. */
const FLAME_LENGTH = 1.1;
const FLAME_RADIUS = 0.16;
/** The two exhausts: metres each side of the car's centre line, and above the ground. */
const EXHAUST_SIDE = 0.32;
const EXHAUST_HEIGHT = 0.32;
const GLOW_SIZE = 2.4;

export interface Flames {
  /** In the car's own frame: +Z forward, standing on y = 0. */
  readonly group: Group;
  /**
   * Shows the flames at `size` (0 hides them) behind a car `length` metres long, with the glow or
   * not, at the opacity given; `tick` makes them flicker.
   */
  set(size: number, length: number, glow: boolean, tick: number, opacity?: number): void;
  /** The size as drawn, 0 when hidden. */
  size(): number;
}

export function createFlames(uniforms: BendUniforms, options: WeatherOptions = {}): Flames {
  const group = new Group();
  group.visible = false;
  const material = (colour: number) => {
    const m = new MeshBasicMaterial({
      color: colour,
      transparent: true,
      blending: AdditiveBlending,
      depthWrite: false,
    });
    applyBend(m, uniforms, options);
    return m;
  };
  const outer = material(swatch('amber'));
  const inner = material(swatch('glow'));
  // A cone along −Z with its base at the origin (the exhaust) and its tip FLAME_LENGTH behind.
  const cone = (radius: number) => {
    const g = new ConeGeometry(radius, FLAME_LENGTH, 10, 1, true);
    g.rotateX(-Math.PI / 2);
    g.translate(0, 0, -FLAME_LENGTH / 2);
    return g;
  };
  const outerCone = cone(FLAME_RADIUS);
  const innerCone = cone(FLAME_RADIUS * 0.5);
  const jets: Group[] = [];
  for (const side of [-1, 1]) {
    const jet = new Group();
    jet.position.set(side * EXHAUST_SIDE, EXHAUST_HEIGHT, 0);
    const a = new Mesh(outerCone, outer);
    const b = new Mesh(innerCone, inner);
    b.scale.set(1, 1, 0.7);
    for (const mesh of [a, b]) {
      mesh.frustumCulled = false;
      mesh.renderOrder = 4;
      jet.add(mesh);
    }
    jets.push(jet);
    group.add(jet);
  }
  const glowGeometry = new BufferGeometry();
  glowGeometry.setAttribute('position', new BufferAttribute(new Float32Array(3), 3));
  const glowMaterial = new PointsMaterial({
    size: GLOW_SIZE,
    sizeAttenuation: true,
    map: radialTexture(),
    color: swatch('amber'),
    transparent: true,
    blending: AdditiveBlending,
    depthWrite: false,
  });
  applyBend(glowMaterial, uniforms, { ...options, fog: options.fog === 'none' ? 'none' : 'fade' });
  const glowPoints = new Points(glowGeometry, glowMaterial);
  glowPoints.frustumCulled = false;
  glowPoints.position.set(0, EXHAUST_HEIGHT, 0);
  group.add(glowPoints);
  let drawn = 0;

  return {
    group,
    set(size, length, glow, tick, opacity = 1) {
      drawn = size > 0 ? size : 0;
      group.visible = drawn > 0;
      if (!group.visible) return;
      const back = -length / 2;
      // A flicker of ±12 % in length, from the drawn tick (two beats, so it never repeats evenly).
      const flicker = 1 + 0.08 * Math.sin(tick * 1.9) + 0.04 * Math.sin(tick * 4.7);
      for (const jet of jets) {
        jet.position.z = back;
        jet.scale.set(size, size, size * flicker);
      }
      glowPoints.position.z = back - 0.3;
      glowPoints.visible = glow;
      glowMaterial.opacity = 0.8 * size * opacity;
      outer.opacity = 0.85 * opacity;
      inner.opacity = opacity;
    },
    size: () => drawn,
  };
}
