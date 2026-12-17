// WebGL2 context creation, the shared unit-quad geometry and context-loss wiring.

export interface GLContextOptions {
  /** Keep the drawing buffer after present (needed to read / capture the canvas later). Default true. */
  preserveDrawingBuffer?: boolean;
  powerPreference?: WebGLPowerPreference;
  /** Low-latency canvas (preview only). Default false. */
  desynchronized?: boolean;
}

export type AnyCanvas = OffscreenCanvas | HTMLCanvasElement;

/** Create a WebGL2 context suited to compositing (opaque, no depth/stencil/MSAA). Throws if WebGL2 is unavailable. */
export function createGL(canvas: AnyCanvas, o: GLContextOptions = {}): WebGL2RenderingContext {
  const attrs: WebGLContextAttributes = {
    alpha: false, premultipliedAlpha: true, antialias: false, depth: false, stencil: false,
    preserveDrawingBuffer: o.preserveDrawingBuffer ?? true,
    powerPreference: o.powerPreference ?? 'high-performance',
    desynchronized: o.desynchronized ?? false,
  };
  const gl = (canvas as HTMLCanvasElement).getContext('webgl2', attrs) as WebGL2RenderingContext | null;
  if (!gl) throw new Error('WebGL2 is not available on this device');
  return gl;
}

/** Unit quad (0..1) as a triangle strip bound to attribute 0, in its own VAO. */
export class Quad {
  vao: WebGLVertexArrayObject;
  private buf: WebGLBuffer;
  constructor(private gl: WebGL2RenderingContext) {
    this.vao = gl.createVertexArray()!;
    this.buf = gl.createBuffer()!;
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);
  }
  draw() {
    const gl = this.gl;
    gl.bindVertexArray(this.vao);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  dispose() { this.gl.deleteBuffer(this.buf); this.gl.deleteVertexArray(this.vao); }
}

/**
 * Listen for context loss/restore on a canvas. Loss is `preventDefault`-ed so the browser will try
 * to restore it. Returns an unsubscribe function.
 */
export function watchContextLoss(canvas: AnyCanvas, onLost: () => void, onRestored: () => void): () => void {
  const lost = (e: Event) => { e.preventDefault(); onLost(); };
  const restored = () => onRestored();
  const t = canvas as unknown as EventTarget;
  if (typeof t.addEventListener !== 'function') return () => {};
  t.addEventListener('webglcontextlost', lost);
  t.addEventListener('webglcontextrestored', restored);
  return () => { t.removeEventListener('webglcontextlost', lost); t.removeEventListener('webglcontextrestored', restored); };
}
