import { Box3, Mesh, MeshStandardMaterial, Vector3, type Material, type Object3D } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { ASSETS } from '../assets/manifest';
import { applyBend, type BendUniforms } from './bend';
import { LEVEL_UNIT } from './day-sky';
import { centreWheels, partsOf, poseParts, wheelRadius } from './wheels';

/** The player's car as loaded: the object the stage places, its drawn size and its light floor. */
export interface LoadedCar {
  readonly object: Object3D;
  /** The drawn footprint and height in metres, from the scaled model's box. */
  readonly length: number;
  readonly width: number;
  readonly height: number;
  /**
   * Adds `level` light-level units of light on the car's own materials (spec 008 research R5): an
   * emissive term with the car's own colour texture as its map, so it reads as that much more light.
   */
  setGlow(level: number): void;
  /** The wheels' drawn radius in metres (spec 010). */
  readonly wheelRadius: number;
  /** Turns the wheels for `rolled` metres and rolls the body by `leanDeg` (positive left). */
  setLively(rolled: number, leanDeg: number): void;
}

/**
 * Loads the player's car (`car.player` in the asset manifest), scales it and adds it to `parent`
 * at the origin, facing +Z; it does not place it, since the stage sets its position and rotation
 * from the car's pose every frame. Every material goes through the ground bend, gets the emissive
 * floor (dark until `setGlow`) and every mesh casts a shadow, all before its first draw so no
 * shader is compiled later. The wheels (`wheel-*` nodes) spin and the other nodes lean (spec 010,
 * `wheels.ts`). Resolves with the added car.
 */
export async function loadCar(parent: Object3D, uniforms: BendUniforms): Promise<LoadedCar> {
  const source = ASSETS['car.player'];
  if (source.kind !== 'gltf') throw new Error('car.player must be a glTF model');
  const gltf = await new GLTFLoader().loadAsync(`${import.meta.env.BASE_URL}${source.url}`);
  const car = gltf.scene;
  car.scale.setScalar(source.scale);
  const parts = partsOf(car);
  centreWheels(parts);
  const radius = wheelRadius(car, parts);
  const glowing = new Set<MeshStandardMaterial>();
  car.traverse((node) => {
    if (!(node instanceof Mesh)) return;
    node.castShadow = true;
    // The bent vertices can lie outside the mesh's unbent bounds (bend.ts).
    node.frustumCulled = false;
    for (const material of materialsOf(node)) {
      if (material instanceof MeshStandardMaterial && !glowing.has(material)) {
        glowing.add(material);
        material.emissiveMap = material.map;
        material.emissive.setRGB(0, 0, 0);
        material.emissiveIntensity = 1;
        material.needsUpdate = true;
      }
      applyBend(material, uniforms);
    }
  });
  const size = new Box3().setFromObject(car).getSize(new Vector3());
  parent.add(car);
  // A diffuse surface returns albedo × E / π; the emissive map returns albedo × g (research R5).
  const perLevel = LEVEL_UNIT / Math.PI;
  return {
    object: car,
    length: size.z,
    width: size.x,
    height: size.y,
    setGlow(level) {
      const g = Math.max(0, level) * perLevel;
      for (const material of glowing) material.emissive.setRGB(g, g, g);
    },
    wheelRadius: radius,
    setLively(rolled, leanDeg) {
      poseParts(parts, rolled, radius, leanDeg);
    },
  };
}

/** Removes the car from its parent and frees its geometries, materials and textures. */
export function disposeCar(car: Object3D): void {
  car.removeFromParent();
  const materials = new Set<Material>();
  car.traverse((node) => {
    if (!(node instanceof Mesh)) return;
    node.geometry.dispose();
    for (const material of materialsOf(node)) materials.add(material);
  });
  for (const material of materials) {
    for (const value of Object.values(material)) {
      if (value !== null && typeof value === 'object' && 'isTexture' in value) {
        (value as { dispose(): void }).dispose();
      }
    }
    material.dispose();
  }
}

function materialsOf(mesh: Mesh): readonly Material[] {
  return Array.isArray(mesh.material) ? mesh.material : [mesh.material];
}
