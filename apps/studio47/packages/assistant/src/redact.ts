// Secret hygiene. The API key is passed in per call (from the platform SecretStore) and must never
// appear in history, serialised sessions, projects, errors or logs.

/** Matches Anthropic API keys and admin keys (`sk-ant-...`). */
const KEY_RE = /sk-ant-[A-Za-z0-9_-]{6,}/g;
/** Header-ish leaks (`x-api-key: ...`, `Authorization: Bearer ...`). */
const HEADER_RE = /((?:x-api-key|authorization)["']?\s*[:=]\s*["']?(?:Bearer\s+)?)[^\s"',}]+/gi;

export const REDACTED = '[REDACTED]';

/** Replace every occurrence of the given secrets (and anything that looks like a key) in `text`. */
export function redact(text: string, ...secrets: (string | null | undefined)[]): string {
  let out = text;
  for (const s of secrets) {
    if (s && s.length >= 4) out = out.split(s).join(REDACTED);
  }
  return out.replace(KEY_RE, REDACTED).replace(HEADER_RE, `$1${REDACTED}`);
}

/** Deep-redact any JSON-able value (strings inside objects / arrays). */
export function redactDeep<T>(value: T, ...secrets: (string | null | undefined)[]): T {
  if (typeof value === 'string') return redact(value, ...secrets) as unknown as T;
  if (Array.isArray(value)) return value.map((v) => redactDeep(v, ...secrets)) as unknown as T;
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) out[k] = redactDeep(v, ...secrets);
    return out as T;
  }
  return value;
}

/** Error class whose message has been scrubbed. `status` mirrors the SDK's HTTP status when known. */
export class AssistantError extends Error {
  constructor(message: string, readonly code: AssistantErrorCode, readonly status?: number, readonly retryable = false) {
    super(message);
    this.name = 'AssistantError';
  }
}
export type AssistantErrorCode =
  | 'auth' | 'permission' | 'rate_limit' | 'overloaded' | 'server' | 'network' | 'bad_request'
  | 'aborted' | 'budget' | 'offline' | 'unknown';

/** Hinglish UI text for each error code. */
export const ERROR_TEXT: Readonly<Record<AssistantErrorCode, string>> = {
  auth: 'API key galat hai ya expire ho gayi. Settings > AI me nayi key daalo.',
  permission: 'Is key ko ye model use karne ki permission nahi hai.',
  rate_limit: 'Bahut zyada requests. Thoda ruk ke phir try karo.',
  overloaded: 'Claude abhi busy hai. Thodi der me phir try karo.',
  server: 'Anthropic server me dikkat. Phir try karo.',
  network: 'Internet nahi mil raha. Offline palette se kaam chalao.',
  bad_request: 'Request galat bani. (App bug: report karo.)',
  aborted: 'Rok diya.',
  budget: 'Is mahine ka AI budget khatam. Settings me cap badhao.',
  offline: 'Offline ho. Assistant ko internet chahiye; offline palette chalega.',
  unknown: 'Kuch gadbad ho gayi.',
};

interface ErrLike { status?: number; message?: string; name?: string; error?: { error?: { type?: string } } }

/** Map any thrown value (SDK APIError, fetch TypeError, AbortError ...) to a scrubbed AssistantError. */
export function toAssistantError(err: unknown, ...secrets: (string | null | undefined)[]): AssistantError {
  if (err instanceof AssistantError) return new AssistantError(redact(err.message, ...secrets), err.code, err.status, err.retryable);
  const e = (err ?? {}) as ErrLike;
  const raw = redact(typeof e.message === 'string' ? e.message : String(err), ...secrets);
  const name = e.name ?? '';
  const status = typeof e.status === 'number' ? e.status : undefined;
  const type = e.error?.error?.type;
  if (name === 'AbortError' || name === 'APIUserAbortError') return new AssistantError(raw || 'aborted', 'aborted');
  if (status === 401) return new AssistantError(raw, 'auth', status);
  if (status === 403) return new AssistantError(raw, 'permission', status);
  if (status === 429) return new AssistantError(raw, 'rate_limit', status, true);
  if (status === 529 || type === 'overloaded_error') return new AssistantError(raw, 'overloaded', status, true);
  if (status !== undefined && status >= 500) return new AssistantError(raw, 'server', status, true);
  if (status !== undefined && status >= 400) return new AssistantError(raw, 'bad_request', status);
  if (name === 'APIConnectionError' || name === 'APIConnectionTimeoutError' || name === 'TypeError' || /network|fetch|socket|ECONN|terminated/i.test(raw)) {
    return new AssistantError(raw, 'network', status, true);
  }
  return new AssistantError(raw, 'unknown', status);
}
