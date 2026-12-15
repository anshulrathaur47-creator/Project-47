/**
 * Worker entry for filmstrip thumbnails. Create it with the Vite worker pattern:
 *   new Worker(new URL('@s47/media/thumbs.worker.ts', import.meta.url), { type: 'module' })
 * and talk to it with {@link ThumbsWorkerClient} (see workerClients.ts).
 */
import { exposeWorker } from './worker/rpc.ts';
import { generateThumbs, type ThumbOptions } from './thumbs.ts';
import type { MediaInput } from './source.ts';

exposeWorker({
  async thumbs(args, { signal }) {
    const [src, opts] = args as [MediaInput, ThumbOptions | undefined];
    const strip = await generateThumbs(src, { ...opts, signal });
    return { result: strip, transfer: strip.frames.map((f) => f.bitmap) };
  },
});
