// @s47/media public API. No side effects on import (the WASM AAC encoder registers only on demand).
//
// Import / probe / decode (preview + frame-exact export), filmstrip thumbnails and waveform peaks
// (worker-capable), the WebCodecs export pipeline with its capability ladder and fallbacks
// (WASM AAC, ffmpeg.wasm, native ffmpeg argument builders), export presets and post-export QC.
import type { Registries } from '@s47/core';

export * from './source.ts';
export * from './probe.ts';
export * from './frameProvider.ts';
export * from './thumbs.ts';
export * from './waveform.ts';
export * from './workerClients.ts';
export { exposeWorker, RpcClient, type RpcHandler, type RpcMessage, type RpcRequest } from './worker/rpc.ts';
export * from './presets.ts';
export * from './loudness.ts';
export * from './qc.ts';
export * from './export/sink.ts';
export * from './export/capabilities.ts';
export { ensureWasmAac, isWasmAacRegistered } from './export/aacFallback.ts';
export * from './export/pipeline.ts';
// ffmpeg.wasm helpers: types + pure helpers only; the heavy module is loaded lazily inside.
export { encodeWav, loadFfmpegWasm, unloadFfmpegWasm, encodeWithFfmpegWasm, type FfmpegWasmAssets, type FfmpegEncodeOptions, type PlanarAudio } from './export/ffmpegWasm.ts';
export * from './export/nativeFfmpeg.ts';
export { LruMap } from './util/lru.ts';
export { sha1Hex, sha1Js, toHex } from './util/sha1.ts';

/**
 * Media ships no registry plugins (no caption styles, transitions, effects, elements, templates or
 * AI tools); present for the uniform package contract (AGENTS.md rule 4).
 */
export function registerAll(_reg: Registries): void { /* media registers no plugins */ }
