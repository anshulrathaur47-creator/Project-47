// Cost meter. Prices per million tokens, from the claude-api skill (bundled 2.1.348, model table
// cached 2026-11-03, prompt-caching.md "Economics"):
//   claude-opus-5-5    $4.00 in / $20.00 out, cache read $0.20
//   claude-sonnet-5-5  $2.00 in / $10.00 out, cache read $0.10
//   claude-haiku-5-5   $0.10 in / $0.50 out (prompts ≤ 100K tokens), $0.50 / $2.50 above;
//                      cache read 0.1× input (the skill gives no explicit Haiku 5.5 figure)
// Cache writes: 1.25× input for the 5-minute TTL, 2× for the 1-hour TTL.
// The API exposes no account balance to a normal key, so this meters LOCAL spend only.
import type { ModelId } from './models.ts';

export interface Price {
  /** USD per million input tokens. */
  input: number;
  output: number;
  cacheRead: number;
  /** Long-prompt tier (Haiku 5.5 above 100K prompt tokens). */
  long?: { threshold: number; input: number; output: number; cacheRead: number };
}

export const PRICES: Readonly<Record<ModelId, Price>> = {
  'claude-opus-5-5': { input: 4, output: 20, cacheRead: 0.2 },
  'claude-sonnet-5-5': { input: 2, output: 10, cacheRead: 0.1 },
  'claude-haiku-5-5': { input: 0.1, output: 0.5, cacheRead: 0.01, long: { threshold: 100_000, input: 0.5, output: 2.5, cacheRead: 0.05 } },
};
export const CACHE_WRITE_5M = 1.25;
export const CACHE_WRITE_1H = 2;

/** The subset of `response.usage` the meter reads (all optional / nullable, as the API returns them). */
export interface UsageLike {
  input_tokens?: number | null;
  output_tokens?: number | null;
  cache_read_input_tokens?: number | null;
  cache_creation_input_tokens?: number | null;
  cache_creation?: { ephemeral_5m_input_tokens?: number | null; ephemeral_1h_input_tokens?: number | null } | null;
}

export interface CostBreakdown {
  usd: number;
  input: number; output: number; cacheRead: number; cacheWrite: number;
  tokens: { input: number; output: number; cacheRead: number; cacheWrite5m: number; cacheWrite1h: number };
}

const M = 1_000_000;
const round6 = (n: number) => Math.round(n * 1e6) / 1e6;

/**
 * USD cost of one response's usage. Cache writes without a TTL split are priced at
 * `defaultWriteTtl` (this package writes 1-hour entries).
 */
export function costOf(usage: UsageLike, model: ModelId, defaultWriteTtl: '5m' | '1h' = '1h'): CostBreakdown {
  const p = PRICES[model];
  const input = usage.input_tokens ?? 0, output = usage.output_tokens ?? 0, read = usage.cache_read_input_tokens ?? 0;
  let w5 = usage.cache_creation?.ephemeral_5m_input_tokens ?? 0, w1 = usage.cache_creation?.ephemeral_1h_input_tokens ?? 0;
  const totalWrite = usage.cache_creation_input_tokens ?? w5 + w1;
  if (w5 + w1 < totalWrite) { if (defaultWriteTtl === '1h') w1 += totalWrite - w5 - w1; else w5 += totalWrite - w5 - w1; }
  const prompt = input + read + w5 + w1;
  const tier = p.long && prompt > p.long.threshold ? p.long : p;
  const cIn = (input * tier.input) / M, cOut = (output * tier.output) / M, cRead = (read * tier.cacheRead) / M;
  const cWrite = (w5 * tier.input * CACHE_WRITE_5M + w1 * tier.input * CACHE_WRITE_1H) / M;
  return {
    usd: round6(cIn + cOut + cRead + cWrite), input: round6(cIn), output: round6(cOut), cacheRead: round6(cRead), cacheWrite: round6(cWrite),
    tokens: { input, output, cacheRead: read, cacheWrite5m: w5, cacheWrite1h: w1 },
  };
}

/** Sum usage objects (one per request of an agentic turn). */
export function addUsage(a: UsageLike, b: UsageLike): Required<Pick<UsageLike, 'input_tokens' | 'output_tokens' | 'cache_read_input_tokens' | 'cache_creation_input_tokens'>> & { cache_creation: { ephemeral_5m_input_tokens: number; ephemeral_1h_input_tokens: number } } {
  const n = (x: number | null | undefined) => x ?? 0;
  return {
    input_tokens: n(a.input_tokens) + n(b.input_tokens),
    output_tokens: n(a.output_tokens) + n(b.output_tokens),
    cache_read_input_tokens: n(a.cache_read_input_tokens) + n(b.cache_read_input_tokens),
    cache_creation_input_tokens: n(a.cache_creation_input_tokens) + n(b.cache_creation_input_tokens),
    cache_creation: {
      ephemeral_5m_input_tokens: n(a.cache_creation?.ephemeral_5m_input_tokens) + n(b.cache_creation?.ephemeral_5m_input_tokens),
      ephemeral_1h_input_tokens: n(a.cache_creation?.ephemeral_1h_input_tokens) + n(b.cache_creation?.ephemeral_1h_input_tokens),
    },
  };
}

/** Calendar month key, e.g. "2026-12" (local time). */
export function monthKey(d: Date): string { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; }

export interface CostMeterState { months: Record<string, { usd: number; requests: number }>; capUsd: number | null }

/**
 * Running spend per month with an optional monthly cap. Serialisable (`toJSON` / `fromJSON`);
 * the app persists it in local settings.
 */
export class CostMeter {
  private months: Record<string, { usd: number; requests: number }>;
  capUsd: number | null;
  constructor(state?: Partial<CostMeterState>, private readonly clock: () => Date = () => new Date()) {
    this.months = { ...(state?.months ?? {}) };
    this.capUsd = state?.capUsd ?? null;
  }
  /** Record one response. Returns its cost. */
  record(usage: UsageLike, model: ModelId): CostBreakdown {
    const c = costOf(usage, model);
    const k = monthKey(this.clock());
    const m = (this.months[k] ??= { usd: 0, requests: 0 });
    m.usd = round6(m.usd + c.usd); m.requests++;
    return c;
  }
  spentThisMonth(): number { return this.months[monthKey(this.clock())]?.usd ?? 0; }
  requestsThisMonth(): number { return this.months[monthKey(this.clock())]?.requests ?? 0; }
  /** Remaining budget this month (Infinity without a cap). */
  remaining(): number { return this.capUsd == null ? Infinity : Math.max(0, this.capUsd - this.spentThisMonth()); }
  /** True when a cap is set and reached. */
  overCap(): boolean { return this.capUsd != null && this.spentThisMonth() >= this.capUsd; }
  toJSON(): CostMeterState { return { months: { ...this.months }, capUsd: this.capUsd }; }
  static fromJSON(s: CostMeterState, clock?: () => Date): CostMeter { return new CostMeter(s, clock); }
}

/** "₹"-free display: "$0.0123" with sensible precision. */
export function formatUsd(usd: number): string {
  if (usd === 0) return '$0';
  if (usd < 0.01) return `$${usd.toFixed(4)}`;
  if (usd < 1) return `$${usd.toFixed(3)}`;
  return `$${usd.toFixed(2)}`;
}
