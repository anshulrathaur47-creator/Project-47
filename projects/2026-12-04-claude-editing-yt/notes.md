# Claude se Video Editing — YouTube (16:9) — 2026-12-04

**Input:** the user's script (`references/claude-editing-yt-script.txt`) + their voice-over (`assets/music/claude-editing-vo.mp3`, 737.44 s).
**Ask:** "script tum padh lena but visuals khud se khatarnak level wale banana, professional transition cut sab kuch".
**Output:** `exports/2026-12-04_claude-editing-yt_v1.mp4`: 1920×1080, 30 fps, 746.5 s (VO + 9 s end screen), 91.4 MB (H.264 ~810 kbps + AAC 160k, −14.3 LUFS). Render ~58 min in 15 chunks, encode 7 min. Upload kit: `youtube.md`.

## Look
- Dark "AI studio" theme: near-black background with drifting orange/cyan/violet glow orbs, perspective grid floor, rising particles, film grain, vignette.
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
- The mp3 ends at "channel ko subscribe kar lo" — the last lines ("Main milta hoon agli video mein… keep creating, keep growing!") are not in the audio, so they are shown as text on the end screen.

## Pipeline
```
python3 fill_gaps.py ../../assets/music/claude-editing-vo.mp3 ../../assets/music/claude-editing-vo.words.json ../../assets/music/claude-editing-vo.fixed.words.json
python3 align_script.py <script trimmed to what the VO says> ../../assets/music/claude-editing-vo.fixed.words.json src/words.json ../../assets/music/claude-editing-vo.mp3
python3 build_timeline.py src/words.json 737.44     # scenes (phrase-anchored), captions, chapters, SFX cues -> src/timeline.json
python3 mix.py ../../assets/music/claude-editing-vo.mp3 ../../assets/music/generated/lofi-chill-82bpm.mp3   # -> public/audio.mp3
node stills.mjs s <frames...>                        # bundle once, many preview stills (out/s_<frame>.jpg)
./render.sh 22394 0 1 … 14                           # 1500-frame silent chunks, ~11 fps
```
Scenes: `src/scenes.tsx` (each gets local time, duration and beat times). Sequencing, transitions, captions, chrome: `src/Video.tsx`. Shared UI kit: `src/ui.tsx`.

## Scene plan (43 scenes)
Hook split (messy timeline → OUTDATED vs one prompt → final MP4) · capabilities around our 3D reels · title · agenda · ch1 card · myth "AISE NAHI" · 4-ways grid · 4 way deep-dives · pick + pipeline with 5x gauge · ch2 card · 5-item checklist · FFmpeg / Claude Code / project / skills-add terminals · Remotion Studio · ch3 card · waveform silence cut · pro tip (transcript vs transcript+waveform) · EXACT PROMPT 1 with live steps · Premiere disable-not-delete · ch4 card · 30 fps film strip · 4 live feature demos · EXACT PROMPT 2 · live tweak (captions move up) · feeka vs pro audio · ch5 card · sound folder + markers + auto-duck meter · hack compare · skill.md writes itself + "5–6 ghante → 1 line" · ch6 card · render progress · mistakes card + 4 mistakes · recap + free kit · CTA (CLAUDE EDIT comment, like, subscribe) · end screen.
