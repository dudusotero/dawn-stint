import {
  Box3,
  DataTexture,
  DoubleSide,
  LinearFilter,
  Group,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  RGBAFormat,
  Vector3,
  type Material,
  type Object3D,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { ASSETS, type Repaint, type VisualKey } from '../assets/manifest';
import { curvatureAt, type CentreLineSamples, type RoadPath } from '../core/road-path';
import {
  VEHICLE_SIZE,
  trafficBetween,
  vehicleOffset,
  type TrafficPlan,
  type VehicleKind,
} from '../core/traffic';
import { applyBend, type BendUniforms } from './bend';
import { pointAt, type RoadPoint } from './props';
import { repaintModel } from './repaint';
import type { Vec3 } from './framing';
import { TRAFFIC_DRAW_WINDOW, VEHICLE_POOL_PER_MODEL } from './traffic-window';
import { shadowOpacity, vehicleShadow, type ShadowShape } from './vehicle-shadow';
import { footprintScale, modelIndex } from './vehicle-fit';
import { trafficLean, wheelRevs } from './lively';
import { centreWheels, partsOf, poseParts, wheelRadius, type CarParts } from './wheels';

/** A vehicle of the last draw, with what was drawn of it. */
export interface DrawnVehicle {
  readonly id: number;
  readonly kind: VehicleKind;
  /** The model's file name, e.g. `van.glb`. */
  readonly model: string;
  /** The drawn footprint in metres, from the scaled model's box. */
  readonly length: number;
  readonly width: number;
  /** The lively details as drawn (spec 010 contract): lane speed, wheels, lean and its source. */
  readonly speed: number;
  readonly wheels: { readonly revPerSecond: number; readonly radius: number };
  readonly lean: number;
  readonly lateralAccel: number;
  /** Its place across the road as drawn, metres (spec 025). */
  readonly offset: number;
  /** Its turn signal as drawn, or null (spec 025). */
  readonly signal: { readonly side: 'left' | 'right'; readonly lit: boolean } | null;
}

/** Where a vehicle of the last draw stands, around the floating origin, for its lamps and the beam. */
export interface PlacedVehicle {
  readonly x: number;
  readonly z: number;
  /** Rotation about +Y: the vehicle faces (sin yaw, cos yaw). */
  readonly yaw: number;
  readonly length: number;
  readonly width: number;
  readonly height: number;
  /** Road distance of its centre and its lane offset, for its tracks in the snow. */
  readonly s: number;
  readonly offset: number;
  /** Its turn signal now, or null (spec 025). */
  readonly signal: 'left' | 'right' | null;
  readonly lit: boolean;
}

export interface Vehicles {
  readonly group: Group;
  /**
   * Places the vehicles of `plan` at `tick` whose centres lie in the draw window around the car at
   * `distance`, on the centre line's `samples` (relative to the anchor). Null draws none.
   */
  update(
    plan: TrafficPlan | null,
    tick: number,
    distance: number,
    samples: CentreLineSamples,
    path: RoadPath,
  ): void;
  /**
   * Lays every drawn vehicle's shadow on the ground for a key light in `direction` (a unit vector
   * toward the light) of `strength` 0..1, as dark as the key light's share of the ground's light
   * and faded by the sky's shadow `visibility`; called after `update`.
   */
  shade(direction: Vec3, strength: number, visibility: number): void;
  drawnVehicles(): readonly DrawnVehicle[];
  /**
   * The places of `drawnVehicles()`, in the same order: the first `drawnVehicles().length` entries
   * (records reused and rewritten in place by `update`, so nothing is allocated per frame).
   */
  places(): readonly PlacedVehicle[];
  /**
   * Reduce effects (spec 008 FR-007): hides the soft shadows from the next `update` on. They were
   * drawn with the clones in the first frames, so showing them again uploads nothing.
   */
  setShadows(on: boolean): void;
  /** Whether the soft shadows are drawn. */
  shadowsOn(): boolean;
}

interface Model {
  readonly file: string;
  readonly clones: readonly Object3D[];
  /** Each clone's wheels and body, in the same order. */
  readonly parts: readonly CarParts[];
  /** The wheels' drawn radius in metres. */
  readonly radius: number;
  /** One shadow per clone, in the same order. */
  readonly shadows: readonly Mesh[];
  readonly length: number;
  readonly width: number;
  readonly height: number;
  used: number;
}

const KEYS: Readonly<Record<VehicleKind, VisualKey>> = {
  car: 'vehicle.car',
  van: 'vehicle.van',
  truck: 'vehicle.truck',
};

/** Clones waiting for their first draw stand this far below the ground. */
const PARKED_Y = -1000;

function setOf(kind: VehicleKind) {
  const source = ASSETS[KEYS[kind]];
  if (source.kind !== 'gltf-set') throw new Error(`${KEYS[kind]} must be a glTF set`);
  return source;
}

const urlsOf = (kind: VehicleKind): readonly string[] => setOf(kind).urls;
const repaintOf = (kind: VehicleKind, url: string): Repaint | undefined =>
  setOf(kind).repaints?.[url];

/** The most vehicles drawn at once: every clone of every model of the manifest. */
export const MAX_DRAWN_VEHICLES =
  (['car', 'van', 'truck'] as const).reduce((n, kind) => n + urlsOf(kind).length, 0) *
  VEHICLE_POOL_PER_MODEL;

/** Height of the shadows above the ground: over the road surface (0.02) and its lines (0.04). */
const SHADOW_LIFT = 0.05;

/** Cells per side of a shadow's square (see `shadowGeometry`). */
const SHADOW_CELLS = 8;

/** A soft rectangle: opaque in the middle, fading to nothing over the outer fifth of each side. */
function softRectangle(): DataTexture {
  const size = 32;
  const data = new Uint8Array(size * size * 4);
  const fade = (t: number): number => {
    const edge = Math.min(t, 1 - t) / 0.2;
    const k = Math.min(1, Math.max(0, edge));
    return k * k * (3 - 2 * k);
  };
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const value = Math.round(255 * fade((i + 0.5) / size) * fade((j + 0.5) / size));
      data.set([value, value, value, 255], (j * size + i) * 4);
    }
  }
  const texture = new DataTexture(data, size, size, RGBAFormat);
  // Smooth steps on the long shadows of a low sun (a DataTexture defaults to nearest).
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

function materialsOf(mesh: Mesh): readonly Material[] {
  return Array.isArray(mesh.material) ? mesh.material : [mesh.material];
}

/**
 * The traffic as drawn: every model of the manifest's `vehicle.*` keys loaded once, fitted to its
 * kind's rule footprint (`footprintScale`) and cloned `VEHICLE_POOL_PER_MODEL` times, the clones
 * sharing the model's geometries and materials. Every clone is added at load and drawn once in the
 * first frame after it (parked under the ground), so every geometry and texture is uploaded then;
 * afterwards unused clones are hidden, which uploads nothing (lesson from #36). A model that fails
 * to load warns once and its vehicles are not drawn. Each clone has its shadow, a soft parallelogram
 * on the ground (`vehicle-shadow.ts`) created and parked with it, sharing one geometry, material and
 * texture: the key light's shadow map covers only the player's car, so the vehicles cast none there
 * and have their shadow wherever they are drawn. Presentation only: it reads the core's traffic.
 */
export function createVehicles(uniforms: BendUniforms): Vehicles {
  const group = new Group();
  const models: Record<VehicleKind, (Model | null)[]> = {
    car: urlsOf('car').map(() => null),
    van: urlsOf('van').map(() => null),
    truck: urlsOf('truck').map(() => null),
  };
  // Clones added since the last draw: drawn (parked) once, then hidden when unused.
  let primed = true;
  const drawn: DrawnVehicle[] = [];
  // Reused place records, one per drawn vehicle; `placedCount` of them are current.
  const places: {
    x: number;
    z: number;
    yaw: number;
    length: number;
    width: number;
    height: number;
    s: number;
    offset: number;
    signal: 'left' | 'right' | null;
    lit: boolean;
  }[] = [];
  let placedCount = 0;
  let shadowsOn = true;
  const point: RoadPoint = { x: 0, z: 0, sin: 0, cos: 1 };
  const loader = new GLTFLoader();
  // The shadows' shared geometry (a unit square on the ground), material and texture. The square is
  // cut in cells of at most 2 m for the longest shadow (6 m + the 10 m sweep), as the road's rows
  // are, so the bent ground's chords stay under the shadow's lift.
  const shadowGeometry = new PlaneGeometry(1, 1, SHADOW_CELLS, SHADOW_CELLS).rotateX(-Math.PI / 2);
  const shadowMaterial = new MeshBasicMaterial({
    color: 0x000000,
    alphaMap: softRectangle(),
    transparent: true,
    opacity: 0,
    depthWrite: false,
    // The shadow's matrix may mirror the square (its edges in either order), so both faces draw.
    side: DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  // A transparent overlay: the fog fades it out instead of painting it (spec 009 research R5).
  applyBend(shadowMaterial, uniforms, { fog: 'fade' });
  const shape: ShadowShape = { cx: 0, cz: 0, firstX: 0, firstZ: 0, secondX: 0, secondZ: 0 };

  async function load(kind: VehicleKind, index: number, url: string): Promise<void> {
    const gltf = await loader.loadAsync(`${import.meta.env.BASE_URL}${url}`);
    const scene = gltf.scene;
    repaintModel(scene, repaintOf(kind, url));
    scene.traverse((node) => {
      if (!(node instanceof Mesh)) return;
      // The vehicles' shadows are their own meshes (`shade`), not the key light's shadow map.
      node.castShadow = false;
      node.receiveShadow = true;
      // The bent vertices can lie outside the mesh's unbent bounds (bend.ts).
      node.frustumCulled = false;
      for (const material of materialsOf(node)) applyBend(material, uniforms);
    });
    const box = new Box3().setFromObject(scene);
    const size = box.getSize(new Vector3());
    const centre = box.getCenter(new Vector3());
    const rule = VEHICLE_SIZE[kind];
    const scale = footprintScale({ width: size.x, length: size.z }, rule);
    // The model centred on its footprint, standing on y = 0, inside a holder that is scaled.
    scene.position.set(-centre.x, -box.min.y, -centre.z);
    centreWheels(partsOf(scene));
    const template = new Group();
    template.add(scene);
    template.scale.set(scale.x, scale.y, scale.z);
    const radius = wheelRadius(template, partsOf(scene));
    const clones: Object3D[] = [];
    const parts: CarParts[] = [];
    const shadows: Mesh[] = [];
    for (let i = 0; i < VEHICLE_POOL_PER_MODEL; i++) {
      const shadow = new Mesh(shadowGeometry, shadowMaterial);
      shadow.matrixAutoUpdate = false;
      shadow.frustumCulled = false;
      shadow.matrix.makeTranslation(0, PARKED_Y, 0);
      shadow.visible = true;
      group.add(shadow);
      shadows.push(shadow);
      // `clone` shares the meshes' geometries and materials.
      const clone = i === 0 ? template : template.clone();
      clone.position.set(0, PARKED_Y, 0);
      clone.visible = true;
      group.add(clone);
      clones.push(clone);
      parts.push(partsOf(clone.children[0] as Object3D));
    }
    models[kind][index] = {
      file: url.slice(url.lastIndexOf('/') + 1),
      clones,
      parts,
      radius,
      shadows,
      length: size.z * scale.z,
      width: size.x * scale.x,
      height: size.y * scale.y,
      used: 0,
    };
    primed = false;
  }

  for (const kind of ['car', 'van', 'truck'] as const) {
    urlsOf(kind).forEach((url, index) => {
      load(kind, index, url).catch((error: unknown) => {
        console.warn(`The vehicle model ${url} could not be loaded.`, error);
      });
    });
  }

  function update(
    plan: TrafficPlan | null,
    tick: number,
    distance: number,
    samples: CentreLineSamples,
    path: RoadPath,
  ): void {
    drawn.length = 0;
    placedCount = 0;
    for (const list of Object.values(models)) for (const model of list) if (model) model.used = 0;
    const vehicles =
      plan === null
        ? []
        : trafficBetween(
            plan,
            tick,
            distance - TRAFFIC_DRAW_WINDOW.behind,
            distance + TRAFFIC_DRAW_WINDOW.ahead,
          );
    for (const vehicle of vehicles) {
      const list = models[vehicle.kind];
      const model = list[modelIndex(vehicle.id, list.length)];
      if (!model || model.used >= model.clones.length) continue;
      if (!pointAt(samples, vehicle.place, point)) continue;
      const clone = model.clones[model.used] as Object3D;
      model.used += 1;
      const offset = vehicleOffset(vehicle);
      // The road's direction is (sin, cos) on the ground (x, z); its left normal is (cos, −sin).
      clone.position.set(point.x + offset * point.cos, 0, point.z - offset * point.sin);
      clone.rotation.set(0, Math.atan2(point.sin, point.cos), 0);
      clone.visible = true;
      // The lively details (spec 010 FR-002): wheels rolled by the place, the lean from the curve.
      const accel = vehicle.speed * vehicle.speed * curvatureAt(path, vehicle.place);
      const lean = trafficLean(vehicle.speed, curvatureAt(path, vehicle.place));
      poseParts(model.parts[model.used - 1] as CarParts, vehicle.place, model.radius, lean);
      (model.shadows[model.used - 1] as Mesh).visible = shadowsOn || !primed;
      if (placedCount === places.length) {
        places.push({
          x: 0,
          z: 0,
          yaw: 0,
          length: 0,
          width: 0,
          height: 0,
          s: 0,
          offset: 0,
          signal: null,
          lit: false,
        });
      }
      const place = places[placedCount] as (typeof places)[number];
      placedCount += 1;
      place.x = clone.position.x;
      place.z = clone.position.z;
      place.yaw = clone.rotation.y;
      place.length = model.length;
      place.width = model.width;
      place.height = model.height;
      place.s = vehicle.place;
      place.offset = offset;
      const change = vehicle.change;
      place.signal = change?.signal ?? null;
      place.lit = change?.lit ?? false;
      drawn.push({
        id: vehicle.id,
        kind: vehicle.kind,
        model: model.file,
        length: model.length,
        width: model.width,
        speed: vehicle.speed,
        wheels: { revPerSecond: wheelRevs(vehicle.speed, model.radius), radius: model.radius },
        lean,
        lateralAccel: accel,
        offset,
        signal: place.signal === null ? null : { side: place.signal, lit: place.lit },
      });
    }
    for (const list of Object.values(models)) {
      for (const model of list) {
        if (!model) continue;
        for (let i = model.used; i < model.clones.length; i++) {
          const clone = model.clones[i] as Object3D;
          const shadow = model.shadows[i] as Mesh;
          // Until a new clone has been drawn once, it stays visible under the ground.
          if (primed) {
            clone.visible = false;
            shadow.visible = false;
          } else {
            clone.position.set(0, PARKED_Y, 0);
            shadow.matrix.makeTranslation(0, PARKED_Y, 0);
          }
        }
      }
    }
    primed = true;
  }

  function shade(direction: Vec3, strength: number, visibility: number): void {
    shadowMaterial.opacity = shadowOpacity(strength, direction.y, visibility);
    for (const list of Object.values(models)) {
      for (const model of list) {
        if (!model) continue;
        for (let i = 0; i < model.used; i++) {
          const clone = model.clones[i] as Object3D;
          const p = clone.position;
          vehicleShadow(
            p.x,
            p.z,
            clone.rotation.y,
            model.length,
            model.width,
            model.height,
            direction,
            shape,
          );
          // Columns: the first edge (x), up (y), the second edge (z), the centre.
          (model.shadows[i] as Mesh).matrix.set(
            shape.firstX,
            0,
            shape.secondX,
            shape.cx,
            0,
            1,
            0,
            SHADOW_LIFT,
            shape.firstZ,
            0,
            shape.secondZ,
            shape.cz,
            0,
            0,
            0,
            1,
          );
        }
      }
    }
  }

  return {
    group,
    update,
    shade,
    drawnVehicles: () => drawn,
    places: () => places,
    setShadows(on) {
      shadowsOn = on;
    },
    shadowsOn: () => shadowsOn,
  };
}
