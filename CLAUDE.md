# AI Video Editing Workspace

This repo is the user's workspace for making short-form videos (Instagram Reels / Shorts) with Claude.
Talk to the user in simple Hinglish (Hindi in Roman script mixed with English), matching how they write.

## Where files live

| Folder | What's in it | Rule |
|---|---|---|
| `raw-videos/` | Original footage | Read-only. Never edit or overwrite. |
| `reference-library/` | Every file the user has ever sent, by date, with `INDEX.md` | Permanent archive. Filled automatically by `tools/save_uploads.py` (project hooks run it on every message and turn end). Never delete. |
| `references/` | Scripts, lyrics, transcripts, storyboards, briefs | Lyrics/timestamps for a song go here. |
| `inspirations/` | Reels and screenshots the user likes | Borrow pacing, transitions, colour, type. |
| `brand-kit/` | Logo, watermark, colours, handle, CTA, intro/outro | Apply to every export unless told otherwise. |
| `assets/music/` | Songs and background tracks | |
| `assets/sfx/` | Sound effects | |
| `assets/images/` | Backgrounds, characters, overlays, AI images | |
| `assets/fonts/` | Font files | |
| `skills/` | **The one central folder for every skill** (261: our own + all vendored ones), catalogued in `skills/INDEX.md` | Add new skills here (see `skills/README.md`). `.claude/skills` is a link to it. |
| `projects/<name>/` | One folder per video: script, previews, `notes.md` | All work-in-progress lives here. |
| `exports/` | Final ready-to-post videos | Name: `YYYY-MM-DD_<project>_vN.mp4`. |
| `reel/` | Earlier work, made before this layout existed (aviation explainer, lyric reel, animated story reel and their generator scripts) | Leave in place unless the user asks to move it into `projects/`. |

When the user uploads a file, save it into the matching folder above before using it. A copy also goes to `reference-library/` automatically; if the hooks didn't run, run `python3 tools/save_uploads.py` and commit.

## How the user likes videos edited

Learned from past feedback. Follow these unless the user says otherwise.

- **Format:** vertical 9:16, 1080×1920, 30 fps, H.264 + AAC `.mp4`, short (one song clip, ~15–60 s).
- **Story first:** build a real story from the song's lyrics and meaning, with emotions. Not just text over a static picture.
- **New character every reel:** never reuse the previous reel's character; change the look each time (gender, hair, outfit, colours, accessories).
- **Character that acts:** anime-style character with expressions (crying, laughing, smirking, eyes closed), doing things.
- **Movement, not standing still:** the character should walk, move and travel through different locations, with a carefree, fun (*masti*) vibe.
- **Camera work:** different camera angles per line (wide, close-up, low angle, dutch tilt, feet shot), with cuts and transitions (whip-pan, flash, dip to black). Avoid one static framing.
- **Visual signs for words:** when a lyric names something, show it (e.g. "दिल" → a heart, "दर्द" → a breaking heart, "देख" → an eye, "ख्वाब" → a dream bubble).
- **Background:** always colourful and attractive (said 2026-12-04): a rich gradient per scene or chapter (deep violet-pink, electric blue, teal-green, magenta-red) with big soft glow blobs that drift, sparkles and a glowing grid floor. Never a plain black or near-black background. Keep cards as dark glass so text stays readable. Example: `Bg` in `projects/2026-12-04-claude-editing-yt/src/ui.tsx`.
- **Text on screen:** for song reels, show **only the song's lyrics**, music-video style (Devanagari, word by word, lower third, key words coloured), clear of the face and of Instagram's bottom caption area. No other captions or hooks unless asked.
- **Audio:** use the user's track as-is. Sync cuts, steps and signs to the beat and to the lyric timing.
- **Transitions:** professional and varied, never one repeated move: whip-pan, zoom-through, 3D cube flip, vertical swipe, shutter/iris reveal, with directional motion blur and a matching whoosh/boom/shutter sound (the ui-explainer engine has these as `tr`).
- **Handle:** the user's Instagram is **@anshul_rathaur47**. Put it on every reel; The Media Times .live branding is only for news reels.
- **AI/tech handle (said 2026-12-16):** AI and tech promo reels (tool launches, AI agents, explainers) use **@learnwithanshul.ai** instead.

## Tools and how to render

- **Start of every session:** run `bash tools/setup.sh`. It reinstalls whatever the fresh container is missing and prints a ✅/❌ checklist. See `tools/README.md` for each tool.
- Installed toolset: FFmpeg, yt-dlp (+ Deno), Whisper (`tools/transcribe.py`, faster-whisper small model), Remotion (`tools/remotion-starter/`), Hyperframes (`tools/hyperframes-starter/`), and `tools/sfx.py` for SFX/music from Openverse and Freesound. Official Remotion and Hyperframes skills are in `.claude/skills/`.
- **3D animation:** two options are set up.
  - **Blender 4.0** (headless, Python-scripted): use it for real 3D scenes, lighting and characters. Example: `tools/blender/test_scene.py`. It renders in software (about 7 s per 1080x1920 frame with Eevee), so preview at low resolution and render the full video in the background.
  - **Remotion + three.js** (`tools/three-starter/`, from GitHub `remotion-dev/template-three`): use it for fast code-driven 3D motion graphics. Render with `--gl=swangle`.
- **Use Whisper for lyric timing:** run `python3 tools/transcribe.py <song> --lang hi --no-vad` and sync lyrics, cuts and signs to the `.words.json` timings instead of guessing.
- **SFX and music library (offline):** `assets/sfx/` holds 230 Kenney CC0 sounds (impacts, punches, footsteps, glass, clicks, UI, glitches) plus 20 code-made SFX (whooshes, whip-pan, riser, downlifter, boom, pop, ding, sparkle, glitch, camera shutter, heartbeat, heart-break, rain/wind loops, typing). `assets/music/generated/` has 3 code-made beds (sad piano 70 bpm, lofi 82 bpm, masti upbeat 120 bpm). Find sounds with `python3 tools/sfx.py search "<word>"` (add `--music` for music). All are CC0, so no credit is needed.
- When downloading SFX/music online, keep the credit lines in `assets/*/CREDITS.md` and remind the user about attribution for CC-BY sounds.
- Network status: Openverse search and Jamendo music downloads work. YouTube and Instagram are reachable but ask for a login from this server: download with `bash tools/download.sh <url> [folder]`, which uses `tools/secrets/youtube-cookies.txt` / `instagram-cookies.txt` if the user provides them (git-ignored, never commit or print them). Freesound's CDN refuses downloads from this server (HTTP 403), so use the local library or Openverse's other sources. Still blocked by policy: huggingface.co, api.elevenlabs.io, cdn.jsdelivr.net.
- Hindi text needs Devanagari fonts with proper text shaping. If they are missing, install them with `apt-get install -y fonts-noto-core` and use `ImageFont.Layout.RAQM`.
- Scripted renders: draw frames with Pillow and pipe them into ffmpeg (see `reel/make_story_reel.py` for the full character, camera, lyrics and signs pipeline). Render long jobs in the background and check preview frames (`--frames`) before a full render.
- Keep files under GitHub's 100 MB limit (use CRF ~20 with a `-maxrate` cap).
- **Paid tools need permission first:** Figma AI image generation spends the user's Figma credits, and Weave (AI video) spends Weave credits and isn't linked yet. Ask before every paid run.
- The container can't download from figma.com directly. Get AI images through the Figma connector's screenshot tool instead.

## Skills

- **All skills live in `skills/`** (one folder; `.claude/skills` points to it). `skills/INDEX.md` lists them by job. `bash skills/setup.sh` (also run by `tools/setup.sh`) fetches the pinned repos and links everything into `~/.claude/skills`.
- **`pro-editor` (load first for every reel):** researched pro rulebook (hook, 15-30 changes/min, shot variety, transitions, captions + safe zone x 65-900 / y 270-1250, easing, numbers, VO chain, colour, 3D look-dev, export, algorithm), a Remotion kit (`kit/ProKit.tsx`: transitions, word-by-word captions, counters, grain) and `scripts/qc.py` to check every export. Its table names the specialist skills (cinematography-director, cartoon-3d-short, kaomei-explainer-video, motionmaxxing, yt-script, soundexpert…) added 2026-12-13.

- `watch` (`.claude/skills/watch/`): study a video (link or file) frame by frame and save its editing style as a new `style-<name>` skill. Use when the user says "watch", "learn this video" or "copy this style". Downloads from links need the site to be reachable (YouTube and Instagram are blocked here right now), so ask for the video file instead. Use `--lang hi` for Hindi.
- `video-use` (`.claude/skills/video-use/`, from browser-use/video-use): edit raw footage by conversation, e.g. talking heads, vlogs, tutorials. It cuts filler words and dead air at word boundaries, colour grades, adds 30 ms audio fades, burns subtitles, adds animation overlays and checks its own render. Use it when the user drops raw clips and wants them edited. Transcription runs locally with Whisper (no ElevenLabs key needed). Put its `edit/` folder in `projects/<date>-<name>/edit` via `--edit-dir`, never inside `raw-videos/`. Always confirm the plan with the user before cutting.
- Remotion and Hyperframes skills from their official repos are also in `.claude/skills/`.
- **GitHub editing skills (about 120)**, vendored in `tools/external/` and linked into `.claude/skills/`:
  - **Video Studio** (Viprasol): halo-cut, bold-bounce, hook-lab, lyric-video, music-video, news-desk, news-explainer, regional-devotional, wedding-india, dual-subs, micro-drama, clip-miner, event-recap, finishing-pro and more.
  - **artemnovitckii editing:** storytelling, trial-reels, behind-the-person, explainer, split-screen.
  - **artemnovitckii animation:** zach-3d-films, low-poly, stick-figure, minecraft, kurzgesagt, map-route.
  - **rsdabid:** reel-editor.
  - Pick the one whose description fits the job.
  - The artemnovitckii kits are set up (user approved, 2026-11-25), and `tools/setup.sh` redoes this in a fresh container.
    - editing kit: venv, matting model, GSAP from npm
    - animation kit: three.js, Kokoro voice, Parakeet word timings
    - Their engines are patched to use the preinstalled Chromium.
    - Their transcription falls back to local Whisper when there is no Groq key.
  - Use local Whisper instead of Groq or ElevenLabs keys.
  - See `tools/README.md`.
- **Lemo-Opuscar** (`tools/external/lemo-opuscar`, skill `lemo-opuscar`): 99 film styles made fully in code (watercolor, ukiyo-e, oil paint, satellite briefing, teardown…). Library home is set by `LEMO_OPUSCAR_HOME` in `.claude/settings.json`. Core, voice and music packages installed. Needs ffmpeg 7+: a BtbN static build is installed in `/usr/local/bin` (user approved, 2026-11-28; `tools/setup.sh` reinstalls it), ahead of Ubuntu's 6.1.
- **OpenMontage** (`tools/external/OpenMontage`, skill `openmontage`): agentic video production with 12 pipelines. `make setup` done; API keys in its `.env` are empty, so only free/local providers work.
- **Open Higgsfield** (`tools/external/open-higgsfield`, from GitHub `wide-trace/open-higgsfield`): a Next.js studio for AI image and video generation (38 models: Soul, Seedance, Kling, Wan, Flux, Ideogram, MiniMax and more). Installed and builds (`pnpm dev` / `pnpm build`).
  - It calls the Higgsfield platform API (`platform.higgsfield.ai`, set in its `.env.local`) with the user's own key (`id:secret`). Every generation spends Higgsfield credits, so it is a **paid tool: ask before every run**.
  - Not usable yet: the environment's network blocks `platform.higgsfield.ai`, and no key is saved. When the user wants it, ask for the key with `request_credential` (that also allows the host). Never put the key in a file or chat.
  - Image/video inputs (start frame, references) also need a Vercel Blob token; text-to-image/video does not.
- **`spotify-lyric-reel`** (our own, in `tools/spotify-lyric-reel/`): a music-player "Spotify theme" lyric reel.
  - Now-playing card and lyrics that scroll and glow word by word.
  - Beat-reactive glowing bars, light leaks and particles; colours come from the cover.
  - One command aligns the user's lyrics to Whisper timings.
- **Music and effect skills from GitHub:**
  - `painted-animation`: hand-painted watercolour lyric music videos
  - `dancing-notes`: glowing notes that dance to the music
  - `remotion-motion-designer`: audio-reactive visuals, kinetic type, cinematic transitions
  - Repos in `tools/external/`: Remotion's music-visualization template, Spotify Wrapped in Remotion, an LRC lyric-video generator
  - Glow looks: `neon-orbit`, `neon-marquee`, `glow-cutout`, `glass-ribbon`, `lyric-video`
  - Hyperframes registry blocks: `spotify-card`, `light-leak`, `shimmer-sweep`, `glitch`, `grain-overlay`
- **Study a reference first:** for any reference reel the user sends, run `python3 tools/analyze_style.py <video> --name <slug> --words`.
  - Then read `references/analysis/<slug>/report.md` and the contact sheet.
  - Match its pacing (cuts per minute, shot length), cut-on-beat rate, motion mix, shot sizes, colour and text placement.
  - Use `watch` when the style should be saved as a reusable skill.

## 3D story reels (fast path)

- For a narration mp3 plus a `_hin.txt` story, use the `story-3d-reel` skill.
- Read only `tools/story3d/CATALOG.md`. It covers the shared models and helpers in `tools/story3d/lib/`, `scripts/new_project.sh`, the preview, chunked-render and finish scripts, and the camera and pose rules.
- Do not re-read old project files in full.

## Learned styles

- **Phone wall** (`tools/phone-wall-reel/`, made 2026-12-02 after the user did not like the ui-explainer cards for the Faceless Shorts reel): faceless AI/tool promo reels. Deep violet-pink night background with a grid floor, 3D phones playing our own earlier reels (proof that Claude made them), glass UI scenes (chat app, settings, storyboard, timer, conveyor, comment CTA), big bold Poppins Black captions word by word with a yellow marker on key words, and whip/push/zoom/flash transitions with motion blur and SFX. Run `python3 tools/phone-wall-reel/make.py <script.json>` (see its docstring; scenes in `src/scenes.tsx`, `prep_clips.sh` refreshes the phone clips). Example: `projects/2026-12-02-faceless-shorts/phonewall.json`.
- `style-ui-explainer` (`.claude/skills/style-ui-explainer/`): faceless tech/AI explainer reels — VO over animated UI cards, word-by-word Hinglish captions with boxed italic-serif key words, dashed-arrow camera moves, cream or black-green theme, "Comment WORD" CTA. Engine: `tools/ui-explainer-reel/`. Use for "is type ki reel" with a tool / offer / how-to VO.

## Workflow

1. Save inputs into the right folders (audio → `assets/music/`, lyrics → `references/`).
2. Create `projects/<date>-<name>/` with a `notes.md` (idea, scene plan, decisions).
3. Render preview frames, check them visually, fix issues, then render the full video.
4. Copy the final video to `exports/` and send it to the user.
5. Commit and push to the working branch when done.
6. Lyric timing is usually estimated from the audio. Tell the user so they can ask for adjustments.
