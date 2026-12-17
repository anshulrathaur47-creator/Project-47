/** File-name and id helpers shared by all adapters. */
import { PlatformError } from '../errors.ts';

/** Same rule as the desktop contract: `[A-Za-z0-9_.-]{1,64}`, no leading/trailing dot, no Windows device names. */
const ID_RE = /^[A-Za-z0-9_.-]{1,64}$/;
const DEVICE_RE = /^(con|prn|aux|nul|com[0-9]|lpt[0-9])(\..*)?$/i;

export function isSafeId(id: string): boolean {
  return ID_RE.test(id) && !id.startsWith('.') && !id.endsWith('.') && !DEVICE_RE.test(id);
}

/** Throw INVALID_ARG for ids that are unsafe as folder names (all platforms use the same rule). */
export function assertSafeId(id: string, what = 'project id'): void {
  if (typeof id !== 'string' || !isSafeId(id)) throw new PlatformError('INVALID_ARG', `Invalid ${what}: ${JSON.stringify(String(id).slice(0, 80))}`);
}

const SNAP_RE = /^[A-Za-z0-9_-]{1,32}$/;
export function assertSnapshotName(name: string): void {
  if (typeof name !== 'string' || !SNAP_RE.test(name)) throw new PlatformError('INVALID_ARG', `Invalid snapshot name: ${JSON.stringify(String(name).slice(0, 40))}`);
}

/** Snapshot name for an export counter: 1 -> `v001`. */
export function snapshotName(version: number): string {
  return 'v' + String(Math.max(0, Math.floor(version))).padStart(3, '0');
}

/**
 * Reduce any name to a safe single file name (keeps Unicode letters such as Devanagari, drops
 * path separators and characters Windows rejects, trims dots/spaces, avoids device names).
 */
export function safeFileName(name: string, fallback = 'file'): string {
  let s = String(name ?? '').normalize('NFC');
  s = s.split(/[\\/]/).pop() ?? '';
  // eslint-disable-next-line no-control-regex
  s = s.replace(/[\u0000-\u001f<>:"|?*]/g, '_').replace(/\s+/g, ' ').trim();
  s = s.replace(/^[.\s]+/, '').replace(/[.\s]+$/, '');
  if (!s) s = fallback;
  if (DEVICE_RE.test(s)) s = '_' + s;
  if (s.length > 120) {
    const dot = s.lastIndexOf('.');
    const ext = dot > 0 && s.length - dot <= 10 ? s.slice(dot) : '';
    s = s.slice(0, 120 - ext.length) + ext;
  }
  return s;
}

/** `clip.mp4` -> `clip (2).mp4` for the n-th duplicate. */
export function numberedName(name: string, n: number): string {
  if (n <= 1) return name;
  const dot = name.lastIndexOf('.');
  return dot > 0 ? `${name.slice(0, dot)} (${n})${name.slice(dot)}` : `${name} (${n})`;
}

/** Guess a MIME type from a file name (only what the editor cares about). */
export function mimeFromName(name: string): string {
  const ext = name.toLowerCase().split('.').pop() ?? '';
  const map: Record<string, string> = {
    mp4: 'video/mp4', m4v: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm', mkv: 'video/x-matroska', avi: 'video/x-msvideo',
    mp3: 'audio/mpeg', wav: 'audio/wav', m4a: 'audio/mp4', aac: 'audio/aac', flac: 'audio/flac', ogg: 'audio/ogg', opus: 'audio/ogg',
    png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', bmp: 'image/bmp', svg: 'image/svg+xml',
    ttf: 'font/ttf', otf: 'font/otf', woff: 'font/woff', woff2: 'font/woff2', json: 'application/json', srt: 'text/plain', vtt: 'text/vtt',
    lrc: 'text/plain', txt: 'text/plain', s47: 'application/zip', zip: 'application/zip',
  };
  return map[ext] ?? 'application/octet-stream';
}

/** Base name of a path or URI (`/a/b/c.mp4` or `C:\x\c.mp4` or `content://.../c.mp4`). */
export function baseName(p: string): string {
  const s = String(p).replace(/[?#].*$/, '');
  const parts = s.split(/[\\/]/).filter(Boolean);
  const last = parts.pop() ?? s;
  try { return decodeURIComponent(last); } catch { return last; }
}
