// @s47/render: WebGL2 compositor (CompositorFactory), preview Player and the render worker protocol.
// No side effects on import.
import type { Registries } from '@s47/core';

export {
  WebGLCompositor, createCompositor, checkShader, withSchemaDefaults, parseBackground,
  type RenderCompositorOptions, type RenderStats,
} from './compositor.ts';
export type { MatteProvider, MatteSource } from './layers/matte.ts';
export { uploadMatte } from './layers/matte.ts';
export {
  Player, drawSafeZones, safeZoneRects, REELS_SAFE_ZONE,
  type PlayerOptions, type PlayerRenderer, type PlayerStats, type ClockSource, type TransportEvent,
} from './player.ts';
export {
  RenderWorkerClient, MainThreadRenderer, createRenderer, toTransferable,
  type PreviewRenderer, type WorkerClientOptions, type CreateRendererOptions,
} from './worker/client.ts';
export {
  serveRenderWorker, RemoteSourceProvider, TableAssetResolver,
  type WorkerSetup, type WorkerEnv, type PortLike,
} from './worker/host.ts';
export type { ToWorker, FromWorker, WorkerCompositorInit, MatteBytes } from './worker/protocol.ts';
export {
  FULLSCREEN_VS, EFFECT_HEADER, TRANSITION_HEADER, pluginFragment, wrapEffect, wrapTransition, isFullShader,
} from './gl/shaders.ts';
export { toUniformArray, paramToUniform, uName } from './gl/shaderCache.ts';
export { layerMatrix, coverSize, sanitizeCrop, perspectiveFor, type LayerGeometry } from './math.ts';
export { drawKey, drawGroup, propsSignature, DrawCache, type DrawCacheHint } from './text2d.ts';
export { trackBounds, BoundsTracker, isTransparent, type DeviceBox } from './drawBounds.ts';
export { TEX_BUCKET, type DrawEntry } from './layers/draw.ts';
export { BLEND_INDEX, blendMode, type BlendMode } from './engine.ts';

/**
 * @s47/render ships no plugins (effects, transitions, caption styles and elements come from their
 * own packages), so this registers nothing. It exists for the uniform `registerAll` contract.
 */
export function registerAll(_reg: Registries): void { /* render ships no plugins */ }
