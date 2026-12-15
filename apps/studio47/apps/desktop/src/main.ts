/**
 * Studio47 desktop main process.
 *  - One BrowserWindow (1440x900, min 360x640, dark), contextIsolation + sandbox, CSP.
 *  - `s47://app/...`   serves the web UI from resources/web (or a dev folder) with
 *                      COOP/COEP/CORP so `crossOriginIsolated` (SharedArrayBuffer) is true.
 *  - `s47://media/...` serves local media by absolute path with HTTP Range (206) + MIME.
 *  - IPC handlers implementing packages/platform/src/ipc-contract.ts (type-checked via S47IpcMap).
 *  - ASR runs in a utilityProcess (asr.utility.js); models download/extract in main + a worker.
 */
import { app, BrowserWindow, dialog, ipcMain, net, protocol, safeStorage, session, shell, utilityProcess, type IpcMainInvokeEvent, type UtilityProcess, type WebContents } from 'electron';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';
import type { S47AsrRequest, S47AsrResult, S47IpcChannel, S47IpcMap, S47PlatformInfo, S47ProgressEnvelope } from '@s47/platform/ipc-contract';
import { ExportSinks } from './exportSink';
import { Ffmpeg } from './ffmpeg';
import { codeError, safeName, writeAtomic } from './fsutil';
import { parseRange } from './httpRange';
import { ModelStore } from './models';
import { SecretStore } from './secrets';

/* ------------------------------------------------------------------------------------ */
/* Paths and setup (before ready)                                                        */
/* ------------------------------------------------------------------------------------ */

app.setName('Studio47');
// %APPDATA%/Studio47 on Windows. S47_USER_DATA lets tests use a temp profile.
app.setPath('userData', process.env.S47_USER_DATA || path.join(app.getPath('appData'), 'Studio47'));

const SMOKE = process.env.S47_SMOKE === '1';
// Offline-first: no Chromium component downloads (the app never needs them).
app.commandLine.appendSwitch('disable-component-update');
app.commandLine.appendSwitch('disable-background-networking');
const PROGRESS_CHANNEL = 's47:progress';
const APP_ORIGIN = 's47://app';

protocol.registerSchemesAsPrivileged([{
  scheme: 's47',
  privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true, codeCache: true },
}]);

const userData = () => app.getPath('userData');
const projectsDir = () => path.join(userData(), 'projects');
const cacheDir = () => path.join(userData(), 'cache');
const exportsDir = () => path.join(app.getPath('videos'), 'Studio47');
const resourcesDir = () => (app.isPackaged ? process.resourcesPath : null);
/** Files that must live outside app.asar (worker_threads cannot load from asar). */
const unpacked = (p: string) => p.replace(`app.asar${path.sep}`, `app.asar.unpacked${path.sep}`);

function webRoot(): string {
  if (app.isPackaged) return path.join(process.resourcesPath, 'web');
  const candidates = [process.env.S47_WEB_DIST, path.join(__dirname, '..', '..', 'web', 'dist'), path.join(__dirname, '..', 'test-web')];
  for (const c of candidates) if (c && fs.existsSync(path.join(c, 'index.html'))) return path.resolve(c);
  return path.join(__dirname, '..', 'test-web');
}

function bundledVad(): string | null {
  const c = [
    process.env.S47_VAD,
    app.isPackaged ? path.join(process.resourcesPath, 'models', 'silero_vad.onnx') : path.join(__dirname, '..', 'vendor', 'models', 'silero_vad.onnx'),
  ];
  for (const p of c) if (p && fs.existsSync(p)) return p;
  return null;
}

/* ------------------------------------------------------------------------------------ */
/* Protocol                                                                               */
/* ------------------------------------------------------------------------------------ */

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.map': 'application/json', '.wasm': 'application/wasm',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp',
  '.gif': 'image/gif', '.bmp': 'image/bmp', '.ico': 'image/x-icon', '.avif': 'image/avif',
  '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.otf': 'font/otf',
  '.mp4': 'video/mp4', '.m4v': 'video/mp4', '.mov': 'video/quicktime', '.webm': 'video/webm', '.mkv': 'video/x-matroska',
  '.avi': 'video/x-msvideo', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.m4a': 'audio/mp4', '.aac': 'audio/aac',
  '.flac': 'audio/flac', '.ogg': 'audio/ogg', '.opus': 'audio/ogg', '.srt': 'text/plain; charset=utf-8',
  '.vtt': 'text/vtt; charset=utf-8', '.lrc': 'text/plain; charset=utf-8', '.txt': 'text/plain; charset=utf-8',
  '.cube': 'text/plain; charset=utf-8', '.task': 'application/octet-stream', '.tflite': 'application/octet-stream',
  '.onnx': 'application/octet-stream', '.bin': 'application/octet-stream', '.data': 'application/octet-stream',
};
/** Extensions s47://media may serve (anything else gets 403). */
const MEDIA_EXT = new Set(['.mp4', '.mov', '.m4v', '.mkv', '.webm', '.avi', '.mp3', '.wav', '.m4a', '.aac', '.flac', '.ogg', '.opus',
  '.png', '.jpg', '.jpeg', '.webp', '.gif', '.bmp', '.svg', '.ttf', '.otf', '.woff', '.woff2', '.srt', '.vtt', '.lrc', '.txt', '.cube']);

const CSP = [
  "default-src 'self' s47:",
  "script-src 'self' 'wasm-unsafe-eval' blob:",
  "worker-src 'self' blob:",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' s47: data: blob:",
  "media-src 'self' s47: data: blob:",
  "font-src 'self' s47: data:",
  // Claude assistant (online, optional) talks to the Anthropic API directly.
  "connect-src 'self' s47: data: blob: https://api.anthropic.com",
  "object-src 'none'",
  "base-uri 'self'",
  "frame-ancestors 'none'",
].join('; ');

const ISOLATION = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'require-corp',
};

function mimeOf(p: string) { return MIME[path.extname(p).toLowerCase()] ?? 'application/octet-stream'; }

function text(status: number, body: string, extra: Record<string, string> = {}) {
  return new Response(body, { status, headers: { 'Content-Type': 'text/plain; charset=utf-8', ...ISOLATION, 'Cross-Origin-Resource-Policy': 'cross-origin', ...extra } });
}

async function serveApp(url: URL): Promise<Response> {
  const root = webRoot();
  let rel = decodeURIComponent(url.pathname).replace(/^\/+/, '');
  if (!rel) rel = 'index.html';
  let file = path.resolve(root, rel);
  if (file !== root && !file.startsWith(root + path.sep)) return text(403, 'forbidden');
  let st = await fs.promises.stat(file).catch(() => null);
  if (st?.isDirectory()) { file = path.join(file, 'index.html'); st = await fs.promises.stat(file).catch(() => null); }
  // SPA fallback: unknown route without an extension -> index.html
  if (!st && !path.extname(rel)) { file = path.join(root, 'index.html'); st = await fs.promises.stat(file).catch(() => null); }
  if (!st || !st.isFile()) return text(404, `not found: ${rel}`);
  const headers: Record<string, string> = {
    'Content-Type': mimeOf(file), 'Content-Length': String(st.size), 'Cache-Control': 'no-cache',
    ...ISOLATION, 'Cross-Origin-Resource-Policy': 'same-origin', 'X-Content-Type-Options': 'nosniff',
  };
  if (file.endsWith('.html')) headers['Content-Security-Policy'] = CSP;
  return new Response(Readable.toWeb(fs.createReadStream(file)) as unknown as ReadableStream, { status: 200, headers });
}

async function serveMedia(req: Request, url: URL): Promise<Response> {
  const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Expose-Headers': 'Content-Range, Content-Length, Accept-Ranges', 'Cross-Origin-Resource-Policy': 'cross-origin' };
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: { ...cors, 'Access-Control-Allow-Methods': 'GET, HEAD', 'Access-Control-Allow-Headers': 'Range', 'Access-Control-Max-Age': '600' } });
  }
  const file = mediaPathFromUrl(url);
  if (!file) return text(400, 'bad media url', cors);
  if (!MEDIA_EXT.has(path.extname(file).toLowerCase())) return text(403, 'file type not allowed', cors);
  // Windows UNC / device paths (\\server\share, \\?\, \\.\) would make Windows send NTLM
  // credentials to a remote host or open raw devices: local drives only.
  if (process.platform === 'win32' && /^[\\/]{2}/.test(file)) return text(403, 'network paths are not served', cors);
  // Never serve the app's own private state (secrets, models) even if the extension matches,
  // also not through a symlink/junction that points into it.
  const real = await fs.promises.realpath(file).catch(() => file);
  if (isPrivatePath(file) || isPrivatePath(real)) return text(403, 'forbidden', cors);
  const st = await fs.promises.stat(file).catch(() => null);
  if (!st || !st.isFile()) return text(404, 'not found', cors);
  const size = st.size;
  const base = { ...cors, 'Content-Type': mimeOf(file), 'Accept-Ranges': 'bytes', 'Cache-Control': 'no-cache', 'Last-Modified': st.mtime.toUTCString() };
  const r = parseRange(req.headers.get('range'), size);
  if (r === 'invalid') return new Response(null, { status: 416, headers: { ...base, 'Content-Range': `bytes */${size}` } });
  const head = req.method === 'HEAD';
  if (!r) {
    const body = head || size === 0 ? null : (Readable.toWeb(fs.createReadStream(file)) as unknown as ReadableStream);
    return new Response(body, { status: 200, headers: { ...base, 'Content-Length': String(size) } });
  }
  const len = r.end - r.start + 1;
  const body = head ? null : (Readable.toWeb(fs.createReadStream(file, { start: r.start, end: r.end })) as unknown as ReadableStream);
  return new Response(body, { status: 206, headers: { ...base, 'Content-Length': String(len), 'Content-Range': `bytes ${r.start}-${r.end}/${size}` } });
}

/** True for files under the app's private state (secrets, models). Case-insensitive on Windows. */
function isPrivatePath(file: string): boolean {
  const norm = (p: string) => (process.platform === 'win32' ? path.resolve(p).toLowerCase() : path.resolve(p));
  const f = norm(file);
  const dirs = [path.join(userData(), 'models'), models?.root].filter((d): d is string => !!d).map(norm);
  if (f === norm(path.join(userData(), 'secrets.json'))) return true;
  return dirs.some((d) => f === d || f.startsWith(d + path.sep));
}

/** s47://media/<encodeURIComponent(absPath)> -> absPath */
function mediaPathFromUrl(url: URL): string | null {
  try {
    const p = decodeURIComponent(url.pathname.replace(/^\/+/, ''));
    return p && path.isAbsolute(p) ? path.normalize(p) : null;
  } catch {
    return null;
  }
}

function registerProtocol() {
  protocol.handle('s47', async (req) => {
    try {
      const url = new URL(req.url);
      if (url.host === 'app') return await serveApp(url);
      if (url.host === 'media') return await serveMedia(req, url);
      return text(404, 'unknown host');
    } catch (e) {
      return text(500, String((e as Error).message));
    }
  });
}

/* ------------------------------------------------------------------------------------ */
/* Services                                                                               */
/* ------------------------------------------------------------------------------------ */

let secrets: SecretStore;
let models: ModelStore;
let ffmpeg: Ffmpeg;
const sinks = new ExportSinks(exportsDir);
const jobs = new Map<string, AbortController>();

function sendProgress(sender: WebContents, reqId: string, progress: unknown) {
  if (!sender.isDestroyed()) sender.send(PROGRESS_CHANNEL, { reqId, progress } satisfies S47ProgressEnvelope);
}

/** Run a cancellable job registered under reqId. */
async function job<T>(reqId: string, fn: (signal: AbortSignal) => Promise<T>): Promise<T> {
  if (typeof reqId !== 'string' || !reqId || jobs.has(reqId)) throw codeError('INVALID_ARG', 'bad or duplicate reqId');
  const ac = new AbortController();
  jobs.set(reqId, ac);
  try {
    return await fn(ac.signal);
  } finally {
    jobs.delete(reqId);
  }
}

/* ---- ASR utility process ------------------------------------------------------------ */

interface Pending { resolve: (r: S47AsrResult) => void; reject: (e: Error) => void; sender: WebContents }
let asrProc: UtilityProcess | null = null;
const asrPending = new Map<string, Pending>();
let asrIdle: NodeJS.Timeout | null = null;
const ASR_IDLE_MS = 5 * 60_000;

/** reqIds owned by each utility process, so a dying process only fails its own requests. */
const asrOwner = new Map<string, UtilityProcess>();

function asrProcess(): UtilityProcess {
  if (asrProc) return asrProc;
  const proc = utilityProcess.fork(path.join(__dirname, 'asr.utility.js'), [], { serviceName: 'Studio47 ASR', stdio: 'inherit' });
  proc.on('message', (m: { type: string; reqId: string; progress?: unknown; result?: S47AsrResult; message?: string }) => {
    const p = asrPending.get(m.reqId);
    if (!p) return;
    if (m.type === 'progress') sendProgress(p.sender, m.reqId, m.progress);
    else if (m.type === 'result') { asrPending.delete(m.reqId); asrOwner.delete(m.reqId); p.resolve(m.result!); armAsrIdle(); }
    else if (m.type === 'error') { asrPending.delete(m.reqId); asrOwner.delete(m.reqId); p.reject(new Error(m.message)); armAsrIdle(); }
  });
  proc.on('exit', (code) => {
    // A replacement may already be running (idle kill / model change): only clear our own state.
    if (asrProc === proc) asrProc = null;
    for (const [id, owner] of asrOwner) {
      if (owner !== proc) continue;
      asrOwner.delete(id);
      const p = asrPending.get(id);
      asrPending.delete(id);
      p?.reject(codeError('ASR_FAILED', `ASR process exited (${code})`));
    }
  });
  asrProc = proc;
  return proc;
}

/** Stop the ASR process if it is idle (drops the loaded model from RAM and its file handles). */
function stopAsrIfIdle() {
  if (!asrProc) return;
  for (const owner of asrOwner.values()) if (owner === asrProc) return;
  const p = asrProc;
  asrProc = null; // new requests get a fresh process even before 'exit' fires
  p.kill();
}

function armAsrIdle() {
  if (asrIdle) clearTimeout(asrIdle);
  asrIdle = setTimeout(stopAsrIfIdle, ASR_IDLE_MS);
}

async function transcribe(sender: WebContents, reqId: string, req: S47AsrRequest, signal: AbortSignal): Promise<S47AsrResult> {
  if (!req || (!req.path && !req.wavPcm)) throw codeError('INVALID_ARG', 'need path or wavPcm');
  const paths = models.asrPaths();
  if (!paths) throw codeError('MODEL_MISSING', 'ASR model is not installed (download or import it first)');
  const ff = await ffmpeg.available();
  const proc = asrProcess();
  if (asrIdle) clearTimeout(asrIdle);
  return new Promise<S47AsrResult>((resolve, reject) => {
    asrPending.set(reqId, { resolve, reject, sender });
    asrOwner.set(reqId, proc);
    signal.addEventListener('abort', () => proc.postMessage({ type: 'cancel', reqId }));
    proc.postMessage({ type: 'transcribe', reqId, req, paths, ffmpeg: ff.available ? ff.path ?? null : null });
  });
}

/* ---- Projects ----------------------------------------------------------------------- */

function projectFile(id: string, snapshot?: string) {
  const dir = path.join(projectsDir(), safeName(id, 'project id'));
  return snapshot ? path.join(dir, 'snapshots', `${safeName(snapshot, 'snapshot')}.json`) : path.join(dir, 'project.json');
}

async function listProjects() {
  const out: S47IpcMap['s47:fs.listProjects']['ret'] = [];
  const entries = await fs.promises.readdir(projectsDir(), { withFileTypes: true }).catch(() => []);
  for (const e of entries) {
    if (!e.isDirectory()) continue;
    const f = path.join(projectsDir(), e.name, 'project.json');
    const st = await fs.promises.stat(f).catch(() => null);
    if (!st) continue;
    let name = e.name;
    let updatedAt = st.mtimeMs;
    try {
      const j = JSON.parse(await fs.promises.readFile(f, 'utf8'));
      if (typeof j.name === 'string') name = j.name;
      if (typeof j.updatedAt === 'number') updatedAt = j.updatedAt;
    } catch { /* keep defaults */ }
    const snaps = await fs.promises.readdir(path.join(projectsDir(), e.name, 'snapshots')).catch(() => [] as string[]);
    out.push({ id: e.name, name, updatedAt, bytes: st.size, snapshots: snaps.filter((s) => s.endsWith('.json')).map((s) => s.slice(0, -5)).sort() });
  }
  return out.sort((a, b) => b.updatedAt - a.updatedAt);
}

const cacheFile = (key: string) => {
  if (typeof key !== 'string' || !key) throw codeError('INVALID_ARG', 'bad cache key');
  return path.join(cacheDir(), crypto.createHash('sha256').update(key).digest('hex').slice(0, 40) + '.bin');
};

/* ------------------------------------------------------------------------------------ */
/* IPC                                                                                    */
/* ------------------------------------------------------------------------------------ */

type Handler<K extends S47IpcChannel> = (e: IpcMainInvokeEvent, ...args: S47IpcMap[K]['args']) => Promise<S47IpcMap[K]['ret']> | S47IpcMap[K]['ret'];

function handle<K extends S47IpcChannel>(channel: K, fn: Handler<K>) {
  ipcMain.handle(channel, (e, ...args) => {
    const origin = e.senderFrame?.url ?? '';
    if (!origin.startsWith(APP_ORIGIN + '/')) throw codeError('INVALID_ARG', `IPC from untrusted origin ${origin}`);
    return fn(e, ...(args as S47IpcMap[K]['args']));
  });
}

/** Compile-time check: every contract channel has a handler (missing keys fail typecheck). */
type HandlerTable = { [K in S47IpcChannel]: Handler<K> };

function registerIpc() {
  const table: HandlerTable = {
    's47:info': (): S47PlatformInfo => ({
      platform: process.platform === 'win32' ? 'windows' : process.platform === 'darwin' ? 'mac' : 'linux',
      arch: process.arch,
      appVersion: app.getVersion(),
      versions: { electron: process.versions.electron, chrome: process.versions.chrome, node: process.versions.node },
      packaged: app.isPackaged,
      paths: { userData: userData(), projects: projectsDir(), exports: exportsDir(), models: models.root },
      cpuCount: os.cpus().length,
      totalMemBytes: os.totalmem(),
    }),

    's47:dialog.openFiles': async (e, filters, opts) => {
      const win = BrowserWindow.fromWebContents(e.sender) ?? undefined;
      const props: Electron.OpenDialogOptions['properties'] = [opts?.directory ? 'openDirectory' : 'openFile'];
      if (opts?.multi !== false) props.push('multiSelections');
      const dOpts: Electron.OpenDialogOptions = { title: opts?.title, properties: props, filters: filters?.length ? filters : undefined };
      const r = win ? await dialog.showOpenDialog(win, dOpts) : await dialog.showOpenDialog(dOpts);
      if (r.canceled) return [];
      return Promise.all(r.filePaths.map(async (p) => ({ path: p, name: path.basename(p), size: (await fs.promises.stat(p)).size })));
    },

    's47:fs.readProjectJson': async (_e, id, opts) => {
      try {
        return await fs.promises.readFile(projectFile(id, opts?.snapshot), 'utf8');
      } catch (err) {
        if ((err as NodeJS.ErrnoException).code === 'ENOENT') throw codeError('NOT_FOUND', `project ${id}${opts?.snapshot ? ` snapshot ${opts.snapshot}` : ''}`);
        throw err;
      }
    },
    's47:fs.writeProjectJson': async (_e, id, json, opts) => {
      if (typeof json !== 'string') throw codeError('INVALID_ARG', 'json must be a string');
      const f = projectFile(id);
      await fs.promises.mkdir(path.dirname(f), { recursive: true });
      if (fs.existsSync(f)) await fs.promises.copyFile(f, f + '.bak').catch(() => {});
      await writeAtomic(f, json);
      if (opts?.snapshot) await writeAtomic(projectFile(id, opts.snapshot), json);
    },
    's47:fs.listProjects': () => listProjects(),
    's47:fs.deleteProject': async (_e, id) => {
      const dir = path.join(projectsDir(), safeName(id, 'project id'));
      if (!fs.existsSync(dir)) return false;
      await fs.promises.rm(dir, { recursive: true, force: true });
      return true;
    },
    's47:fs.cacheGet': async (_e, key) => {
      const b = await fs.promises.readFile(cacheFile(key)).catch(() => null);
      return b ? new Uint8Array(b.buffer, b.byteOffset, b.byteLength) : null;
    },
    's47:fs.cacheSet': async (_e, key, value) => {
      const f = cacheFile(key);
      if (value == null) await fs.promises.rm(f, { force: true });
      else await writeAtomic(f, value);
    },

    's47:media.stat': async (_e, p) => {
      const st = await fs.promises.stat(p).catch(() => null);
      return st && st.isFile() ? { size: st.size, mtimeMs: st.mtimeMs } : null;
    },

    's47:export.create': (_e, fileName, dir) => sinks.create(fileName, dir),
    's47:export.write': (_e, id, pos, data) => sinks.write(id, pos, data),
    's47:export.close': (_e, id) => sinks.close(id),
    's47:export.abort': (_e, id) => sinks.abort(id),

    's47:shell.showItemInFolder': (_e, p) => { shell.showItemInFolder(path.normalize(p)); },
    's47:shell.openExternal': async (_e, url) => {
      if (!/^https:\/\//i.test(url)) throw codeError('INVALID_ARG', 'only https URLs');
      await shell.openExternal(url);
    },

    's47:secrets.available': () => secrets.available(),
    's47:secrets.get': (_e, n) => secrets.get(n),
    's47:secrets.set': (_e, n, v) => secrets.set(n, v),
    's47:secrets.delete': (_e, n) => secrets.delete(n),

    's47:models.status': () => models.status(),
    // The ASR process caches the loaded model: stop it (when idle) whenever the files change.
    // Stopped before too: on Windows the asr/ folder cannot be renamed while a process has it open.
    's47:models.download': (e, reqId, id) => job(reqId, (signal) => { stopAsrIfIdle(); return models.download(id, (p) => sendProgress(e.sender, reqId, p), signal).finally(stopAsrIfIdle); }),
    's47:models.import': (e, reqId, id, p) => job(reqId, (signal) => { stopAsrIfIdle(); return models.import(id, p, (pr) => sendProgress(e.sender, reqId, pr), signal).finally(stopAsrIfIdle); }),
    's47:models.remove': async (_e, id) => { stopAsrIfIdle(); await models.remove(id); },

    's47:asr.transcribe': (e, reqId, req) => job(reqId, (signal) => transcribe(e.sender, reqId, req, signal)),

    's47:ffmpeg.available': () => ffmpeg.available(),
    's47:ffmpeg.encoders': () => ffmpeg.encoders(),
    's47:ffmpeg.run': (e, reqId, args, opts) => job(reqId, (signal) => ffmpeg.run(args, (p) => sendProgress(e.sender, reqId, p), opts, signal)),
    's47:ffmpeg.install': (_e, p) => ffmpeg.install(p),

    's47:cancel': (_e, reqId) => { jobs.get(reqId)?.abort(); },
  };
  for (const ch of Object.keys(table) as S47IpcChannel[]) handle(ch, table[ch] as Handler<typeof ch>);
}

/* ------------------------------------------------------------------------------------ */
/* Window                                                                                 */
/* ------------------------------------------------------------------------------------ */

function createWindow() {
  const icon = path.join(__dirname, '..', 'build', 'icon.png');
  const win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 360,
    minHeight: 640,
    backgroundColor: '#0d0b14',
    title: 'Studio47',
    show: false,
    autoHideMenuBar: true,
    icon: fs.existsSync(icon) ? icon : undefined,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      webSecurity: true,
      spellcheck: false,
      backgroundThrottling: false,
    },
  });
  win.once('ready-to-show', () => { if (!SMOKE) win.show(); });
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https:\/\//i.test(url)) void shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (ev, url) => { if (!url.startsWith(APP_ORIGIN + '/')) ev.preventDefault(); });
  // A reloaded/crashed page can never close its export sinks: release the handles and .part files.
  win.webContents.on('did-navigate', () => { void sinks.abortAll(); });
  win.webContents.on('render-process-gone', () => { void sinks.abortAll(); });
  const query = SMOKE ? `?smoke=1&media=${encodeURIComponent(process.env.S47_SMOKE_MEDIA ?? '')}&asr=${encodeURIComponent(process.env.S47_SMOKE_ASR ?? '')}&link=${encodeURIComponent(process.env.S47_SMOKE_LINK ?? '')}` : '';
  void win.loadURL(`${APP_ORIGIN}/index.html${query}`);
  if (SMOKE) {
    win.webContents.on('console-message', (ev) => console.log(`[renderer] ${(ev as unknown as { message: string }).message}`));
    win.on('page-title-updated', (_e, title) => {
      if (!title.startsWith('SMOKE:')) return;
      const json = title.slice(6);
      console.log('SMOKE_RESULT ' + json);
      let ok = false;
      try { ok = JSON.parse(json).ok === true; } catch { /* not ok */ }
      setTimeout(() => app.exit(ok ? 0 : 1), 50);
    });
    setTimeout(() => { console.log('SMOKE_RESULT {"ok":false,"error":"timeout"}'); app.exit(2); }, Number(process.env.S47_SMOKE_TIMEOUT_MS ?? 180_000));
  }
  return win;
}

/* ------------------------------------------------------------------------------------ */
/* Lifecycle                                                                              */
/* ------------------------------------------------------------------------------------ */

if (!SMOKE && !app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    const w = BrowserWindow.getAllWindows()[0];
    if (w) { if (w.isMinimized()) w.restore(); w.focus(); }
  });

  app.whenReady().then(() => {
    // Linux without a keyring (CI/xvfb) only: allow Chromium's obfuscated basic_text backend when
    // explicitly requested. Windows always uses DPAPI and never takes this branch.
    if (process.platform === 'linux' && process.env.S47_ALLOW_BASIC_TEXT_SECRETS === '1'
      && safeStorage.getSelectedStorageBackend?.() === 'basic_text') safeStorage.setUsePlainTextEncryption?.(true);
    secrets = new SecretStore(path.join(userData(), 'secrets.json'), safeStorage);
    models = new ModelStore({
      root: process.env.S47_MODELS_DIR || path.join(userData(), 'models'),
      fetch: (url, init) => net.fetch(url, init as RequestInit),
      extractWorker: unpacked(path.join(__dirname, 'extract.worker.js')),
      bundledVad: bundledVad(),
    });
    ffmpeg = new Ffmpeg(userData(), resourcesDir());
    // Offline-first: Chromium's spellchecker downloads hunspell dictionaries from
    // redirector.gvt1.com at startup. The app never needs it.
    try {
      session.defaultSession.setSpellCheckerEnabled(false);
      if (process.platform !== 'darwin') session.defaultSession.setSpellCheckerLanguages([]);
    } catch { /* not fatal */ }
    session.defaultSession.setPermissionRequestHandler((_wc, permission, cb) => {
      cb(['clipboard-read', 'clipboard-sanitized-write', 'fullscreen', 'media'].includes(permission));
    });
    registerProtocol();
    registerIpc();
    createWindow();
    app.on('activate', () => { if (!BrowserWindow.getAllWindows().length) createWindow(); });
  });

  app.on('window-all-closed', () => app.quit());
  app.on('before-quit', () => {
    for (const ac of jobs.values()) ac.abort();
    void sinks.abortAll();
    asrProc?.kill();
  });
}
