/**
 * The other players of an online room as ghosts (spec 013 FR-004; research R12): the player car's
 * model in each player's colour, unlit (so the night does not darken it), translucent, with a soft
 * additive glow on the ground, and bent with no fog (so the fog does not hide it). Seven clones and
 * their glows are created at load and parked under the ground, drawn from the first frame, so no
 * program, geometry or texture is created when the first ghost appears. They cast no shadow and no
 * rule reads them.
 */
import {
  AdditiveBlending,
  DataTexture,
  Group,
  LinearFilter,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  RGBAFormat,
  SRGBColorSpace,
  Vector3,
  type Object3D,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { ASSETS } from '../assets/manifest';
import { applyBend, type BendUniforms } from './bend';
import type { CentreLineSamples } from '../core/road-path';
import { pointAt, type RoadPoint } from './props';

export const MAX_GHOSTS = 7;
const PARKED_Y = -1000;
/** The glow on the ground: a little longer and wider than the car. */
const GLOW_LENGTH = 6.4;
const GLOW_WIDTH = 3.4;
const GLOW_OPACITY_SHARE = 0.9;

/** One ghost to draw this frame. */
export interface GhostDraw {
  readonly distance: number;
  readonly offset: number;
  readonly heading: number;
  /** `0xRRGGBB` (sRGB). */
  readonly color: number;
  readonly opacity: number;
}

export interface Ghosts {
  readonly group: Group;
  /** Places `list` (at most `MAX_GHOSTS`) on the road of `samples`; parks the rest. */
  update(list: readonly GhostDraw[], samples: CentreLineSamples): void;
  /** Each slot's world position (around the floating origin), or null when not drawn. */
  places(): readonly (Vector3 | null)[];
  /** Each slot's opacity as drawn. */
  opacities(): readonly number[];
}

/** A round soft glow: white in the middle, fading to nothing at the edge. */
function glowTexture(): DataTexture {
  const size = 32;
  const data = new Uint8Array(size * size * 4);
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const dx = (i + 0.5) / size - 0.5;
      const dy = (j + 0.5) / size - 0.5;
      const r = Math.min(1, Math.sqrt(dx * dx + dy * dy) * 2);
      const k = 1 - r;
      const value = Math.round(255 * k * k);
      data.set([value, value, value, 255], (j * size + i) * 4);
    }
  }
  const texture = new DataTexture(data, size, size, RGBAFormat);
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

export function createGhosts(uniforms: BendUniforms): Ghosts {
  const group = new Group();
  const glowMap = glowTexture();
  const glowGeometry = new PlaneGeometry(GLOW_WIDTH, GLOW_LENGTH);
  glowGeometry.rotateX(-Math.PI / 2);
  const bodies: MeshBasicMaterial[] = [];
  const glows: Mesh[] = [];
  const slots: Group[] = [];
  const drawn: (Vector3 | null)[] = [];
  const vectors: Vector3[] = [];
  const opacity: number[] = [];
  for (let i = 0; i < MAX_GHOSTS; i++) {
    const body = new MeshBasicMaterial({ transparent: true, opacity: 0.5, depthWrite: false });
    applyBend(body, uniforms, { fog: 'none' });
    bodies.push(body);
    const glowMaterial = new MeshBasicMaterial({
      map: glowMap,
      transparent: true,
      blending: AdditiveBlending,
      depthWrite: false,
    });
    applyBend(glowMaterial, uniforms, { fog: 'none' });
    const glow = new Mesh(glowGeometry, glowMaterial);
    glow.position.y = 0.06;
    glow.frustumCulled = false;
    glow.renderOrder = 2;
    glows.push(glow);
    const slot = new Group();
    slot.add(glow);
    slot.position.set(0, PARKED_Y, 0);
    group.add(slot);
    slots.push(slot);
    drawn.push(null);
    vectors.push(new Vector3());
    opacity.push(0);
  }

  const source = ASSETS['car.player'];
  if (source.kind === 'gltf') {
    new GLTFLoader()
      .loadAsync(`${import.meta.env.BASE_URL}${source.url}`)
      .then((gltf) => {
        const model = gltf.scene;
        model.scale.setScalar(source.scale);
        slots.forEach((slot, i) => {
          const clone: Object3D = model.clone();
          clone.traverse((node) => {
            if (!(node instanceof Mesh)) return;
            node.material = bodies[i] as MeshBasicMaterial;
            node.castShadow = false;
            node.receiveShadow = false;
            node.frustumCulled = false;
            node.renderOrder = 3;
          });
          slot.add(clone);
        });
      })
      .catch((error: unknown) => {
        console.warn('The ghost model could not be loaded.', error);
      });
  }

  const point: RoadPoint = { x: 0, z: 0, sin: 0, cos: 1 };

  return {
    group,
    update(list, samples) {
      for (let i = 0; i < MAX_GHOSTS; i++) {
        const slot = slots[i] as Group;
        const ghost = list[i];
        if (!ghost || !pointAt(samples, ghost.distance, point)) {
          slot.position.set(0, PARKED_Y, 0);
          drawn[i] = null;
          opacity[i] = 0;
          continue;
        }
        const x = point.x + ghost.offset * point.cos;
        const z = point.z - ghost.offset * point.sin;
        slot.position.set(x, 0, z);
        slot.rotation.set(0, ghost.heading, 0);
        const body = bodies[i] as MeshBasicMaterial;
        body.color.setHex(ghost.color, SRGBColorSpace);
        body.opacity = ghost.opacity;
        const glow = (glows[i] as Mesh).material as MeshBasicMaterial;
        glow.color.setHex(ghost.color, SRGBColorSpace);
        glow.opacity = ghost.opacity * GLOW_OPACITY_SHARE;
        drawn[i] = (vectors[i] as Vector3).set(x, 0, z);
        opacity[i] = ghost.opacity;
      }
    },
    places: () => drawn,
    opacities: () => opacity,
  };
}
