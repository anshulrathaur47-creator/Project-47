/**
 * Typed platform errors. Every adapter throws {@link PlatformError} so the UI can switch on `code`
 * and show `message` (simple Hinglish) directly. Native error codes are kept in `nativeCode`.
 */

export type PlatformErrorCode =
  | 'UNSUPPORTED'
  | 'NOT_FOUND'
  | 'INVALID_ARG'
  | 'IO'
  | 'QUOTA'
  | 'CANCELLED'
  | 'BUSY'
  | 'ENCRYPTION_UNAVAILABLE'
  | 'MODEL_MISSING'
  | 'MODEL_VERIFY_FAILED'
  | 'MODEL_ERROR'
  | 'NETWORK'
  | 'NO_SPACE'
  | 'NEEDS_PCM'
  | 'NO_AUDIO_TRACK'
  | 'ASR_FAILED'
  | 'FFMPEG_UNAVAILABLE'
  | 'FFMPEG_FAILED'
  | 'BAD_ARCHIVE'
  | 'PERMISSION_DENIED'
  | 'SHARE_FAILED'
  | 'OOM'
  | 'CORRUPT';

const DEFAULT_MESSAGES: Record<PlatformErrorCode, string> = {
  UNSUPPORTED: 'Ye feature is device/browser par available nahi hai.',
  NOT_FOUND: 'File ya project nahi mila.',
  INVALID_ARG: 'Galat input diya gaya.',
  IO: 'File padhne/likhne mein problem aayi.',
  QUOTA: 'Storage full ho gaya. Kuch purane projects ya exports delete karo.',
  CANCELLED: 'Kaam cancel kar diya gaya.',
  BUSY: 'Pehle wala kaam abhi chal raha hai, thoda ruko.',
  ENCRYPTION_UNAVAILABLE: 'Is computer par secure storage available nahi hai, key save nahi ho sakti.',
  MODEL_MISSING: 'Offline ASR model install nahi hai. Settings > Models se download ya import karo.',
  MODEL_VERIFY_FAILED: 'Model file kharab hai (size/sha256 match nahi hua). Dobara download karo.',
  MODEL_ERROR: 'Model load nahi ho paya.',
  NETWORK: 'Internet/network problem. Connection check karke dobara try karo.',
  NO_SPACE: 'Phone/PC mein jagah kam hai.',
  NEEDS_PCM: 'Is file ko pehle audio mein decode karna padega.',
  NO_AUDIO_TRACK: 'Is file mein audio track nahi hai.',
  ASR_FAILED: 'Transcription fail ho gaya.',
  FFMPEG_UNAVAILABLE: 'ffmpeg install nahi hai.',
  FFMPEG_FAILED: 'ffmpeg ka kaam fail ho gaya.',
  BAD_ARCHIVE: '.s47 file kharab hai ya sahi format mein nahi hai.',
  PERMISSION_DENIED: 'Permission nahi mili.',
  SHARE_FAILED: 'Share nahi ho paya.',
  OOM: 'Memory kam pad gayi. Chhota clip try karo.',
  CORRUPT: 'Project file kharab hai. Crash recovery ya purana snapshot try karo.',
};

export class PlatformError extends Error {
  readonly code: PlatformErrorCode;
  /** Original native code (e.g. Sherpa `SHA256_MISMATCH`, `HTTP_404`). */
  readonly nativeCode?: string;
  constructor(code: PlatformErrorCode, message?: string, opts?: { cause?: unknown; nativeCode?: string }) {
    super(message || DEFAULT_MESSAGES[code], opts?.cause !== undefined ? { cause: opts.cause } : undefined);
    this.name = 'PlatformError';
    this.code = code;
    if (opts?.nativeCode) this.nativeCode = opts.nativeCode;
  }
}

export function isPlatformError(e: unknown, code?: PlatformErrorCode): e is PlatformError {
  return e instanceof PlatformError && (code === undefined || e.code === code);
}

const KNOWN = new Set<string>(Object.keys(DEFAULT_MESSAGES));

/**
 * Convert an Electron IPC error (`"CODE: message"`, possibly still wrapped in
 * "Error invoking remote method 's47:x': Error: CODE: message") into a PlatformError.
 */
export function fromIpcError(e: unknown): PlatformError {
  if (e instanceof PlatformError) return e;
  const raw = e instanceof Error ? e.message : String(e);
  const m = /(?:^|: (?:Error: )?)([A-Z][A-Z0-9_]+): (.*)$/s.exec(raw);
  if (!m) return new PlatformError('IO', raw || undefined, { cause: e });
  const native = m[1];
  const msg = m[2];
  const code: PlatformErrorCode = KNOWN.has(native) ? (native as PlatformErrorCode) : 'IO';
  return new PlatformError(code, msg || undefined, { cause: e, nativeCode: native });
}

/** Map a Capacitor plugin rejection (`{ code, message }`) to a PlatformError. */
export function fromCapacitorError(e: unknown): PlatformError {
  if (e instanceof PlatformError) return e;
  const anyE = e as { code?: unknown; message?: unknown } | undefined;
  const native = typeof anyE?.code === 'string' ? anyE.code : undefined;
  const msg = typeof anyE?.message === 'string' ? anyE.message : String(e);
  let code: PlatformErrorCode = 'IO';
  if (native) {
    if (KNOWN.has(native)) code = native as PlatformErrorCode;
    else if (/^HTTP_\d+$/.test(native)) code = 'NETWORK';
    else if (native === 'SIZE_MISMATCH' || native === 'SHA256_MISMATCH' || native === 'BAD_ARCHIVE') code = 'MODEL_VERIFY_FAILED';
    else if (native === 'IMPORT_INCOMPLETE' || native === 'IMPORT_UNKNOWN' || native === 'BAD_ARGS') code = 'INVALID_ARG';
    else if (native === 'ASR_ERROR') code = 'ASR_FAILED';
    else if (native === 'IO_ERROR') code = 'IO';
    else if (native === 'FORBIDDEN') code = 'PERMISSION_DENIED';
    else if (native === 'SHARE_ERROR') code = 'SHARE_FAILED';
  } else if (/cancel/i.test(msg)) code = 'CANCELLED';
  return new PlatformError(code, msg || undefined, { cause: e, nativeCode: native });
}

/** Map DOM exceptions from IndexedDB / OPFS / File System Access. */
export function fromDomError(e: unknown, fallback: PlatformErrorCode = 'IO'): PlatformError {
  if (e instanceof PlatformError) return e;
  const name = (e as { name?: string } | undefined)?.name;
  const msg = e instanceof Error ? e.message : String(e);
  switch (name) {
    case 'QuotaExceededError': return new PlatformError('QUOTA', undefined, { cause: e, nativeCode: name });
    case 'NotFoundError': return new PlatformError('NOT_FOUND', undefined, { cause: e, nativeCode: name });
    case 'AbortError': return new PlatformError('CANCELLED', undefined, { cause: e, nativeCode: name });
    case 'NotAllowedError':
    case 'SecurityError': return new PlatformError('PERMISSION_DENIED', undefined, { cause: e, nativeCode: name });
    default: return new PlatformError(fallback, msg || undefined, { cause: e, nativeCode: name });
  }
}

/** Throw CANCELLED if the signal is aborted. */
export function throwIfAborted(signal?: AbortSignal): void {
  if (signal?.aborted) throw new PlatformError('CANCELLED');
}
