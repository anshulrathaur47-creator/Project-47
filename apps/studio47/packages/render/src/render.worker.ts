// Generic render-worker entry: serves the render protocol with EMPTY plugin registries.
//
// Apps normally ship their own tiny entry that registers plugins, e.g.
//   import { serveRenderWorker } from '@s47/render/worker/host.ts';
//   import { registerAll as transitions } from '@s47/transitions';
//   serveRenderWorker((reg) => { transitions(reg); /* effects, text ... */ });
// and create it with `new Worker(new URL('./my-render.worker.ts', import.meta.url), { type: 'module' })`.
// This file is that entry with no plugins (media, adjustment-free stacks and built-in fallbacks
// still render). It only starts when it runs inside a dedicated worker.
import { serveRenderWorker } from './worker/host.ts';

declare const WorkerGlobalScope: { new (): unknown } | undefined;
if (typeof WorkerGlobalScope !== 'undefined' && globalThis instanceof (WorkerGlobalScope as unknown as typeof Object)) {
  serveRenderWorker();
}
