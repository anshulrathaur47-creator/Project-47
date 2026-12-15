// Font manifest helpers for caption styles: CSS font strings with Devanagari + emoji fallbacks,
// non-blocking FontFace loading through the core FontLoader, and validation against @s47/assets.
import type { DrawCtx, FontLoader } from '@s47/core';
import { fontFamilies, hasFont } from '@s47/assets';

/** Default Devanagari fallback for Latin-only display fonts (house style). */
export const DEVA_FALLBACK = 'Noto Sans Devanagari';
/** Families that contain Devanagari glyphs in the bundled set. */
export const DEVANAGARI_FAMILIES = ['Noto Sans Devanagari', 'Noto Serif Devanagari', 'Mukta', 'Baloo 2', 'Rozha One', 'Kalam', 'Poppins'];
const EMOJI = '"Noto Color Emoji", "Apple Color Emoji", "Segoe UI Emoji"';

export interface FontSpec {
  family: string;
  weight: number;
  /** Size in px at 1080x1920 (scaled by the caller). */
  size: number;
  italic?: boolean;
  /** Fallback used for Devanagari runs when `family` has no Devanagari glyphs. */
  deva?: string;
}

/** CSS font shorthand: `italic 800 72px "Inter", "Noto Sans Devanagari", emoji, sans-serif`. */
export function fontString(f: FontSpec, px: number): string {
  const fam = [`"${f.family}"`];
  const deva = f.deva ?? DEVA_FALLBACK;
  if (!DEVANAGARI_FAMILIES.includes(f.family) || f.deva) fam.push(`"${deva}"`);
  fam.push(EMOJI, 'sans-serif');
  return `${f.italic ? 'italic ' : ''}${Math.round(f.weight)} ${Math.max(1, Math.round(px * 100) / 100)}px ${fam.join(', ')}`;
}

/** True when every family is bundled in @s47/assets. */
export function fontsAvailable(families: readonly string[]): { ok: boolean; missing: string[] } {
  const all = new Set(fontFamilies().map((f) => f.toLowerCase()));
  const missing = families.filter((f) => !all.has(f.toLowerCase()));
  return { ok: missing.length === 0, missing };
}
/** True when a family + weight is bundled (variable fonts cover their range). */
export function weightAvailable(family: string, weight: number, italic = false): boolean {
  return hasFont(family, weight, italic ? 'italic' : 'normal');
}

const pending = new WeakMap<FontLoader, Set<string>>();
/**
 * Ask the FontLoader for families without blocking the frame (draw() is synchronous). Fonts that
 * are not loaded yet render with the fallback for this frame; the compositor re-renders later frames.
 * Errors (font not bundled, offline) are swallowed: a fallback font is always available.
 */
export function requestFonts(c: Pick<DrawCtx, 'fonts'>, families: readonly string[]): void {
  const fl = c.fonts;
  if (!fl) return;
  let set = pending.get(fl);
  if (!set) { set = new Set(); pending.set(fl, set); }
  for (const f of families) {
    if (set.has(f) || fl.isLoaded(f)) continue;
    set.add(f);
    fl.ensure(f).catch(() => { /* fallback font is used */ });
  }
}

/** Preload every family used by the given styles (await before exporting). */
export async function preloadFonts(fl: FontLoader, families: readonly string[]): Promise<void> {
  await Promise.all([...new Set(families)].map((f) => fl.ensure(f).catch(() => undefined)));
}
