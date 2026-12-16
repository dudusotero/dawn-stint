import { Color, PerspectiveCamera, Scene, WebGLRenderer } from 'three';

/** The sky before sunrise. Keep in sync with the page background in src/style.css. */
export const SKY_COLOR = 0x1d2550;

/**
 * The 3D stage: one renderer on the page's canvas, an empty scene under the pre-dawn sky and a
 * camera. The first feature fills the scene; until then this draws the sky colour and proves that
 * the page can draw in 3D.
 */
export function createStage(canvas: HTMLCanvasElement): { resize(): void } {
  const renderer = new WebGLRenderer({ canvas, antialias: true });
  const scene = new Scene();
  scene.background = new Color(SKY_COLOR);
  const camera = new PerspectiveCamera(40, 1, 1, 1500);

  function resize(): void {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height, false);
    camera.aspect = width / Math.max(height, 1);
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
  }

  resize();
  return { resize };
}
