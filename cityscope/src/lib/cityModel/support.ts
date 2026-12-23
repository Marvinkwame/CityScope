/**
 * Whether this browser can draw the model: it needs WebGL 2. Asked before the
 * drawing starts, so the figures can still be shown without it.
 */
export function canShow3D(): boolean {
  const gl = document.createElement('canvas').getContext('webgl2');
  // A browser allows only so many at once, so this one goes straight back.
  gl?.getExtension('WEBGL_lose_context')?.loseContext();
  return Boolean(gl);
}
