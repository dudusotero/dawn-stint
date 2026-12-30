/**
 * The other players of an online room as ghosts (spec 013 FR-004; research R12): the model of each
 * player's car (spec 022 FR-007) in their colour, unlit (so the night does not darken it), translucent, with a soft
 * additive glow on the ground, and bent with no fog (so the fog does not hide it). The seven glows are
 * created at load and seven clones of a model when it arrives, sharing the geometries of the car
 * driven. Each slot always shows one model, parked under the ground while unused, so no program,
 * geometry or texture is created when a ghost appears or changes car. They cast no shadow and no rule
 * reads them.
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
import type { CarId } from '../assets/cars';
import { applyBend, type BendUniforms } from './bend';
import type { CentreLineSamples } from '../core/road-path';
import { pointAt, type RoadPoint } from './props';
import { ROAD_LAYOUT, startCarPlace } from '../core/road';
import { createFlames, type Flames } from './flames';
import { flameSize } from './nitro-look';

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
  /** How much of its car and flames shows, 0 to 1: less over the viewer's own car. Its glow stays. */
  readonly share?: number;
  /** The player's car; another one is drawn until its model arrives. */
  readonly car: CarId;
  /** The speed of its status, m/s: flames above 200 km/h shown (spec 033 FR-007). */
  readonly speed?: number;
}

export interface Ghosts {
  readonly group: Group;
  /** The model of `car` has arrived: every slot can show it from now on. Called before it is posed. */
  add(car: CarId, model: Object3D): void;
  /** Places `list` (at most `MAX_GHOSTS`) on the road of `samples`; parks the rest. */
  update(list: readonly GhostDraw[], samples: CentreLineSamples, tick?: number): void;
  /** Each slot's world position (around the floating origin), or null when not drawn. */
  places(): readonly (Vector3 | null)[];
  /** Each slot's opacity as drawn. */
  opacities(): readonly number[];
  /** The car each slot is drawn with, or null when it is not drawn. */
  cars(): readonly (CarId | null)[];
  /** Each slot's flames as drawn, 0 to 1 (spec 033). */
  flames(): readonly number[];
  /** Reduce effects: smaller flames with no glow. */
  setReduced(on: boolean): void;
}

const FLAME_LENGTH = startCarPlace(ROAD_LAYOUT).length;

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
  /** Each slot's clones by car, the one it shows, and the car drawn now. */
  const clones: Map<CarId, Object3D>[] = [];
  const shown: (CarId | null)[] = [];
  const cars: (CarId | null)[] = [];
  const flames: Flames[] = [];
  const flameSizes: number[] = [];
  let reduced = false;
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
    const flame = createFlames(uniforms, { fog: 'none' });
    slot.add(flame.group);
    flames.push(flame);
    flameSizes.push(0);
    slot.position.set(0, PARKED_Y, 0);
    group.add(slot);
    slots.push(slot);
    drawn.push(null);
    vectors.push(new Vector3());
    opacity.push(0);
    clones.push(new Map());
    shown.push(null);
    cars.push(null);
  }

  /** Slot `i` shows `car`, or goes on with the one it has while that model is not here. */
  function show(i: number, car: CarId): void {
    const models = clones[i] as Map<CarId, Object3D>;
    const now = shown[i] ?? null;
    if (now === car || !models.has(car)) return;
    if (now !== null) (models.get(now) as Object3D).visible = false;
    (models.get(car) as Object3D).visible = true;
    shown[i] = car;
  }

  const point: RoadPoint = { x: 0, z: 0, sin: 0, cos: 1 };

  return {
    group,
    add(car, model) {
      slots.forEach((slot, i) => {
        const clone = model.clone();
        clone.visible = false;
        clone.traverse((node) => {
          if (!(node instanceof Mesh)) return;
          node.material = bodies[i] as MeshBasicMaterial;
          node.castShadow = false;
          node.receiveShadow = false;
          node.frustumCulled = false;
          node.renderOrder = 3;
        });
        slot.add(clone);
        (clones[i] as Map<CarId, Object3D>).set(car, clone);
        if (shown[i] === null) show(i, car);
      });
    },
    update(list, samples, tick = 0) {
      for (let i = 0; i < MAX_GHOSTS; i++) {
        const slot = slots[i] as Group;
        const ghost = list[i];
        if (!ghost || !pointAt(samples, ghost.distance, point)) {
          slot.position.set(0, PARKED_Y, 0);
          drawn[i] = null;
          opacity[i] = 0;
          cars[i] = null;
          flameSizes[i] = 0;
          continue;
        }
        const x = point.x + ghost.offset * point.cos;
        const z = point.z - ghost.offset * point.sin;
        slot.position.set(x, 0, z);
        slot.rotation.set(0, ghost.heading, 0);
        const body = bodies[i] as MeshBasicMaterial;
        body.color.setHex(ghost.color, SRGBColorSpace);
        const share = ghost.share ?? 1;
        body.opacity = ghost.opacity * share;
        body.visible = share > 0;
        const glow = (glows[i] as Mesh).material as MeshBasicMaterial;
        glow.color.setHex(ghost.color, SRGBColorSpace);
        glow.opacity = ghost.opacity * GLOW_OPACITY_SHARE;
        drawn[i] = (vectors[i] as Vector3).set(x, 0, z);
        opacity[i] = ghost.opacity;
        const flame = flames[i] as Flames;
        flame.set(
          flameSize(ghost.speed ?? 0, reduced),
          FLAME_LENGTH,
          !reduced,
          tick,
          ghost.opacity * share,
        );
        flameSizes[i] = flame.size();
        show(i, ghost.car);
        cars[i] = shown[i] ?? null;
      }
    },
    places: () => drawn,
    opacities: () => opacity,
    cars: () => cars,
    flames: () => flameSizes,
    setReduced(on) {
      reduced = on;
    },
  };
}
