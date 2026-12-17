import { describe, expect, it, vi } from 'vitest';

// Three.js is never loaded in tests: `bend.ts` only needs a two-number vector from it.
vi.mock('three', () => ({
  Vector2: class {
    x: number;
    y: number;
    constructor(x: number, y: number) {
      this.x = x;
      this.y = y;
    }
  },
}));

const { applyBend, createBendUniforms } = await import('../../src/render/bend');

interface FakeShader {
  uniforms: Record<string, unknown>;
  vertexShader: string;
}

function fakeMaterial(cacheKey: string) {
  return {
    onBeforeCompile: (shader: FakeShader, renderer: unknown): void => {
      void shader;
      void renderer;
    },
    customProgramCacheKey: () => cacheKey,
    needsUpdate: false,
  };
}

describe('applyBend', () => {
  it('bends a shared material once and keeps the previous cache key', () => {
    const material = fakeMaterial('earlier');
    const uniforms = createBendUniforms();
    // A model whose meshes share one material calls it once per mesh.
    applyBend(material as never, uniforms);
    applyBend(material as never, uniforms);

    const shader: FakeShader = {
      uniforms: {},
      vertexShader: '#include <common>\nvoid main() {\n#include <project_vertex>\n}',
    };
    material.onBeforeCompile(shader, null);

    expect(shader.vertexShader.match(/uniform float uBendRadius;/g)).toHaveLength(1);
    expect(shader.vertexShader).not.toContain('#include <project_vertex>');
    expect(shader.uniforms).toHaveProperty('uBendRadius');
    expect(material.customProgramCacheKey()).toBe('earlier|dawn-bend');
    // The lights read the flat view position: the drop applies to gl_Position only (spec 008 R3).
    const body = shader.vertexShader;
    expect(body.indexOf('mvPosition = viewMatrix * bendWorld;')).toBeLessThan(
      body.indexOf('bendWorld.y -='),
    );
    expect(body).toContain('gl_Position = projectionMatrix * ( viewMatrix * bendWorld );');
  });
});
