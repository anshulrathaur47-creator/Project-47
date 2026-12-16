// Model catalogue for the assistant. Ids and behaviour verified against the claude-api skill
// (bundled 2.1.347, models.md + model-migration.md): all three use adaptive thinking (Opus 5.5
// cannot disable it), reject forced tool_choice / prefill / sampling params, and accept
// `output_config.effort`. Server-side refusal fallback (`fallbacks: "default"`, beta
// `server-side-fallback-2026-07-01`) exists for Opus 5.5 and Sonnet 5.5, not for Haiku 5.5.

/** Model ids the user can pick in Settings (exact ids, no date suffix). */
export const MODEL_IDS = ['claude-opus-5-5', 'claude-sonnet-5-5', 'claude-haiku-5-5'] as const;
export type ModelId = (typeof MODEL_IDS)[number];
/** The default model (BRIEF §1.10). */
export const DEFAULT_MODEL: ModelId = 'claude-opus-5-5';

/** `output_config.effort` levels. */
export const EFFORTS = ['low', 'medium', 'high', 'xhigh', 'max'] as const;
export type Effort = (typeof EFFORTS)[number];

export interface ModelInfo {
  id: ModelId;
  /** Short UI label (Hinglish-friendly). */
  label: string;
  /** Model's own default effort. Sending the default explicitly is cache-neutral. */
  defaultEffort: Effort;
  /** Whether the server-side refusal fallback beta can be requested for this model. */
  serverFallback: boolean;
}

export const MODELS: Readonly<Record<ModelId, ModelInfo>> = {
  'claude-opus-5-5': { id: 'claude-opus-5-5', label: 'Opus 5.5 (best, default)', defaultEffort: 'medium', serverFallback: true },
  'claude-sonnet-5-5': { id: 'claude-sonnet-5-5', label: 'Sonnet 5.5 (aadha kharcha)', defaultEffort: 'high', serverFallback: true },
  'claude-haiku-5-5': { id: 'claude-haiku-5-5', label: 'Haiku 5.5 (sasta, fast)', defaultEffort: 'medium', serverFallback: false },
};

/** Beta header for the server-side refusal fallback. */
export const FALLBACK_BETA = 'server-side-fallback-2026-07-01';
/** Output budget per request (thinking counts towards it). */
export const DEFAULT_MAX_TOKENS = 32000;

export function isModelId(x: unknown): x is ModelId {
  return typeof x === 'string' && (MODEL_IDS as readonly string[]).includes(x);
}
export function isEffort(x: unknown): x is Effort {
  return typeof x === 'string' && (EFFORTS as readonly string[]).includes(x);
}
