/**
 * Whether this browser can draw the 3D scene (WebGL2), asked before the stage is built so a
 * browser without 3D graphics gets a message instead of a blank page (spec US3, FR-008).
 *
 * It uses a detached probe canvas and never constructs a Three.js renderer; the probe's context is
 * released at once so it does not count against the browser's limit of live WebGL contexts.
 */
export function hasWebGL2(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return false;
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch {
    return false;
  }
}
