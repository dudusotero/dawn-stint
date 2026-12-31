import { describe, expect, it, vi } from 'vitest';

// Three.js is never loaded in tests: `bend.ts` only needs two- and three-number vectors from it.
vi.mock('three', () => ({
  Vector2: class {
    x: number;
    y: number;
    constructor(x: number, y: number) {
      this.x = x;
      this.y = y;
    }
  },
  Vector3: class {
    x: number;
    y: number;
    z: number;
    constructor(x: number, y: number, z: number) {
      this.x = x;
      this.y = y;
      this.z = z;
    }
  },
}));

const { applyBend, createBendUniforms } = await import('../../src/render/bend');
const { GROUND_BANDS, RAIL_BANDS, SHOULDER_BANDS } = await import('../../src/render/speed-bands');

interface FakeShader {
  uniforms: Record<string, unknown>;
  vertexShader: string;
  fragmentShader: string;
}

const FRAGMENT =
  '#include <common>\nvoid main() {\n#include <color_fragment>\n#include <fog_fragment>\n}';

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
      fragmentShader: FRAGMENT,
    };
    material.onBeforeCompile(shader, null);

    expect(shader.vertexShader.match(/uniform float uBendRadius;/g)).toHaveLength(1);
    expect(shader.vertexShader).not.toContain('#include <project_vertex>');
    expect(shader.uniforms).toHaveProperty('uBendRadius');
    expect(material.customProgramCacheKey()).toBe('earlier|dawn-bend|fog-mix');
    // The lights read the flat view position: the drop applies to gl_Position only (spec 008 R3).
    const body = shader.vertexShader;
    expect(body.indexOf('mvPosition = viewMatrix * bendWorld;')).toBeLessThan(
      body.indexOf('bendWorld.y -='),
    );
    expect(body).toContain('gl_Position = projectionMatrix * ( viewMatrix * bendWorld );');
  });

  it('compiles the snow and the fog in from the first frame, per material and fog mode (spec 009)', () => {
    const uniforms = createBendUniforms();
    const ground = fakeMaterial('ground');
    applyBend(ground as never, uniforms, { snow: { tint: 0xffffff, mix: 0.9 } });
    const shadow = fakeMaterial('shadow');
    applyBend(shadow as never, uniforms, { fog: 'fade' });
    const shaders = [ground, shadow].map((material) => {
      const shader: FakeShader = {
        uniforms: {},
        vertexShader: '#include <common>\nvoid main() {\n#include <project_vertex>\n}',
        fragmentShader: FRAGMENT,
      };
      material.onBeforeCompile(shader, null);
      return shader;
    });
    const [g, sh] = shaders as [FakeShader, FakeShader];
    expect(g.vertexShader).toContain('vWeatherXZ = bendWorld.xz;');
    expect(g.fragmentShader).toContain('diffuseColor.rgb = mix( diffuseColor.rgb, uSnowTint');
    expect(g.fragmentShader).toContain('gl_FragColor.rgb = mix( gl_FragColor.rgb, uFogColor');
    expect(sh.fragmentShader).toContain('gl_FragColor.a *= 1.0 - weatherFog;');
    // The cover ahead is the rules' ramps moved on with the distance, with no front (spec 018).
    expect(g.fragmentShader).toContain('0.0, 120.00000000 ) * 0.00250000;');
    expect(g.fragmentShader).toContain(
      'min( uSnowArriving + snowLead, uSnowLeaving - snowLead ), 0.0, 1.0 )',
    );
    expect(g.fragmentShader).toContain('uWeatherCar ) - 15.00000000 ) / 10.00000000');
    expect((g.uniforms.uSnowMix as { value: number }).value).toBe(0.9);
    expect((sh.uniforms.uSnowMix as { value: number }).value).toBe(0);
    // The weather's uniforms are the shared objects, rewritten by the stage on every draw.
    expect(g.uniforms.uFogAmount).toBe(uniforms.uFogAmount);
    expect(sh.uniforms.uWeatherCar).toBe(uniforms.uWeatherCar);
    expect(shadow.customProgramCacheKey()).toBe('shadow|dawn-bend|fog-fade');
  });

  it('draws the speed bands over the snow, on the materials that ask for them', () => {
    const uniforms = createBendUniforms();
    const plain = fakeMaterial('plain');
    applyBend(plain as never, uniforms);
    const shoulder = fakeMaterial('shoulder');
    applyBend(shoulder as never, uniforms, { bands: SHOULDER_BANDS });
    const rail = fakeMaterial('shoulder');
    applyBend(rail as never, uniforms, { bands: RAIL_BANDS });
    const [p, s, r] = [plain, shoulder, rail].map((material) => {
      const shader: FakeShader = {
        uniforms: {},
        vertexShader: '#include <common>\nvoid main() {\n#include <project_vertex>\n}',
        fragmentShader: FRAGMENT,
      };
      material.onBeforeCompile(shader, null);
      return shader;
    }) as [FakeShader, FakeShader, FakeShader];
    expect(p.fragmentShader).not.toContain('uBand');
    const body = s.fragmentShader;
    expect(body.indexOf('uSnowTint, min(')).toBeLessThan(body.indexOf('diffuseColor.rgb *= 1.0'));
    expect(body).toContain('( vWeatherXZ.y + uBandShift ) / uBand.x');
    expect(s.uniforms.uBand).toMatchObject({ value: { x: 6, y: 0.12, z: 0.25 } });
    expect(r.uniforms.uBand).toMatchObject({ value: { x: 8, y: 0.22, z: 1 } });
    // One program for the shoulders and the rails: only their own uniforms differ.
    expect(r.fragmentShader).toBe(s.fragmentShader);
    expect(shoulder.customProgramCacheKey()).toBe('shoulder|dawn-bend|fog-mix|bands');
    expect(s.uniforms.uBandShift).toBe(uniforms.uBandShift);
    expect(s.uniforms.uBandShare).toBe(uniforms.uBandShare);
  });

  it('spec 055: the bands come after the snow and the place, before the lights and the fog; Reduce effects is a uniform only', () => {
    const uniforms = createBendUniforms();
    const place = {
      uPlaceFrom: { value: { x: 0, y: 0, z: 0 } },
      uPlaceTo: { value: { x: 0, y: 0, z: 0 } },
      uPlaceStart: { value: 0 },
      uPlaceEnd: { value: 0 },
    };
    const ground = fakeMaterial('ground');
    applyBend(ground as never, uniforms, { place: place as never, bands: GROUND_BANDS });
    const shader: FakeShader = {
      uniforms: {},
      vertexShader: '#include <common>\nvoid main() {\n#include <project_vertex>\n}',
      fragmentShader: FRAGMENT,
    };
    ground.onBeforeCompile(shader, null);
    const body = shader.fragmentShader;
    const bands = body.indexOf('diffuseColor.rgb *= 1.0');
    expect(body.indexOf('mix( uPlaceFrom, uPlaceTo')).toBeLessThan(bands);
    expect(body.indexOf('uSnowTint, min(')).toBeLessThan(bands);
    expect(bands).toBeLessThan(body.indexOf('#include <fog_fragment>'));
    // The snow's quarter follows spec 018's cover at the fragment, not the whiteness.
    expect(body).toContain('mix( 1.0, uBand.z, snowCover )');
    expect(ground.customProgramCacheKey()).toBe('ground|dawn-bend|fog-mix|place|bands');
    expect(shader.uniforms.uBand).toMatchObject({ value: { x: 16, y: 0.12, z: 0.25 } });
    // Reduce effects writes 0 here; nothing in the program depends on it.
    expect(uniforms.uBandShare.value).toBe(1);
    uniforms.uBandShare.value = 0;
    expect(shader.uniforms.uBandShare).toBe(uniforms.uBandShare);
    expect(ground.customProgramCacheKey()).toBe('ground|dawn-bend|fog-mix|place|bands');
  });
});
