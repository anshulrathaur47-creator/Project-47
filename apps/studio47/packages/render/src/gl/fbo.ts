// Render targets (texture + framebuffer) and a size-keyed pool for ping-pong passes.
import type { TexturePool } from './texturePool.ts';

export interface RenderTarget { tex: WebGLTexture; fb: WebGLFramebuffer; w: number; h: number; /** The canvas' default framebuffer (no texture). */ screen?: boolean }

/** The canvas' default framebuffer as a RenderTarget. It has no texture: never sample `tex`. */
export function screenTarget(w: number, h: number): RenderTarget {
  return { tex: null as unknown as WebGLTexture, fb: null as unknown as WebGLFramebuffer, w, h, screen: true };
}

/** Pixel box in render px, top-left origin: [x0, y0, x1, y1). */
export type Box = [number, number, number, number];

/** Enable a scissor for `box` (top-left origin) on a target of height h, or disable it for null. */
export function setScissor(gl: WebGL2RenderingContext, box: Box | null, h: number) {
  if (!box) { gl.disable(gl.SCISSOR_TEST); return; }
  gl.enable(gl.SCISSOR_TEST);
  gl.scissor(box[0], h - box[3], box[2] - box[0], box[3] - box[1]);
}

/** Copy `box` (or everything) of `src` into the same place of `dst` with blitFramebuffer. */
export function blit(gl: WebGL2RenderingContext, src: RenderTarget, dst: RenderTarget, box: Box | null) {
  const [x0, y0, x1, y1] = box ?? [0, 0, src.w, src.h];
  const gy0 = src.h - y1, gy1 = src.h - y0;
  gl.disable(gl.SCISSOR_TEST);
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, src.screen ? null : src.fb);
  gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, dst.screen ? null : dst.fb);
  gl.blitFramebuffer(x0, gy0, x1, gy1, x0, gy0, x1, gy1, gl.COLOR_BUFFER_BIT, gl.NEAREST);
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
  gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
}

export class TargetPool {
  private idle = new Map<string, RenderTarget[]>();
  private all = new Set<RenderTarget>();
  constructor(private gl: WebGL2RenderingContext, private textures: TexturePool) {}

  acquire(w: number, h: number): RenderTarget {
    const list = this.idle.get(w + 'x' + h);
    const hit = list?.pop();
    if (hit) return hit;
    const gl = this.gl;
    const tex = this.textures.create(w, h);
    const fb = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    const rt = { tex, fb, w, h };
    this.all.add(rt);
    return rt;
  }
  release(rt: RenderTarget | null | undefined) {
    if (!rt || rt.screen || !this.all.has(rt)) return;
    const key = rt.w + 'x' + rt.h;
    let list = this.idle.get(key);
    if (!list) { list = []; this.idle.set(key, list); }
    if (!list.includes(rt)) list.push(rt);
  }
  /** Delete idle targets whose size differs from (w, h) (after a resize). */
  trim(keepW: number, keepH: number) {
    for (const [key, list] of this.idle) {
      if (key === keepW + 'x' + keepH) continue;
      for (const rt of list) this.destroy(rt);
      this.idle.delete(key);
    }
  }
  private destroy(rt: RenderTarget) {
    this.gl.deleteFramebuffer(rt.fb); this.gl.deleteTexture(rt.tex); this.textures.liveCount--; this.all.delete(rt);
  }
  /** Forget everything (`lost`: context gone, skip deletes). */
  clear(lost = false) {
    if (!lost) for (const rt of [...this.all]) this.destroy(rt);
    this.all.clear(); this.idle.clear();
  }
  get count() { return this.all.size; }
}

/** Bind a target (or the default framebuffer when null) and set the viewport. */
export function bindTarget(gl: WebGL2RenderingContext, rt: RenderTarget | null, w?: number, h?: number) {
  gl.bindFramebuffer(gl.FRAMEBUFFER, rt && !rt.screen ? rt.fb : null);
  gl.viewport(0, 0, rt ? rt.w : w!, rt ? rt.h : h!);
}
