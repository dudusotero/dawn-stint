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
import { POLICE_CAR_INDEX, isPolice } from '../core/police';
import { curvatureAt, type CentreLineSamples, type RoadPath } from '../core/road-path';
import {
  VEHICLE_SIZE,
  trafficBetween,
  vehicleOffset,
  type TrafficPlan,
  type Vehicle,
  type VehicleKind,
} from '../core/traffic';
import { applyBend, type BendUniforms } from './bend';
import { pointAt, type RoadPoint } from './props';
import { repaintModel } from './repaint';
import type { Vec3 } from './framing';
import { VEHICLE_POOL_PER_MODEL, inDrawWindow, readWindow } from './traffic-window';
import { shadowOpacity, vehicleShadow, type ShadowShape } from './vehicle-shadow';
import { footprintScale, modelIndex } from './vehicle-fit';
import { trafficLean, wheelRevs } from './lively';
import { shakeAt } from './shake';
import type { LightBar } from './police-look';
import type { MovedDraw } from './stage';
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
  /** Its place along the road as drawn, metres (spec 054: off its rule place when the arrest scene moved it). */
  readonly place: number;
  /** Its brake lamps lit: only while the arrest scene makes it brake (spec 054 FR-006). */
  readonly braking: boolean;
  /** Its turn signal as drawn, or null (spec 025). */
  readonly signal: { readonly side: 'left' | 'right'; readonly lit: boolean } | null;
  /** A police car's light bar now: the lit half, or dark; null for a vehicle with none (spec 026). */
  readonly lightBar: LightBar | null;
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
  /** Its light bar now, or null for a vehicle with none (spec 026). */
  readonly lightBar: LightBar | null;
  /** Its brake lamps lit (spec 054 FR-006). */
  readonly braking: boolean;
}

/**
 * The police drawn beside the traffic (spec 026): the traffic vehicle whose light bar flashes and
 * its colour now, and the two police cars of the rules' world that are not traffic: the pursuer
 * (a place behind the player's car) and a speed trap's parked car.
 */
export interface PoliceDraw {
  readonly flashingId: number | null;
  readonly colour: 'red' | 'blue';
  /**
   * The pursuer (spec 028): the hit car's place along and across the road, its speed (for the
   * wheels), its lean in degrees and the ticks since the hit (its shake), its bar flashing while
   * `flashes`.
   */
  readonly pursuer: {
    readonly id: number;
    readonly place: number;
    readonly offset: number;
    readonly speed: number;
    readonly lean: number;
    readonly shake: number;
    readonly flashes: boolean;
  } | null;
  readonly trap: Vehicle | null;
  /** The ids out of the player's own race (spec 028 FR-002): drawn only as the pursuer. */
  readonly outOfRace: readonly number[];
  /** The vehicles the arrest scene moved (spec 054), drawn off their rule places; none otherwise. */
  readonly moved?: readonly MovedDraw[];
}

/** The pursuer and the trap car as drawn by the last `update`, or null when not drawn. */
export interface DrawnPolice {
  readonly pursuer: PlacedVehicle | null;
  readonly trap: PlacedVehicle | null;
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
    police?: PoliceDraw | null,
  ): void;
  /** The pursuer and the trap car as drawn by the last `update` (spec 026). */
  police(): DrawnPolice;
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

/** The pursuer as a vehicle: a car at rest in the rules' footprint (its place is the drawing's). */
const PURSUER_BASE = Object.freeze({
  id: -1,
  kind: 'car' as const,
  lane: 2 as const,
  speed: 0,
  length: VEHICLE_SIZE.car.length,
  width: VEHICLE_SIZE.car.width,
  change: null,
});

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

/** Police clones kept apart from the traffic's: the pursuer and a speed trap's car (spec 026). */
export const POLICE_EXTRAS = 2;

/** The most vehicles drawn at once: every clone of every model of the manifest. */
export const MAX_DRAWN_VEHICLES =
  (['car', 'van', 'truck'] as const).reduce((n, kind) => n + urlsOf(kind).length, 0) *
    VEHICLE_POOL_PER_MODEL +
  POLICE_EXTRAS;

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

/** The arrest scene's move of vehicle `id`, or null. */
function movedOf(moved: readonly MovedDraw[], id: number): MovedDraw | null {
  for (const m of moved) if (m.id === id) return m;
  return null;
}

/** A vehicle at its moved place and offset (spec 054). */
function shifted(vehicle: Vehicle, move: MovedDraw): Vehicle {
  return { ...vehicle, place: vehicle.place + move.along, offset: vehicle.offset + move.across };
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
    lightBar: LightBar | null;
    braking: boolean;
    lean: number;
    accel: number;
  }[] = [];
  let placedCount = 0;
  type Place = (typeof places)[number];
  const blankPlace = (): Place => ({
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
    lightBar: null,
    braking: false,
    lean: 0,
    accel: 0,
  });
  const pursuerPlace = blankPlace();
  const trapPlace = blankPlace();
  let drawnPolice: DrawnPolice = { pursuer: null, trap: null };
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
    // Flat, so one pass draws the same picture as two (Three.js would draw each face apart).
    forceSinglePass: true,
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
    const extras = kind === 'car' && index === POLICE_CAR_INDEX ? POLICE_EXTRAS : 0;
    for (let i = 0; i < VEHICLE_POOL_PER_MODEL + extras; i++) {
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

  /**
   * Puts the model's next clone at `vehicle`'s place on the drawn road, rolling its wheels and
   * leaning it in the curve, and writes where it stands into `place`; false when it is off the drawn
   * road or the model has no clone left.
   */
  function placeClone(
    model: Model,
    vehicle: Vehicle,
    path: RoadPath,
    place: Place,
    lightBar: LightBar | null,
    own: { readonly lean: number; readonly shake: number } | null = null,
    braking = false,
  ): boolean {
    if (model.used >= model.clones.length) return false;
    if (!pointAt(currentSamples, vehicle.place, point)) return false;
    const clone = model.clones[model.used] as Object3D;
    model.used += 1;
    const offset = vehicleOffset(vehicle);
    // The pursuer's shake after the hit (spec 028 FR-002), on the drawing only.
    const shake = own === null ? null : shakeAt(own.shake);
    const drawnOffset = offset + (shake?.offset ?? 0);
    // The road's direction is (sin, cos) on the ground (x, z); its left normal is (cos, −sin).
    clone.position.set(point.x + drawnOffset * point.cos, 0, point.z - drawnOffset * point.sin);
    clone.rotation.set(0, Math.atan2(point.sin, point.cos) + (shake?.yaw ?? 0), 0);
    clone.visible = true;
    // The lively details (spec 010 FR-002): wheels rolled by the place, the lean from the curve (or
    // the pursuer's own, spec 028 FR-003).
    const accel = vehicle.speed * vehicle.speed * curvatureAt(path, vehicle.place);
    const lean = own?.lean ?? trafficLean(vehicle.speed, curvatureAt(path, vehicle.place));
    poseParts(model.parts[model.used - 1] as CarParts, vehicle.place, model.radius, lean);
    (model.shadows[model.used - 1] as Mesh).visible = shadowsOn || !primed;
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
    place.lightBar = lightBar;
    place.braking = braking;
    place.lean = lean;
    place.accel = accel;
    return true;
  }

  let currentSamples: CentreLineSamples;

  function update(
    plan: TrafficPlan | null,
    tick: number,
    distance: number,
    samples: CentreLineSamples,
    path: RoadPath,
    police: PoliceDraw | null = null,
  ): void {
    currentSamples = samples;
    drawn.length = 0;
    placedCount = 0;
    for (const list of Object.values(models)) for (const model of list) if (model) model.used = 0;
    const out = police?.outOfRace ?? [];
    const moved = police?.moved ?? [];
    const { behind, ahead } = readWindow(moved);
    const vehicles =
      plan === null ? [] : trafficBetween(plan, tick, distance - behind, distance + ahead);
    for (const ruled of vehicles) {
      if (out.length > 0 && out.includes(ruled.id)) continue;
      // A vehicle the arrest scene moved is drawn off its rule place (spec 054 plan D8).
      const shift = moved.length > 0 ? movedOf(moved, ruled.id) : null;
      const vehicle = shift === null ? ruled : shifted(ruled, shift);
      if (moved.length > 0 && !inDrawWindow(vehicle.place - distance)) continue;
      const braking = shift?.braking ?? false;
      const list = models[vehicle.kind];
      const model = list[modelIndex(vehicle.id, list.length)];
      if (!model || model.used >= VEHICLE_POOL_PER_MODEL) continue;
      if (placedCount === places.length) places.push(blankPlace());
      const place = places[placedCount] as Place;
      const lightBar = !isPolice(vehicle)
        ? null
        : police?.flashingId === vehicle.id
          ? police.colour
          : 'dark';
      if (!placeClone(model, vehicle, path, place, lightBar, null, braking)) continue;
      placedCount += 1;
      drawn.push({
        id: vehicle.id,
        kind: vehicle.kind,
        model: model.file,
        length: model.length,
        width: model.width,
        speed: vehicle.speed,
        wheels: { revPerSecond: wheelRevs(vehicle.speed, model.radius), radius: model.radius },
        lean: place.lean,
        lateralAccel: place.accel,
        offset: place.offset,
        place: vehicle.place,
        braking,
        signal: place.signal === null ? null : { side: place.signal, lit: place.lit },
        lightBar,
      });
    }
    // The pursuer and the trap car (spec 026) on the police model's two clones kept apart.
    const policeModel = models.car[POLICE_CAR_INDEX] ?? null;
    let pursuerDrawn: PlacedVehicle | null = null;
    let trapDrawn: PlacedVehicle | null = null;
    if (policeModel && police?.pursuer) {
      const { place, offset, speed, lean, shake, flashes } = police.pursuer;
      const pursuer: Vehicle = { ...PURSUER_BASE, place, offset, speed };
      const bar = flashes ? police.colour : 'dark';
      const own = { lean, shake };
      if (placeClone(policeModel, pursuer, path, pursuerPlace, bar, own)) {
        pursuerDrawn = pursuerPlace;
      }
    }
    // A trap car that started a pursuit, or that is the arrest scene's pursuer after a bust by its
    // officer (spec 031 FR-007), is drawn only as the pursuer (spec 028 FR-002).
    const trapPursues = police?.trap && police.pursuer?.id === police.trap.id;
    if (policeModel && police?.trap && !out.includes(police.trap.id) && !trapPursues) {
      const shift = moved.length > 0 ? movedOf(moved, police.trap.id) : null;
      const trap = shift === null ? police.trap : shifted(police.trap, shift);
      const bar = police.flashingId === trap.id ? police.colour : 'dark';
      const braking = shift?.braking ?? false;
      if (placeClone(policeModel, trap, path, trapPlace, bar, null, braking)) trapDrawn = trapPlace;
    }
    drawnPolice = { pursuer: pursuerDrawn, trap: trapDrawn };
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
    police: () => drawnPolice,
    places: () => places,
    setShadows(on) {
      shadowsOn = on;
    },
    shadowsOn: () => shadowsOn,
  };
}
