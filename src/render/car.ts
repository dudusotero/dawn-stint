import { Mesh, type Material, type Object3D } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { ASSETS } from '../assets/manifest';
import { ROAD_LAYOUT, startCarPlace } from '../core/road';
import { applyBend, type BendUniforms } from './bend';

/**
 * Loads the player's car (`car.player` in the asset manifest), places it on the centre of the
 * middle lane at the core's car place and adds it to `parent`. Every material goes through the
 * ground bend and every mesh casts a shadow. Wheels are not touched in this slice; later slices
 * pick them by full node name (research R6). Resolves with the added object.
 */
export async function loadCar(parent: Object3D, uniforms: BendUniforms): Promise<Object3D> {
  const source = ASSETS['car.player'];
  if (source.kind !== 'gltf') throw new Error('car.player must be a glTF model');
  const gltf = await new GLTFLoader().loadAsync(`${import.meta.env.BASE_URL}${source.url}`);
  const car = gltf.scene;
  const place = startCarPlace(ROAD_LAYOUT);
  car.scale.setScalar(source.scale);
  car.position.set(place.x, 0, place.z);
  car.traverse((node) => {
    if (!(node instanceof Mesh)) return;
    node.castShadow = true;
    // The bent vertices can lie outside the mesh's unbent bounds (bend.ts).
    node.frustumCulled = false;
    for (const material of materialsOf(node)) applyBend(material, uniforms);
  });
  parent.add(car);
  return car;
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
