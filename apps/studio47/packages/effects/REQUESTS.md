# Requests from WP07 (effects)

## To the render agent (WP06, `@s47/render`)

1. **Optional `textures()` hook on effect passes.** `@s47/effects` passes may carry
   `textures?(params, c: DrawCtx): Record<string, TextureSpec>` next to `uniforms()` (type in
   `packages/effects/src/types.ts`, re-exported from `@s47/effects`). Please, when present:
   - upload each `TextureSpec` once per `key` (the key names the content; same key = same pixels),
     2D when `depth` is absent, `TEXTURE_3D` when it is set; `format` → GL formats as in
     `glFormat()` (`r8|rg8|rgba8|r16f|rgb16f|rgba16f|r32f|rgb32f|rgba32f`), data tightly packed,
     row 0 first, `UNPACK_ALIGNMENT 1`, no flip, no premultiply; `filter` default linear,
     `wrap` default clamp;
   - bind it to the sampler uniform of the same name (a `sampler3D` for 3D specs).
   Until then nothing breaks: every pass with `textures()` also returns ready `WebGLTexture`s in
   `uniforms()` (built on `c.gl` with an LRU cache), which the current binder already handles.
2. **Built-in uniforms we read** (already provided by `compositor.ts`, keep them):
   `uLocalTime` (ken-burns, zoom-punch), `uSeed` in [0, 1) (grain, look grain, crt, glitch).
   Effects never return these from `uniforms()`, so the renderer's values win.
3. **Unset sampler3D**: the `lut` effect always binds `uLut` (a 2³ identity when the LUT id is
   unknown), but please keep the dummy-texture guard for unset 3D samplers.
4. `Effect.needs: ['lut3d']` is set on `lut`; it needs WebGL2 3D textures with
   `RGBA16F` + linear filtering (core WebGL2, no extension).

## To the core owner (WP01)
None. All additions are optional fields on our own extended types (`S47Effect`, `S47Element`:
`hi`, `description`, `tags`, `fonts`, `passes[].textures`).
