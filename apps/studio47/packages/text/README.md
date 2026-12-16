# @s47/text (WP05)

Caption engine, text layout, every v1 `CaptionStyle` from BRIEF §1.9, TextClip styles, the lyric
aligner, SRT/VTT/LRC, Urdu⇄Devanagari transliteration and the keyword→sign dictionary.
Depends only on `@s47/core` and `@s47/assets`. No side effects on import.

## Use

```ts
import { registerAll, alignLyrics, annotateSigns, parseSrt, serializeLrc } from '@s47/text';
registerAll(registries);                       // 23 caption styles + 5 text styles → reg.captionStyles
const { lines, words, coverage } = alignLyrics(lyricText, asrWords); // Line[] with per-word timings
const pages = registries.captionStyles.get('halo-cut').paginate(annotateSigns(words), {});
style.draw(drawCtx, pages[i], localT, { ...style.defaults, cues: pages, cueIndex: i });
```

## Layout

| Path | What |
|---|---|
| `src/captionEngine.ts` | `paginateWords` (words/page, chars, chars/line × lines, cps limit with lag, pause > 0.35 s and punctuation breaks, lyric-line mode, min duration, gap closing), word states, `safeArea`, `placeBlock` (IG safe zone 220/420/130 px scaled to any size, face dodge to an alternate y) |
| `src/script.ts` | Script detection, grapheme clusters that never split Devanagari conjuncts, Latin-only upper/lower case |
| `src/layout.ts` | `measure` / `layoutWords` / `drawSpaced`: mixed Devanagari + Latin wrapping, 2-line balancing, shrink-to-fit, letter spacing (native or emulated per cluster, never inside a conjunct) |
| `src/fonts.ts` | Font strings with Devanagari + emoji fallbacks, `requestFonts`/`preloadFonts` via `DrawCtx.fonts` |
| `src/render/engine.ts` | Shared style engine: page enter/exit, word reveal (fade, pop, spring, bounce, maskUp, blurIn, fadeRise, land, slide, typewriter), karaoke sweep, active-word spring scale, key colours, strokes/shadows/glow, sign stickers |
| `src/render/paint.ts` | Boxes, pills, torn paper strips, speech bubbles, bursts, halftone, marker swipes, glass cards, carets, strike X |
| `src/stickers.ts` | Vector stickers (heart, heart-break, eye, dream bubble, tear, moon, sun, rain, fire …) with an emoji fallback |
| `src/styles/captionStyles.ts` | The 23 caption styles; each has fonts, defaults, an inspector JSON schema (`color`/`font` formats, min/max/step), paginate, draw, cues |
| `src/styles/textStyles.ts` | `title-bold`, `title-serif`, `lower-third`, `handle-watermark` (@anshul_rathaur47 pill), `sticker-emoji` |
| `src/align/` | `skeleton.ts` (romanised consonant skeletons for Devanagari, Urdu and Latin), `lyricAlign.ts` (monotonic word DP with 1↔2 merges, interpolation of unmatched words; port of `make_props.py`), `urduTranslit.ts`, `romanize.ts` |
| `src/formats/` | SRT, VTT (with karaoke word timestamps), LRC (enhanced word tags, offset, repeated tags) |
| `src/signs.ts` | 77 sign entries (Devanagari, nukta/chandrabindu variants, Urdu via transliteration, Hinglish romanisations) → sticker ids |

## Tests

- `npm run test -w @s47/text`: Vitest (aligner ≥ 95 % within ±0.15 s with 30 % Urdu-script tokens and deletions over several seeds, format round trips, pagination rules, placement/face dodge, registry/schema/fonts/SFX ids, mock-canvas draw of every style).
- `npm run test:browser -w @s47/text`: Vite build + Playwright (preinstalled Chromium). Renders every style at t = 0.5 on a 1080x1920 OffscreenCanvas with the bundled woff2 fonts, checks ink inside the caption box, nothing in the IG bottom 420 px, nothing in the right 130 px strip (except the full-width news ticker), the box inside the safe lines, and `वक्त` shaping (canvas width vs DOM width within 2 %, narrower than the unshaped code points). Writes `test/out/contact-sheet.png` and `test/out/styles/<id>.png` (git-ignored).
- `npm run typecheck -w @s47/text`.

## Known limits

- `cinematic-phone` letterbox bars are off by default (`letterbox` prop: > 1 = window ratio, < 1 = bar fraction of the height, like the reference finish). A caption layer is only drawn while a cue is on screen, so bars painted by the style would vanish in every silence; templates should use the `letterbox` finishing effect for permanent bars.
- Caption-layer extras that live outside the text (news-desk ticker, letterbox, stickers) also disappear between cues for the same reason.
- `CaptionClip.mode`: `'word'` keeps each style's own reveal; `'line'` and `'karaoke'` show the whole page at once (`'karaoke'` also turns on the fill sweep).
- `CaptionStyle.cues(page)` has no props in the frozen contract, so SFX cues always use the style defaults.
- `news-desk`'s ticker spans the full width, including the right 130 px strip, by design.
- Sign stickers are vector drawings plus colour emoji; emoji look depends on the platform's emoji font (Noto Color Emoji on Android/Chromium).
- The aligner works on words; it does not re-time sub-word syllables for melisma (a held syllable keeps its ASR word end).
- Optional (L) styles from §1.9 are not included.
