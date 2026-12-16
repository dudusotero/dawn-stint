/**
 * Asset manifest: every visual reaches the game through one of these keys, so a finished model can
 * replace a code-built shape later without touching the scene builders (constitution II).
 */
export type VisualKey = 'car.player' | 'scenery.tree' | 'scenery.rock' | 'road.barrier';

export type AssetSource =
  | {
      readonly kind: 'gltf';
      /** Relative to the public folder; the loader resolves it against `import.meta.env.BASE_URL`. */
      readonly url: string;
      /** Uniform scale applied to the model. */
      readonly scale: number;
    }
  | { readonly kind: 'code'; readonly builder: 'tree' | 'rock' | 'barrier' };

export const ASSETS: Readonly<Record<VisualKey, AssetSource>> = Object.freeze({
  // Kenney Car Kit `sedan-sports` (CC0) is 1.3 m wide; 1.5 × 1.3 = 1.95 m, the core car width.
  'car.player': Object.freeze({
    kind: 'gltf',
    url: 'models/kenney-car-kit/sedan-sports.glb',
    scale: 1.5,
  }),
  'scenery.tree': Object.freeze({ kind: 'code', builder: 'tree' }),
  'scenery.rock': Object.freeze({ kind: 'code', builder: 'rock' }),
  'road.barrier': Object.freeze({ kind: 'code', builder: 'barrier' }),
});
