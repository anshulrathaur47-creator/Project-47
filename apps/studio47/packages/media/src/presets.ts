/**
 * Export presets (BRIEF §1.9 "Platform export presets" and §1.11) and the export file name
 * `YYYY-MM-DD_<project>_vN.mp4`.
 */
import type { ExportSettings, Project, Sec } from '@s47/core';

export interface ExportPreset extends ExportSettings {
  /** Short Hinglish label for the export dialog. */
  label: string;
  aspect: Project['format']['aspect'];
  /** Platform hard limits, if any. */
  maxDuration?: Sec;
  maxBytes?: number;
  /** Keyframe interval in seconds. */
  keyFrameInterval: number;
}

const MB = 1024 * 1024;
const P = (p: Omit<ExportPreset, 'codec' | 'filenamePattern' | 'keyFrameInterval'> & Partial<Pick<ExportPreset, 'codec' | 'keyFrameInterval'>>): ExportPreset =>
  ({ codec: 'avc', filenamePattern: 'YYYY-MM-DD_{project}_v{N}.mp4', keyFrameInterval: 2, ...p });

/** All built-in presets, keyed by id. `reels_1080x1920_30` is the house default. */
export const EXPORT_PRESETS: Readonly<Record<string, ExportPreset>> = Object.freeze({
  reels_1080x1920_30: P({ preset: 'reels_1080x1920_30', label: 'Instagram Reels (default)', aspect: '9:16', width: 1080, height: 1920, fps: 30, videoBitrate: 10_000_000, maxBitrate: 14_000_000, audioBitrate: 192_000, maxDuration: 180, maxBytes: 100 * MB }),
  reels_1080x1920_60: P({ preset: 'reels_1080x1920_60', label: 'Reels 60 fps (smooth)', aspect: '9:16', width: 1080, height: 1920, fps: 60, videoBitrate: 14_000_000, maxBitrate: 18_000_000, audioBitrate: 192_000, maxDuration: 180, maxBytes: 100 * MB }),
  shorts: P({ preset: 'shorts', label: 'YouTube Shorts', aspect: '9:16', width: 1080, height: 1920, fps: 30, videoBitrate: 12_000_000, maxBitrate: 16_000_000, audioBitrate: 192_000, maxDuration: 180 }),
  tiktok: P({ preset: 'tiktok', label: 'TikTok / Moj / Josh', aspect: '9:16', width: 1080, height: 1920, fps: 30, videoBitrate: 10_000_000, maxBitrate: 14_000_000, audioBitrate: 192_000, maxDuration: 600, maxBytes: 287 * MB }),
  whatsapp_status: P({ preset: 'whatsapp_status', label: 'WhatsApp Status (16 MB, 30 s)', aspect: '9:16', width: 1080, height: 1920, fps: 30, videoBitrate: 3_600_000, maxBitrate: 4_000_000, audioBitrate: 128_000, maxDuration: 30, maxBytes: 16 * MB }),
  yt_1080p: P({ preset: 'yt_1080p', label: 'YouTube 1080p (16:9)', aspect: '16:9', width: 1920, height: 1080, fps: 30, videoBitrate: 12_000_000, maxBitrate: 16_000_000, audioBitrate: 192_000 }),
  square_1080: P({ preset: 'square_1080', label: 'Square post 1:1', aspect: '1:1', width: 1080, height: 1080, fps: 30, videoBitrate: 8_000_000, maxBitrate: 11_000_000, audioBitrate: 192_000 }),
  '4x5_1080x1350': P({ preset: '4x5_1080x1350', label: 'Feed post 4:5', aspect: '4:5', width: 1080, height: 1350, fps: 30, videoBitrate: 9_000_000, maxBitrate: 12_000_000, audioBitrate: 192_000 }),
});
export const DEFAULT_PRESET_ID = 'reels_1080x1920_30';

export function getPreset(id: string): ExportPreset | undefined { return EXPORT_PRESETS[id]; }
export function listPresets(): ExportPreset[] { return Object.values(EXPORT_PRESETS); }

/** Container overhead allowance used by the size budget (MP4 boxes + AAC framing). */
const OVERHEAD = 0.02;

/** Predicted file size in bytes for a duration at the given (average) bitrates. */
export function estimateBytes(s: Pick<ExportSettings, 'videoBitrate' | 'audioBitrate'>, duration: Sec): number {
  return Math.ceil(((s.videoBitrate + s.audioBitrate) * duration) / 8 * (1 + OVERHEAD));
}

/**
 * Bitrates that keep the file under `maxBytes` (with a 5 % safety margin) for `duration`, never above
 * the preset's own. Peak (`maxBitrate`) is scaled with the same ratio. Video never drops below 1 Mbps.
 */
export function fitBitrateToSize<T extends Pick<ExportSettings, 'videoBitrate' | 'maxBitrate' | 'audioBitrate'>>(s: T, duration: Sec, maxBytes?: number): T {
  if (!maxBytes || !(duration > 0)) return { ...s };
  const budgetBits = (maxBytes * 8 * 0.95) / (1 + OVERHEAD);
  const videoBudget = budgetBits / duration - s.audioBitrate;
  if (videoBudget >= s.videoBitrate) return { ...s };
  const v = Math.max(1_000_000, Math.floor(videoBudget));
  return { ...s, videoBitrate: v, maxBitrate: Math.max(v, Math.floor(s.maxBitrate * (v / s.videoBitrate))) };
}

/** Lowercase ASCII-ish slug; keeps letters/digits of any script (Devanagari names stay readable). */
export function slugify(name: string): string {
  const s = name.normalize('NFKD').replace(/[̀-ͯ]/g, '').trim().toLowerCase()
    .replace(/[^\p{L}\p{N}\p{M}]+/gu, '-').replace(/^-+|-+$/g, '').replace(/-{2,}/g, '-');
  return s.slice(0, 60).replace(/-+$/, '') || 'project';
}

/**
 * Export file name: `YYYY-MM-DD_<slug>_vN.<ext>` (local date). `version` defaults to the next export
 * (`project.version + 1` when a project is passed).
 */
export function exportFilename(project: Pick<Project, 'name' | 'version'> | string, date: Date = new Date(), version?: number, ext = 'mp4'): string {
  const name = typeof project === 'string' ? project : project.name;
  const n = version ?? (typeof project === 'string' ? 1 : project.version + 1);
  const pad = (x: number) => String(x).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}_${slugify(name)}_v${Math.max(1, Math.floor(n))}.${ext}`;
}

/** Resolve the settings for an export: a preset id, explicit settings, or the project's defaults. */
export function resolveExportSettings(project: Project, preset?: string | Partial<ExportSettings>): ExportSettings & { keyFrameInterval: number; maxBytes?: number; maxDuration?: Sec } {
  const base = project.defaults.export;
  if (typeof preset === 'string') {
    const p = getPreset(preset);
    if (!p) throw new Error(`Unknown export preset: ${preset}`);
    return { ...p };
  }
  const fromId = getPreset((preset?.preset ?? base.preset) as string);
  return { keyFrameInterval: fromId?.keyFrameInterval ?? 2, maxBytes: fromId?.maxBytes, maxDuration: fromId?.maxDuration, ...base, ...preset };
}
