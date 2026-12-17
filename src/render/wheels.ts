import { Box3, Mesh, Vector3, type Object3D } from 'three';

/**
 * The moving parts of a Kenney car model (spec 010 FR-002): its four `wheel-*` nodes, which spin,
 * and every other node under the model's root (the body, a spoiler, a door), which lean. Presentation
 * only.
 */
export interface CarParts {
  readonly wheels: readonly Object3D[];
  readonly body: readonly Object3D[];
}

const DEG = Math.PI / 180;

/** The parts of `model` (the glTF scene) by node name. */
export function partsOf(model: Object3D): CarParts {
  const wheels: Object3D[] = [];
  const body: Object3D[] = [];
  for (const child of model.children) {
    if (child.name.startsWith('wheel-')) wheels.push(child);
    else body.push(child);
  }
  return { wheels, body };
}

/**
 * Moves each wheel's geometry so its box is centred on its node's origin, keeping it in place, so
 * it spins about its axle. Done once on a template, before it is cloned (the clones share it).
 */
export function centreWheels(parts: CarParts): void {
  const box = new Box3();
  const centre = new Vector3();
  for (const wheel of parts.wheels) {
    wheel.traverse((node) => {
      if (!(node instanceof Mesh)) return;
      node.geometry.computeBoundingBox();
      box.copy(node.geometry.boundingBox as Box3);
      box.getCenter(centre);
      if (centre.lengthSq() < 1e-8) return;
      node.geometry.translate(-centre.x, -centre.y, -centre.z);
      node.position.add(centre.multiply(node.scale));
    });
  }
}

/** The wheels' radius in metres as drawn: half the height of the first wheel's world box. */
export function wheelRadius(root: Object3D, parts: CarParts): number {
  const wheel = parts.wheels[0];
  if (!wheel) return 0;
  root.updateMatrixWorld(true);
  return new Box3().setFromObject(wheel).getSize(new Vector3()).y / 2;
}

/** Turns the wheels by `rolled / radius` and rolls the body by `leanDeg` (positive toward the left). */
export function poseParts(parts: CarParts, rolled: number, radius: number, leanDeg: number): void {
  const angle = radius > 0 ? rolled / radius : 0;
  for (const wheel of parts.wheels) wheel.rotation.x = angle % (2 * Math.PI);
  for (const node of parts.body) node.rotation.z = -leanDeg * DEG;
}
