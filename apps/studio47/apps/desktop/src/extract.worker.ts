/**
 * worker_threads worker: extract selected files from a .tar.bz2 in pure JS
 * (unbzip2-stream + tar-stream), so the main process event loop never blocks.
 *
 * workerData: { archive: string; outDir: string; wanted: string[] }  (basenames to keep)
 * Messages to parent: { type:'progress', done, total } | { type:'done', files: string[] } | { type:'error', message }
 */
import fs from 'node:fs';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';
import type { Readable } from 'node:stream';
import { parentPort, workerData } from 'node:worker_threads';
// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore no bundled types
import unbzip2 from 'unbzip2-stream';
// @ts-ignore no bundled types
import tarStream from 'tar-stream';

interface Job { archive: string; outDir: string; wanted: string[] }

async function run(job: Job): Promise<string[]> {
  const total = fs.statSync(job.archive).size;
  let done = 0;
  let lastSent = 0;
  const wanted = new Set(job.wanted);
  const written: string[] = [];
  fs.mkdirSync(job.outDir, { recursive: true });

  const input = fs.createReadStream(job.archive, { highWaterMark: 1 << 20 });
  input.on('data', (c: string | Buffer) => {
    done += c.length;
    const now = Date.now();
    if (now - lastSent > 200) { lastSent = now; parentPort?.postMessage({ type: 'progress', done, total }); }
  });

  const extract = tarStream.extract();
  extract.on('entry', (header, stream, next) => {
    const base = path.posix.basename(header.name);
    if (header.type === 'file' && wanted.has(base) && !header.name.includes('..')) {
      const dest = path.join(job.outDir, base);
      pipeline(stream as unknown as Readable, fs.createWriteStream(dest)).then(() => { written.push(base); next(); }, (e) => extract.destroy(e));
    } else {
      stream.on('end', () => next());
      stream.resume();
    }
  });

  await pipeline(input, unbzip2(), extract);
  parentPort?.postMessage({ type: 'progress', done: total, total });
  return written;
}

run(workerData as Job).then(
  (files) => parentPort?.postMessage({ type: 'done', files }),
  (e) => parentPort?.postMessage({ type: 'error', message: String(e?.message ?? e) }),
);
