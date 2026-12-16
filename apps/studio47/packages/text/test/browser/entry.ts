// Browser test page: renders every caption/text style at t = 0.5 on a 1080x1920 OffscreenCanvas
// with the bundled woff2 fonts, measures pixels, checks Devanagari shaping and builds a contact sheet.
import type { Caption, CaptionStyle, DrawCtx, Word } from '@s47/core';
import { createFontLoader, fontFamilies } from '@s47/assets';
import { allStyles, getStyle, captionBox, safeArea, fontString, type StyleSpec } from '../../src/index.ts';

const W = 1080, H = 1920;

interface StyleResult {
  id: string; box: { x: number; y: number; w: number; h: number } | null;
  inBox: number; total: number; bottomZone: number; bottomNonBlack: number; rightZone: number; ms: number; png?: string;
}

const sampleWords = (text: string, step = 0.13): Word[] => text.split(' ').map((w, i) => ({ w, t: 0.02 + i * step, e: 0.02 + i * step + step * 0.92 }));
const MIXED = 'इक वक्त था जब dil से hanste the और दर्द छुपा था';
const KEYS = new Set(['वक्त', 'दर्द']);

function pageFor(style: CaptionStyle): { page: Caption; props: Record<string, unknown> } {
  const textStyles: Record<string, string> = {
    'title-bold': 'Toba Toba की कहानी', 'title-serif': 'एक वक्त था', 'lower-third': 'Anshul Rathaur\nवीडियो एडिटर • Jaipur',
    'handle-watermark': '', 'sticker-emoji': 'heart',
  };
  if (style.id in textStyles) {
    const text = textStyles[style.id];
    return { page: { text, startMs: 0, endMs: 3000, words: [] }, props: { text, duration: 3, ...(style.id === 'sticker-emoji' ? { sticker: 'heart', y: 40 } : {}) } };
  }
  const words = sampleWords(style.id === 'lyric-devanagari' || style.id === 'dual-subs' ? 'इक वक्त था जब हम सब दिल से हँसते थे' : MIXED)
    .map((w) => (KEYS.has(w.w) ? { ...w, key: true } : w));
  const pages = style.paginate(words, {});
  const idx = Math.max(0, pages.findIndex((p) => p.startMs <= 500 && 500 < p.endMs));
  return { page: pages[idx], props: { cues: pages, cueIndex: idx, mode: 'word', location: 'Jaipur, Rajasthan', date: '15 Dec 2026', beats: [0, 0.5, 1] } };
}

function makeDrawCtx(ctx: OffscreenCanvasRenderingContext2D, fonts: ReturnType<typeof createFontLoader>): DrawCtx {
  return {
    gl: null as unknown as WebGL2RenderingContext, ctx2d: ctx, width: W, height: H, t: 0.5, fps: 30, seed: 1234,
    assets: { get: () => undefined, image: () => undefined }, fonts,
    textures: { acquire: () => null as unknown as WebGLTexture, release() {} }, analysis: () => undefined,
  };
}

async function toDataUrl(c: OffscreenCanvas): Promise<string> {
  const blob = await c.convertToBlob({ type: 'image/png' });
  const buf = new Uint8Array(await blob.arrayBuffer());
  let bin = '';
  for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  return 'data:image/png;base64,' + btoa(bin);
}

function backdrop(ctx: OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D, x: number, y: number, w: number, h: number, k: number) {
  // a "footage-like" backdrop: warm/cool gradient with a soft subject silhouette
  const g = ctx.createLinearGradient(x, y, x + w, y + h);
  const hues = [[34, 52, 89], [89, 46, 66], [28, 74, 70], [70, 58, 34], [40, 40, 60]][k % 5];
  g.addColorStop(0, `rgb(${hues[0]},${hues[1]},${hues[2]})`); g.addColorStop(1, '#0b0b10');
  ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(x + w / 2, y + h * 0.42, w * 0.22, h * 0.13, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(x + w / 2, y + h * 0.8, w * 0.42, h * 0.3, 0, 0, Math.PI * 2); ctx.fill();
}

async function run() {
  const fonts = createFontLoader();
  const t0 = performance.now();
  await Promise.all(fontFamilies().map((f) => fonts.ensure(f)));
  const fontMs = performance.now() - t0;

  // ---- Devanagari shaping check: canvas vs DOM width for the same font, and conjunct vs unshaped
  const shaping: Record<string, number | boolean> = {};
  {
    const c = new OffscreenCanvas(800, 300);
    const ctx = c.getContext('2d')!;
    const spec = { family: 'Noto Sans Devanagari', weight: 800, size: 120 };
    const font = fontString(spec, 120);
    ctx.font = font;
    const canvasW = ctx.measureText('वक्त').width;
    const probe = document.getElementById('probe')!;
    probe.style.font = font; probe.textContent = 'वक्त';
    const domW = probe.getBoundingClientRect().width;
    // unshaped reference: the same code points drawn one by one (halant visible, no conjunct)
    const parts = ['व', 'क', '्', 'त'].reduce((s, ch) => s + ctx.measureText(ch).width, 0);
    // pixel check: the conjunct must not show a stand-alone halant (ink differs from the split form)
    ctx.fillStyle = '#fff'; ctx.fillText('वक्त', 20, 180);
    const ink = ctx.getImageData(0, 0, 800, 300).data.reduce((n, v, i) => (i % 4 === 3 && v > 0 ? n + 1 : n), 0);
    shaping.canvasW = canvasW; shaping.domW = domW; shaping.unshapedW = parts; shaping.ink = ink;
    shaping.ratio = canvasW / domW;
    shaping.fontLoaded = document.fonts.check(font, 'वक्त');
  }

  // ---- render every style
  const results: StyleResult[] = [];
  const canvases: { id: string; c: OffscreenCanvas }[] = [];
  for (const style of allStyles()) {
    const c = new OffscreenCanvas(W, H);
    const ctx = c.getContext('2d')!;
    const { page, props } = pageFor(style);
    const merged = { ...style.defaults, ...props };
    const dc = makeDrawCtx(ctx, fonts);
    const s0 = performance.now();
    style.draw(dc, page, 0.5, merged);
    const ms = performance.now() - s0;
    const spec = (style as CaptionStyle & { spec?: StyleSpec }).spec;
    let box = spec ? captionBox(spec, makeDrawCtx(new OffscreenCanvas(W, H).getContext('2d')!, fonts), page.text ? page : { ...page, text: '@anshul_rathaur47' }, 0.5, merged) : null;
    if (!spec && style.id === 'sticker-emoji') { const sz = 220; box = { x: W / 2 - sz / 2, y: 0.4 * H - sz / 2, w: sz, h: sz } as never; }
    const data = ctx.getImageData(0, 0, W, H).data;
    const safe = safeArea(W, H);
    let inBox = 0, total = 0, bottomZone = 0, bottomNonBlack = 0, rightZone = 0;
    const m = 24; // margin for strokes/shadows
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      const a = data[i + 3];
      if (a < 8) continue;
      total++;
      if (box && x >= box.x - m && x <= box.x + box.w + m && y >= box.y - m && y <= box.y + box.h + m) inBox++;
      if (y >= safe.bottom) { bottomZone++; if (!(data[i] < 4 && data[i + 1] < 4 && data[i + 2] < 4 && a > 250)) bottomNonBlack++; }
      if (x >= safe.right + 1 && y >= safe.top && y < safe.bottom) rightZone++;
    }
    results.push({ id: style.id, box: box ? { x: box.x, y: box.y, w: box.w, h: box.h } : null, inBox, total, bottomZone, bottomNonBlack, rightZone, ms });
    canvases.push({ id: style.id, c });
  }

  // ---- contact sheet (6 columns, 270x480 tiles + labels)
  const cols = 6, tw = 270, th = 480, lab = 30;
  const rows = Math.ceil(canvases.length / cols);
  const sheet = new OffscreenCanvas(cols * tw, rows * (th + lab));
  const sx = sheet.getContext('2d')!;
  sx.fillStyle = '#16161c'; sx.fillRect(0, 0, sheet.width, sheet.height);
  canvases.forEach(({ id, c }, k) => {
    const x = (k % cols) * tw, y = Math.floor(k / cols) * (th + lab);
    backdrop(sx, x, y, tw, th, k);
    sx.drawImage(c, x, y, tw, th);
    sx.strokeStyle = 'rgba(255,60,60,0.5)'; sx.setLineDash([4, 4]);
    sx.strokeRect(x + 0.5, y + (220 / 1920) * th, tw - (130 / 1080) * tw, th - (640 / 1920) * th);
    sx.setLineDash([]);
    sx.fillStyle = '#eee'; sx.font = '600 16px "Inter", sans-serif'; sx.textAlign = 'center';
    sx.fillText(id, x + tw / 2, y + th + 21);
  });
  const sheetPng = await toDataUrl(sheet);
  // per-style golden frames at half resolution (with backdrop) for review
  for (const r of results) {
    const c = canvases.find((x) => x.id === r.id)!.c;
    const half = new OffscreenCanvas(540, 960);
    const hx = half.getContext('2d')!;
    backdrop(hx, 0, 0, 540, 960, results.indexOf(r));
    hx.drawImage(c, 0, 0, 540, 960);
    r.png = await toDataUrl(half);
  }
  (window as unknown as { __result: unknown }).__result = { fontMs, shaping, results, sheetPng, ok: true };
}

run().catch((e) => { (window as unknown as { __result: unknown }).__result = { ok: false, error: String(e?.stack ?? e) }; });
void getStyle;
