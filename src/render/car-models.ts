/**
 * The player's cars as models, each loaded at most once and only when asked for (spec 022 FR-008): at
 * load the chosen one, the others when the car screen opens or a room needs them. The car driven and
 * the ghosts share each model's geometries. A model that fails is loaded again the next time it is
 * asked for.
 */
import { CARS, type CarId } from '../assets/cars';
import type { BendUniforms } from './bend';
import { loadCar, type LoadedCar } from './car';

export interface CarModels {
  /** Loads the cars of `ids` that are neither here nor on their way. */
  load(ids: readonly CarId[]): void;
  get(id: CarId): LoadedCar | undefined;
  /** The cars here, in the order they arrived. */
  loaded(): CarId[];
}

/** `arrived` is called with each car once, before it is drawn. */
export function createCarModels(
  uniforms: BendUniforms,
  arrived: (id: CarId, car: LoadedCar) => void,
): CarModels {
  const cars = new Map<CarId, LoadedCar>();
  const coming = new Set<CarId>();
  return {
    load(ids) {
      for (const id of ids) {
        if (cars.has(id) || coming.has(id)) continue;
        coming.add(id);
        loadCar(CARS[id].visual, uniforms)
          .then((car) => {
            cars.set(id, car);
            arrived(id, car);
          })
          .catch((error: unknown) => {
            // The car before stays; with none yet the scene has no car and `ready` stays false.
            console.warn('The car model could not be loaded.', error);
          })
          .finally(() => coming.delete(id));
      }
    },
    get: (id) => cars.get(id),
    loaded: () => [...cars.keys()],
  };
}
