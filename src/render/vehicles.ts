import { Box3, Group, Mesh, Vector3, type Material, type Object3D } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { ASSETS, type VisualKey } from '../assets/manifest';
import type { CentreLineSamples } from '../core/road-path';
import {
  VEHICLE_SIZE,
  trafficBetween,
  vehicleOffset,
  type TrafficPlan,
  type VehicleKind,
} from '../core/traffic';
import { applyBend, type BendUniforms } from './bend';
import { pointAt, type RoadPoint } from './props';
import { TRAFFIC_DRAW_WINDOW, VEHICLE_POOL_PER_MODEL } from './traffic-window';
import { footprintScale, modelIndex } from './vehicle-fit';

/** A vehicle of the last draw, with what was drawn of it. */
export interface DrawnVehicle {
  readonly id: number;
  readonly kind: VehicleKind;
  /** The model's file name, e.g. `van.glb`. */
  readonly model: string;
  /** The drawn footprint in metres, from the scaled model's box. */
  readonly length: number;
  readonly width: number;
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
  ): void;
  drawnVehicles(): readonly DrawnVehicle[];
}

interface Model {
  readonly file: string;
  readonly clones: readonly Object3D[];
  readonly length: number;
  readonly width: number;
  used: number;
}

const KEYS: Readonly<Record<VehicleKind, VisualKey>> = {
  car: 'vehicle.car',
  van: 'vehicle.van',
  truck: 'vehicle.truck',
};

/** Clones waiting for their first draw stand this far below the ground. */
const PARKED_Y = -1000;

function urlsOf(kind: VehicleKind): readonly string[] {
  const source = ASSETS[KEYS[kind]];
  if (source.kind !== 'gltf-set') throw new Error(`${KEYS[kind]} must be a glTF set`);
  return source.urls;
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
 * to load warns once and its vehicles are not drawn. Presentation only: it reads the core's traffic.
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
  const point: RoadPoint = { x: 0, z: 0, sin: 0, cos: 1 };
  const loader = new GLTFLoader();

  async function load(kind: VehicleKind, index: number, url: string): Promise<void> {
    const gltf = await loader.loadAsync(`${import.meta.env.BASE_URL}${url}`);
    const scene = gltf.scene;
    scene.traverse((node) => {
      if (!(node instanceof Mesh)) return;
      node.castShadow = true;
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
    const template = new Group();
    template.add(scene);
    template.scale.set(scale.x, scale.y, scale.z);
    const clones: Object3D[] = [];
    for (let i = 0; i < VEHICLE_POOL_PER_MODEL; i++) {
      // `clone` shares the meshes' geometries and materials.
      const clone = i === 0 ? template : template.clone();
      clone.position.set(0, PARKED_Y, 0);
      clone.visible = true;
      group.add(clone);
      clones.push(clone);
    }
    models[kind][index] = {
      file: url.slice(url.lastIndexOf('/') + 1),
      clones,
      length: size.z * scale.z,
      width: size.x * scale.x,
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
  ): void {
    drawn.length = 0;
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
      drawn.push({
        id: vehicle.id,
        kind: vehicle.kind,
        model: model.file,
        length: model.length,
        width: model.width,
      });
    }
    for (const list of Object.values(models)) {
      for (const model of list) {
        if (!model) continue;
        for (let i = model.used; i < model.clones.length; i++) {
          const clone = model.clones[i] as Object3D;
          // Until a new clone has been drawn once, it stays visible under the ground.
          if (primed) clone.visible = false;
          else clone.position.set(0, PARKED_Y, 0);
        }
      }
    }
    primed = true;
  }

  return { group, update, drawnVehicles: () => drawn };
}
