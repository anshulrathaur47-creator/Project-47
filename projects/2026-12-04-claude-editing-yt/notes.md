# Claude se Video Editing — YouTube (16:9) — 2026-12-04

**Input:** the user's script (`references/claude-editing-yt-script.txt`) + their voice-over (`assets/music/claude-editing-vo.mp3`, 737.44 s).
**Ask:** "script tum padh lena but visuals khud se khatarnak level wale banana, professional transition cut sab kuch".
**Output v3 (2026-12-04):** `exports/2026-12-04_claude-editing-yt_v3.mp4` — same as v2 with colourful backgrounds ("background ka colour attractive ho"). Before/after: `bg_before_after.jpg`.
**Output v2 (2026-12-04):** `exports/2026-12-04_claude-editing-yt_v2.mp4` — sync fixed + pro visual pass (see "v2" below).
**Output v1:** `exports/2026-12-04_claude-editing-yt_v1.mp4`: 1920×1080, 30 fps, 746.5 s (VO + 9 s end screen), 91.4 MB (H.264 ~810 kbps + AAC 160k, −14.3 LUFS). Render ~58 min in 15 chunks, encode 7 min. Upload kit: `youtube.md`.

## Look
- v3 background (`Bg` in `src/ui.tsx`): a rich gradient per theme instead of near-black (orange → plum/wine, cyan → navy/blue, violet → indigo/purple, red → wine/magenta, green → teal/petrol), 4 big drifting colour blobs, a soft top light, a glowing grid floor and sparkles. The vignette is lighter (0.4).
- v1/v2: dark "AI studio" theme: near-black background with drifting orange/cyan/violet glow orbs, perspective grid floor, rising particles, film grain, vignette.
- Glass UI cards, terminals that type real commands, NLE timelines, waveforms, code editor, Remotion Studio mock, render progress.
- Proof clips inside the UI are our own earlier exports (GPS documentary, Takla Lakha 3D, Dora 3D).
- Fonts: Poppins Black/ExtraBold (headlines), JetBrains Mono (terminal), Playfair Display Italic (accents), Anton (big numbers), Noto Color Emoji.
- Captions: Roman Hinglish word-by-word, bottom centre, current word yellow. Hidden while an EXACT PROMPT is typed on screen.
- Top chrome: chapter progress bar with chapter ticks, chapter tag (top-left), @anshul_rathaur47 (top-right).

## Transitions (rotate, never one move twice in a row)
whip-pan with directional motion blur + light leak · 3D cube · zoom-through · RGB-split glitch · vertical swipe · iris ring · white flash. Each has its own SFX (whip, whoosh-fast, whoosh-deep, glitch, swoosh-reverse, camera shutter, boom).

## Audio
VO as-is (peak-normalised) + `lofi-chill-82bpm` looped with crossfades, auto-ducked ~22 dB under the voice, up in pauses and on the end screen. SFX: pops on card reveals, typing under terminals/prompts, dings on checks, riser + boom on the title, boom on chapter cards and the "AISE NAHI" stamp. Loudnorm −14 LUFS.

## Timing
- Whisper small skipped ~5 stretches (~30 s each), drifted into English at 2:31–2:58 and lost the outro. `fill_gaps.py` re-transcribed those windows in 8 s pieces (loop guards on).
- `align_script.py` matches the script to Whisper on consonant skeletons (difflib, blocks ≥ 3 chars), drops back-in-time and outlier anchors, interpolates the rest by spoken length over *voiced* time (silencedetect), and snaps sentence starts to nearby pauses.
- The outro is spoken very fast (730–737 s). The first Whisper pass missed it, so v1 thought the mp3 ended at "subscribe kar lo". The VAD pass hears it, so v2 aligns the full outro.

## v2 — feedback "visuals pehle aa rahe, voice baad mein" + "pro level visuals"
- **Sync:**
  - `transcribe_vad.py` re-transcribes the whole VO with Silero VAD and no carried-over context (2271 words vs 1728). It is now the primary source; `fixed.words.json` only fills its two gaps (78–94.6 s, 338.5–349 s).
  - `align_script.py` also snaps phrase starts (after `,` `:` `—`) to the end of the pause before them.
  - Scenes cut 0.12 s before the first word; beats land 0.06 s after their word.
  - `pin_words.py` pins 6 words measured by hand on the VAD pass, moved to the acoustic onset where Whisper started a word inside a pause.
  - `sync_report.py` checks every cut/beat/slam (152) against the VAD words and against the audio itself (flags a visual that lands while the voice is still silent). v1 timings: 63 flagged. v2: 0 silent-lead flags; the 17 text flags left were checked by hand (Whisper spelling noise, or the VAD gaps).
- **Visuals:**
  - Virtual camera per scene (`cam_for` in `build_timeline.py`, `camStyle` in `Video.tsx`): eased push-ins and pans to whatever is being talked about, plus a small punch on every beat. Zoom is softened and every edge has a safe margin so nothing important is cropped.
  - 9 full-screen kinetic slams on key lines (SIRF TEXT, 0% CODING, 5X SPEED, FREE PLAN = NO, PRO TIP, EXACT PROMPT, LIVE EDIT, GAME CHANGER, BILKUL NAHI). Anton 210 px, blur-in + shake, whoosh + boom.
  - Glass cards: animated conic-gradient glow border + moving sheen on active cards.
  - Chapter cards: the ghost number moved above the title.
- **Render:** `exports/2026-12-04_claude-editing-yt_v2.mp4`: 1920×1080, 30 fps, 746.5 s, 91.3 MB (H.264 810 kbps + AAC 160k, −14.4 LUFS).
  - Lesson: "Page crashed!" in chunks 4/10/12 came from a full disk, not from the scenes. Killed renders leave `/tmp/remotion-webpack-bundle-*` folders (38 of them = 1.8 GB), and `out/silent.mp4` is ~860 MB. Clear both before a long render.

## Pipeline
```
python3 fill_gaps.py ../../assets/music/claude-editing-vo.mp3 ../../assets/music/claude-editing-vo.words.json ../../assets/music/claude-editing-vo.fixed.words.json
python3 transcribe_vad.py ../../assets/music/claude-editing-vo.mp3 ../../assets/music/claude-editing-vo.vad.words.json
python3 align_script.py script_spoken.txt ../../assets/music/claude-editing-vo.vad.words.json,../../assets/music/claude-editing-vo.fixed.words.json src/words.json ../../assets/music/claude-editing-vo.mp3
python3 pin_words.py src/words.json
python3 sync_report.py ../../assets/music/claude-editing-vo.vad.words.json > sync_report.txt   # after build_timeline
python3 build_timeline.py src/words.json 737.44     # scenes (phrase-anchored), captions, chapters, SFX cues -> src/timeline.json
python3 mix.py ../../assets/music/claude-editing-vo.mp3 ../../assets/music/generated/lofi-chill-82bpm.mp3   # -> public/audio.mp3
node stills.mjs s <frames...>                        # bundle once, many preview stills (out/s_<frame>.jpg)
./render.sh 22394 0 1 … 14                           # 1500-frame silent chunks
./finish.sh 2026-12-04_claude-editing-yt_v2.mp4      # concat + audio + encode under 100 MB
```
Scenes: `src/scenes.tsx` (each gets local time, duration and beat times). Sequencing, transitions, captions, chrome: `src/Video.tsx`. Shared UI kit: `src/ui.tsx`.

## Scene plan (43 scenes)
Hook split (messy timeline → OUTDATED vs one prompt → final MP4) · capabilities around our 3D reels · title · agenda · ch1 card · myth "AISE NAHI" · 4-ways grid · 4 way deep-dives · pick + pipeline with 5x gauge · ch2 card · 5-item checklist · FFmpeg / Claude Code / project / skills-add terminals · Remotion Studio · ch3 card · waveform silence cut · pro tip (transcript vs transcript+waveform) · EXACT PROMPT 1 with live steps · Premiere disable-not-delete · ch4 card · 30 fps film strip · 4 live feature demos · EXACT PROMPT 2 · live tweak (captions move up) · feeka vs pro audio · ch5 card · sound folder + markers + auto-duck meter · hack compare · skill.md writes itself + "5–6 ghante → 1 line" · ch6 card · render progress · mistakes card + 4 mistakes · recap + free kit · CTA (CLAUDE EDIT comment, like, subscribe) · end screen.
