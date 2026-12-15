// Types shared by every effect and element in @s47/effects.
// They EXTEND the frozen core contract (`Effect`, `ElementPlugin`) with optional fields only, so a
// renderer that knows nothing about them still works.
import type { DrawCtx, Effect, ElementPlugin, JSONSchema, SfxCue } from '@s47/core';

/** Pixel format of a data texture handed to a shader. `*16f` / `*32f` take Float32Array data. */
export type TextureFormat = 'r8' | 'rg8' | 'rgba8' | 'r16f' | 'rgba16f' | 'rgb16f' | 'r32f' | 'rgba32f' | 'rgb32f';

/**
 * A CPU-side texture an effect pass wants bound to a sampler uniform.
 *
 * - 2D when `depth` is absent, 3D (`sampler3D`) when `depth` is set.
 * - `data` is tightly packed, row 0 first (x fastest, then y, then z), no padding.
 * - `key` identifies the CONTENT: two specs with the same key must hold the same pixels, so a
 *   renderer may cache the uploaded texture by key and skip re-uploads.
 */
export interface TextureSpec {
  key: string;
  width: number;
  height: number;
  depth?: number;
  data: Uint8Array | Float32Array;
  format: TextureFormat;
  /** Default 'linear'. */
  filter?: 'linear' | 'nearest';
  /** Default 'clamp'. */
  wrap?: 'clamp' | 'repeat';
}

/**
 * One pass of an effect. Same shape as core's `Effect['passes'][number]` plus an OPTIONAL
 * `textures()` hook: a renderer that supports it uploads each returned spec (cached by `key`) and
 * binds it to the sampler uniform of the same name. Renderers that do not know the hook still work,
 * because every pass that declares `textures()` ALSO returns ready `WebGLTexture`s from
 * `uniforms()` (built on `c.gl` through {@link textureFromSpec}).
 */
export interface EffectPass {
  shader: string;
  uniforms(params: Record<string, unknown>, c: DrawCtx): Record<string, unknown>;
  textures?(params: Record<string, unknown>, c: DrawCtx): Record<string, TextureSpec>;
}

/** Library metadata shown in the effects browser (all optional, UI only). */
export interface EffectMeta {
  /** Short Hinglish label for the UI. */
  hi?: string;
  description?: string;
  tags?: string[];
}

/** An effect plugin of this package: the core `Effect` with typed passes and UI metadata. */
export interface S47Effect extends Effect, EffectMeta {
  passes: EffectPass[];
}

/** An element plugin of this package: core `ElementPlugin` + UI metadata + fonts it draws with. */
export interface S47Element extends ElementPlugin, EffectMeta {
  /** Font families the element draws with (render preloads them). */
  fonts?: string[];
  schema: JSONSchema;
  cues?(props: Record<string, unknown>): SfxCue[];
}
