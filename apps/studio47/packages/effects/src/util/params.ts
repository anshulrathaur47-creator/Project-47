// Small, total param readers. Effect/element params come from user projects, templates and the
// assistant, so every reader tolerates missing, wrong-typed and non-finite values.
import { isHexColor, parseHex } from '@s47/core';
import type { JSONSchema } from '@s47/core';

/** Finite number or the fallback; clamped to [lo, hi] when given. */
export function num(v: unknown, fallback: number, lo = -Infinity, hi = Infinity): number {
  let x = typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : typeof v === 'boolean' ? (v ? 1 : 0) : NaN;
  if (!Number.isFinite(x)) x = fallback;
  return x < lo ? lo : x > hi ? hi : x;
}
/** Boolean from bool / number / 'true' strings. */
export function bool(v: unknown, fallback: boolean): boolean {
  if (typeof v === 'boolean') return v;
  if (typeof v === 'number') return v !== 0;
  if (typeof v === 'string') return v === 'true' || v === '1' ? true : v === 'false' || v === '0' ? false : fallback;
  return fallback;
}
/** Non-empty string or fallback (numbers are stringified). */
export function str(v: unknown, fallback: string): string {
  if (typeof v === 'string') return v;
  if (typeof v === 'number' && Number.isFinite(v)) return String(v);
  return fallback;
}
/** One of the allowed values, else the fallback. */
export function oneOf<T extends string>(v: unknown, allowed: readonly T[], fallback: T): T {
  return typeof v === 'string' && (allowed as readonly string[]).includes(v) ? (v as T) : fallback;
}
/** Index of an enum value (fallback index when unknown). */
export function enumIndex(v: unknown, allowed: readonly string[], fallback = 0): number {
  const i = typeof v === 'string' ? allowed.indexOf(v) : typeof v === 'number' ? Math.round(v) : -1;
  return i >= 0 && i < allowed.length ? i : fallback;
}

/** RGB in 0..1 from '#rgb', '#rrggbb', '#rrggbbaa', [r,g,b] (0..1) or {r,g,b}. */
export function rgb(v: unknown, fallback: readonly [number, number, number]): [number, number, number] {
  if (typeof v === 'string' && isHexColor(v)) { const [r, g, b] = parseHex(v); return [r / 255, g / 255, b / 255]; }
  if (Array.isArray(v) && v.length >= 3 && v.slice(0, 3).every((x) => typeof x === 'number' && Number.isFinite(x))) return [v[0], v[1], v[2]];
  if (v && typeof v === 'object' && !Array.isArray(v)) {
    const o = v as Record<string, unknown>;
    if ([o.r, o.g, o.b].every((x) => typeof x === 'number' && Number.isFinite(x))) return [o.r as number, o.g as number, o.b as number];
  }
  return [fallback[0], fallback[1], fallback[2]];
}
/** CSS colour string usable by Canvas2D (hex passes through; arrays → rgb()). */
export function css(v: unknown, fallback: string): string {
  if (typeof v === 'string' && (isHexColor(v) || /^(rgb|hsl)a?\(/.test(v) || /^[a-z]+$/i.test(v))) return v;
  if (Array.isArray(v) && v.length >= 3) {
    const [r, g, b] = rgb(v, [0, 0, 0]);
    const a = typeof v[3] === 'number' ? v[3] : 1;
    return `rgba(${Math.round(r * 255)},${Math.round(g * 255)},${Math.round(b * 255)},${a})`;
  }
  return fallback;
}
/** Array of numbers (non-finite dropped). */
export function nums(v: unknown): number[] {
  if (!Array.isArray(v)) return typeof v === 'number' && Number.isFinite(v) ? [v] : [];
  return v.filter((x): x is number => typeof x === 'number' && Number.isFinite(x));
}

/** Fill missing params from a JSON-schema object's property defaults. */
export function withDefaults(schema: JSONSchema, params: Record<string, unknown> | undefined): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, s] of Object.entries(schema.properties ?? {})) if (s.default !== undefined) out[k] = s.default;
  return { ...out, ...(params ?? {}) };
}
/** Plain defaults object of a schema. */
export function schemaDefaults(schema: JSONSchema): Record<string, unknown> { return withDefaults(schema, {}); }

// ------------------------------------------------------------------ schema builders
/** Number property. `step` drives the inspector slider. */
export function sNum(title: string, def: number, minimum: number, maximum: number, step = 0.01, description?: string): JSONSchema {
  return { type: 'number', title, default: def, minimum, maximum, step, ...(description ? { description } : {}) };
}
export function sInt(title: string, def: number, minimum: number, maximum: number, description?: string): JSONSchema {
  return { type: 'integer', title, default: def, minimum, maximum, step: 1, ...(description ? { description } : {}) };
}
export function sColor(title: string, def: string, description?: string): JSONSchema {
  return { type: 'string', format: 'color', title, default: def, ...(description ? { description } : {}) };
}
export function sEnum<T extends string>(title: string, values: readonly T[], def: T, description?: string, labels?: string[]): JSONSchema {
  return { type: 'string', title, enum: [...values], default: def, ...(labels ? { enumLabels: labels } : {}), ...(description ? { description } : {}) };
}
export function sBool(title: string, def: boolean, description?: string): JSONSchema {
  return { type: 'boolean', title, default: def, ...(description ? { description } : {}) };
}
export function sStr(title: string, def: string, description?: string, textarea = false): JSONSchema {
  return { type: 'string', title, default: def, ...(textarea ? { format: 'textarea' } : {}), ...(description ? { description } : {}) };
}
export function sObj(properties: Record<string, JSONSchema>, title?: string): JSONSchema {
  return { type: 'object', ...(title ? { title } : {}), properties, additionalProperties: false };
}
