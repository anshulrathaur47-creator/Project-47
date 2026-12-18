# Pro-editor skill repos on GitHub (research, 2026-12-13)

These are open-source Claude Code / agent skill repos (SKILL.md folders or agent-run toolkits) for pro editing, motion graphics, sound, captions, retention, cinematography and 3D. They are ranked by how useful they would be for **our reels made in code**: faceless fact reels, 3D animated story reels and Hindi lyric reels (9:16, local, free).

**How this was checked:** I searched with `gh api search/repositories` and `search/code`. Star counts, last-push dates and licences come from the GitHub search API on 2026-12-13. I listed SKILL.md paths with code search, and read each README (plus the LICENSE file where the licence was unclear) via raw.githubusercontent.com. I did not clone or install anything. The `repos/OWNER/NAME` endpoint is blocked in this session, so the file trees come from code search. Repos without a code-search index were checked by fetching their SKILL.md over raw.

**Excluded because we already have them:** Viprasol, artemnovitckii (editing and animation), rsdabid, Joker-chichi/claude-mv-skill, remotion-wrapped, dancing-notes, Lyrics-Video-Generator, myceldigital, the Remotion official skills and music template, HeyGen hyperframes, video-use, OpenMontage, lemo-opuscar, open-higgsfield, facefusion, anthropics/skills and the ffmpeg-* skills.

**Note:** `tuzhechen2005/opus-video-skills` (MIT, 640★) contains `painted-animation` and `kinetic-reel`. Its painted-animation is adapted from `JohnHeibel/ClaudeAnimationBase` (MIT, 3.6k★). Our installed `painted-animation` skill probably comes from one of these two, so check that before adding either.

---

## Top 15, ranked

| # | Repo | ★ | Last push | Licence | Paid keys? | Fits |
|---|---|---:|---|---|---|---|
| 1 | [fahniazz/claude-shorts-skills](https://github.com/fahniazz/claude-shorts-skills) | 685 | 2026-12-11 | MIT | No (VO can be any TTS or our mp3) | 3D story reels, captions |
| 2 | [kaomei/explainer-video](https://github.com/kaomei/explainer-video) | 326 | 2026-12-13 | MIT | No ("no paid image or video API keys needed") | Faceless fact reels |
| 3 | [Barty-Bart/motion-graphics](https://github.com/Barty-Bart/motion-graphics) | 1,799 | 2026-10-13 | MIT (LICENSE file; the API shows NOASSERTION) | No | SFX design, B-roll |
| 4 | [atomcut/soundexpert](https://github.com/atomcut/soundexpert) | 0 | 2026-12-10 | MIT | No (optional prompt recipes for ElevenLabs and Stable Audio) | Sound design and mix |
| 5 | [Jakeschincariol/youtube-agent-skill](https://github.com/Jakeschincariol/youtube-agent-skill) | 9,788 | 2026-09-16 | MIT | No ("no API key") | Hooks, retention, thumbnails |
| 6 | [EGSECDA/vocaloid-style-mv-pipeline](https://github.com/EGSECDA/vocaloid-style-mv-pipeline) | 344 | 2026-11-04 | MIT | Optional (AI image tooling) | Lyric reels |
| 7 | [remi-kailli/blender-procedural-animation-skill](https://github.com/remi-kailli/blender-procedural-animation-skill) | 158 | 2026-12-09 | MIT (LICENSE file) | No | Blender 3D story films |
| 8 | [Tejashmakwana/motionmaxxing](https://github.com/Tejashmakwana/motionmaxxing) | 2,174 | 2026-10-06 | Apache-2.0 | No (ElevenLabs optional) | Motion-design quality gates |
| 9 | [charlie947/motion-graphics-skills](https://github.com/charlie947/motion-graphics-skills) | 1,001 | 2026-10-11 | MIT | No ("nothing here needs an API key") | Mograph, charts, reel export |
| 10 | [kevinbadi/claude-motion-faceless-skills](https://github.com/kevinbadi/claude-motion-faceless-skills) | 21 | 2026-10-24 | MIT | No ("no paid APIs") | Faceless fact reels (74 looks) |
| 11 | [iart-ai/motion-skills](https://github.com/iart-ai/motion-skills) | 2,999 | 2026-12-09 | MIT | No (the hosted iArt app is optional) | Animation principles, infographics |
| 12 | [jayaprakash-pixel/cinematography-director](https://github.com/jayaprakash-pixel/cinematography-director) | 2 | 2026-12-01 | Apache-2.0 | No | Camera language, vertical reframing |
| 13 | [heygen-com/hyperframes-community-skills](https://github.com/heygen-com/hyperframes-community-skills) | 342 | 2026-11-24 | Apache-2.0 | No | 3D captions, collage explainer |
| 14 | [EL4CTEO/blender-skills](https://github.com/EL4CTEO/blender-skills) | 5,802 | 2026-12-11 | MIT | No | Blender camera, NPR, compositing |
| 15 | [wish-motion/skills](https://github.com/wish-motion/skills) | 244 | 2026-12-08 | MIT | No | Music-video styles, CC0 instruments |

### 1. fahniazz/claude-shorts-skills
- **Skills:** `cartoon-3d-short`, `captions`, `minecraft-shorts`, `minecraft-story`, plus `engines/minecraft` (a three.js voxel engine with 70+ acting moves).
- **What it adds:** the closest match to our 3D story reels. It makes 55-70 s vertical cartoon story shorts (2D characters in a 3D world), using three.js inside Remotion. It includes script formulas, a shot plan, camera work, acting presets, a sound mix, QA review sub-agents and a final gate. Its creators report millions of views on these shorts. The `captions` skill renders word-synced captions as a separate green-screen or ProRes-4444 alpha clip, kept clear of the Shorts UI.
- **Watch out:**
  - Tested on Windows and macOS only; Linux is "not tested yet".
  - `minecraft-story` installs sub-agents via `scripts/install.mjs`.
  - The README's macOS steps use the official Homebrew and claude.ai `curl | bash` installers. These are standard, but we don't need them.
  - The Minecraft textures must be extracted from your own game copy (none are shipped).

### 2. kaomei/explainer-video
- **Skills:** one `explainer-video` skill with 132 deterministic Three.js / WebGL / Canvas style templates (`styles/*/STYLE.md`).
- **What it adds:** style recreations of big faceless channels: Kurzgesagt cosmos, Vox halftone and relief maps, a 3Blue1Brown matrix look, Johnny Harris 3D globe maps, a LEMMiNO noir dossier, TED-Ed paper cut, Alan Becker stickman, and more. It also has 32 templates for Shorts, CLI demos and 3D launches, with voice, captions, sound and automatic overlap QA. This is a big upgrade in look variety for fact reels (maps, globes, dossiers, data).
- **Watch out:** the README is large and marketing-heavy, but the templates are code. The same author's `stickman-video-director` (11.5k★) has a free code engine (mode B), but its mode A uses paid video models (Gemini and others) and it advertises "API partners".

### 3. Barty-Bart/motion-graphics
- **Skills:** `motion-broll`, `sound-effects`, `object-separation`, `explainer-high-energy`, `explainer-default`, `explainer-engaging`.
- **What it adds:**
  - `sound-effects` places real SFX on the beat and measures them, with a CC0 SFX pack (`skills/sound-effects/sfx/`, licences listed).
  - `object-separation` does local person/product matting.
  - `explainer-high-energy` makes a 12-20 s beat-locked kinetic-type promo.
- **Watch out:** the README pushes a paid Skool course, but the skills themselves are free. The fonts are OFL and the icons come from Lucide (ISC).

### 4. atomcut/soundexpert
- **Skills:** `skills/soundexpert/SKILL.md` (verified to exist).
- **What it adds:** our biggest gap, a sound designer's method. It covers:
  - spotting hits to the frame (contact, apex)
  - weighting which moments get a sound
  - treatment options
  - UCS search vocabulary
  - layering (transient, body, tail)
  - ducking, and loudness to each platform's LUFS target with true-peak limiting
  - a review checklist (masking, repetition, phone speakers, licences)
  - measuring tools
- **Watch out:** it is brand new with 0 stars. Read every script before installing. It searches Freesound (whose CDN is blocked for us) and paid libraries, so pair it with our local `assets/sfx`.

### 5. Jakeschincariol/youtube-agent-skill
- **Skills:** `yt-script`, `yt-viral`, `yt-shorts`, `yt-retention`, `yt-package` (title and thumbnail linted as one pairing), `yt-edit` (transcript to edit decision list), `yt-chapters`, `yt-seo`, `yt-plan`, `yt-audit`, `yt-comment`.
- **What it adds:**
  - 21 hook formulas with a scored hook
  - title and thumbnail packaging
  - a reader for retention-graph exports
  - finding the Shorts inside a long video
- **Watch out:**
  - It is text and strategy only, no rendering.
  - It is YouTube-focused, but the hooks and retention rules carry over to Reels.
  - Several 0-1★ copies under other names exist (e.g. `arzikaa604-droid/youtube-agent`, `mpromp893-hue/Ol-mekie-`, relicensed to GPL). Use only the original.

### 6. EGSECDA/vocaloid-style-mv-pipeline
- **Skills:** `vocaloid-style-mv`, plus a project template: a Canvas2D + WebGL2 engine, a scene library, the JIZURA lyric-motion layer, audio-analysis and lyric-timing tools, Blender toon-3D shot scripts, and a Playwright + ffmpeg renderer.
- **What it adds:** a showreel-grade lyric-MV method (listen, concept, storyboard, build, review), built as deterministic frames that are a pure function of song time. It makes a natively re-laid-out 1080×1920 version, not a crop. The text treatment (kinetic tegaki typography) could raise the level of our lyric reels.
- **Watch out:** it is built for Japanese text. Devanagari shaping would need testing. The AI image tooling inside is optional.

### 7. remi-kailli/blender-procedural-animation-skill
- **Skills:** `procedural-blender-animation` (the pilot), `three-d-modeling`, `three-d-rigging`, `three-d-body-animation`, `three-d-hands-contacts`, `three-d-staging`, `three-d-mise-en-scene`, `three-d-lookdev`, `three-d-finishing`, `three-d-quality-review`.
- **What it adds:** short 3D films in Blender, entirely through Python. It includes golden poses, the 12 animation principles, a measured framing, cuts and retiming pass, a visual quality contract with gates, and a multi-agent review. Its body-animation and staging rules map directly onto our "character that acts and moves" preference.
- **Watch out:** written for Hermes Agent, so its paths need adapting to Claude Code. Check its Blender version against our 4.0.

### 8. Tejashmakwana/motionmaxxing
- **Skills:** one root `SKILL.md`.
- **What it adds:** an anti-slop quality pass for motion graphics. It sorts films into Slop, Mid and Maxxed, with numbered gates (e.g. G5 fails corner labels plus a held left headline). Its rules: one idea per film, a world with light and texture, measured easing, and cuts on motion. Use it as a reviewer over our phone-wall and ui-explainer reels.
- **Watch out:** promotes FinalMotion (a paid product), but the skill is Apache-2.0.

### 9. charlie947/motion-graphics-skills
- **Skills:** `brand-intake`, `motion-brief-writer`, `motion-prompt-writer`, `reference-to-motion`, `motion-effects`, `animated-chart`, `vox-explainer`, `title-sequence-3d`, `milestone-reveal`, `model-showdown`, `launch-video`, `apple-launch-film`, `loop-cover`, `newsletter-promo`, `reel-export`.
- **What it adds:**
  - `reference-to-motion`: copies a reference clip's motion
  - `animated-chart`: for number facts
  - `title-sequence-3d`
  - `reel-export`: 9:16 delivery
- **Watch out:** nothing notable.

### 10. kevinbadi/claude-motion-faceless-skills
- **Skills:** `motion-styles`, with 74 style cards: whiteboard, chalkboard, claymation, CRT terminal, manga and more.
- **What it adds:** each style has a canvas renderer and a synthesized score, rendered to 9:16 MP4 in headless Chrome. It is a quick way to give fact reels a fresh look each time.
- **Watch out:** only 21★. Its `./install.sh` copies files and installs the renderer, so read it first. It expects Chrome; we would point `CHROME_PATH` at our Chromium.

### 11. iart-ai/motion-skills
- **Skills:** `animation-principles`, `motion-art-direction`, `javascript-animation`, `animated-infographic`, `chart-animation`, `lower-thirds`, `explainer-video`, `talking-head-b-roll`, `remotion-video`, `repo-launch-video`. The README says 56+ skills across 19 packs; sibling repos include `iart-ai/manim-skills`, `iart-ai/data-animation-skills` and `iart-ai/web-animation-skills`.
- **What it adds:** solid fundamentals (easing, timing, art direction) and infographic and chart motion for fact reels.
- **Watch out:** the README is a funnel to the hosted iArt app (optional, paid). `npx iart-motion` runs a local studio from npm, so review it before running.

### 12. jayaprakash-pixel/cinematography-director
- **Skills:** one root `SKILL.md` (verified).
- **What it adds:** thinks like a Director of Photography. From a script or footage it chooses shot size, lens, movement, focus, light and continuity, with a reason for each. Its demo reframes a 2.39:1 film into a vertical Short (keeping faces whole, no upscaling punch-ins). This is useful for planning camera language in 3D story reels.
- **Watch out:** very new, with 2★. Read it fully before use.

### 13. heygen-com/hyperframes-community-skills
- **Skills:** `camera-3d-captions`, `vox-explainer`, `p5-paint-animation`, `duo`, `session-story`, `day-in-my-life`, `prod-by-claude`, `x-posting-license`.
- **What it adds:**
  - `camera-3d-captions`: captions in 3D space, with a moving camera and hero words placed behind the subject
  - `vox-explainer`: a 60-90 s collage explainer
  - `p5-paint-animation`: paint-on and handwriting animation
- **Watch out:** these are community skills. HeyGen's own caution says to review each one.

### 14. EL4CTEO/blender-skills
- **Skills (32):** `blender-core`, `blender-camera-framing`, `blender-compositing`, `blender-stylized-npr`, `blender-facial-shapekeys`, `blender-character-rigging`, `blender-animation`, `blender-lighting-lookdev`, `blender-time-of-day`, `blender-weather-fx`, `blender-video-editing`, `blender-geometry-nodes` and more.
- **What it adds:** evidence-driven Blender work: it renders proof, checks safe areas and clipping for a headline across a moving shot, and builds NPR/toon looks and facial shape keys for expressions.
- **Watch out:** it targets **Blender 5.2 LTS / 5.3**, and we have 4.0. Many API calls may differ, so use it mainly as method and reference. It installs as a Claude plugin marketplace.

### 15. wish-motion/skills
- **Skills:** `music-mv` (10 code styles), `real-music` (CC0 real-instrument samples, seamlessly extending an existing track), `claude-promo`.
- **What it adds:** more music-video styles, plus a way to lengthen a music bed to fit a reel.
- **Watch out:** the docs are mostly in Chinese (English README available). `claude-promo` copies Anthropic's promo look and says it is unofficial; avoid using it for brand-like output.

---

## Also worth knowing (lower priority)

| Repo | ★ | Licence | What it is | Why lower |
|---|---:|---|---|---|
| [Vincentwei1021/video-shotcraft](https://github.com/Vincentwei1021/video-shotcraft) | 26,740 | Apache-2.0 | Remotion promo skill: 124 shot-recipe cards and 150 motion previews, beat sync, sound design, frame QA, CapCut/JianYing export | Built for product promos; good to read for camera and shot recipes |
| [Vincentwei1021/video-talkcraft](https://github.com/Vincentwei1021/video-talkcraft) | 2,819 | **PolyForm Noncommercial** | VO-driven explainer: word-level sync, 108 motion cards, an "anti-PPT" camera system | **Commercial use needs the author's permission.** A monetised channel may count as commercial |
| [Vincentwei1021/anything2explainer](https://github.com/Vincentwei1021/anything2explainer) | 4,065 | **PolyForm Noncommercial** | Topic to narrated black-canvas explainer (edge-tts / Kokoro) | Same noncommercial licence; 16:9, 2-8 min |
| [feitangyuan/onetake](https://github.com/feitangyuan/onetake) | 5,169 | **PolyForm Noncommercial** | One continuous camera move, no cuts | Noncommercial; the commercial licence is $79 |
| [vincentsch/explainroo](https://github.com/vincentsch/explainroo) | 1,647 | MIT | Explainer studio: local Kokoro voice, Whisper timing, canvas renderer; fastest in the awesome-list test | Product-demo oriented; overlaps our engines |
| [andyhuo520/vibe-knowledge](https://github.com/andyhuo520/vibe-knowledge) | 1,165 | MIT | Fact to sourced knowledge short, 44 code styles (ink, pixel, news, investigation), 1080p60 | Chinese docs; its "enhanced" shots use Renoise (paid) |
| [adithya-s-k/manim_skill](https://github.com/adithya-s-k/manim_skill) | 1,437 | MIT | `manim-composer`, `manimce-best-practices`, `manimgl-best-practices` | Only for 3B1B-style maths visuals |
| [viettranx/3dviz-pro-max](https://github.com/viettranx/3dviz-pro-max) | 1,745 | MIT | 3D visualisation recipes (Three.js / Blender: anatomy, systems, science) | Built for interactive scenes, not video; installs as a plugin zip |
| [JamesDimachkie/make-the-film](https://github.com/JamesDimachkie/make-the-film) | 805 | Apache-2.0 | A 57-line process skill (find the cause-and-effect, test the riskiest shot first, picture and sound on one clock) | Process only, no code; a cheap win as a checklist |
| [Moessif/code-video-showcase](https://github.com/Moessif/code-video-showcase) | 632 | MIT | Beat-synced code showcase with music synthesised in numpy | Showreel format |
| [cumalibilgic/cinematic-3d-video](https://github.com/cumalibilgic/cinematic-3d-video) | 27 | MIT | One sentence to a three.js 3D video (title reveal, turntable, fly-through), 9:16 | Small; overlaps three-starter |
| [DenisHumen/cinema-skills](https://github.com/DenisHumen/cinema-skills) | 24 | MIT | `camera-framing`, `camera-lighting`, `camera-lens-and-movement`, `direct-performance`, `direct-scene-breakdown`, script skills | Early stage ("structure first"); colour-grade skill not written yet |
| [nemock/audio-cleanup-skill](https://github.com/nemock/audio-cleanup-skill) | 2 | MIT | Hum removal, denoise, EQ, loudness normalisation | Tiny; ffmpeg loudnorm covers most of it |
| [nateherkai/herk-edit-kit](https://github.com/nateherkai/herk-edit-kit) | 3,556 | MIT (LICENSE file) | HyperFrames footage kit: `cut-silences`, `cut-mistakes`, `short-form-edit`, `video-storytelling`, `motion-showreel`, `style-library` (406 motion styles), `hyperframes-video-beats` | For talking-head footage; overlaps video-use and Viprasol |
| [Melvynx/video-agent-skills](https://github.com/Melvynx/video-agent-skills) | 298 | MIT | 15 skills (`short-editing`, `broll`, `clips`, `steal`, `vox`, `outliers`, `insta-audit` …), own render engine | Talking-head, French; `insta-audit` connects Instagram via Treg |
| [digitalsamba/agent-video-toolkit](https://github.com/digitalsamba/agent-video-toolkit) | 3,016 | MIT | 17 skills incl. `blender`, `acestep` (music), `moviepy`, `video-design`, `parody-short` | Needs a cloud GPU account (RunPod, paid per use) and ElevenLabs for the best results; README installs uv via `curl … \| sh` |
| [arjun988/blender-skills](https://github.com/arjun988/blender-skills) | 7,241 | MIT | 94 Blender skills (anime-style, chibi, manga, rigging, animation, lighting, vfx) over the Blender MCP | Built for game assets; needs a live Blender MCP; `meshy-3d` is a paid API |
| [mromidev/claude-blender-skills](https://github.com/mromidev/claude-blender-skills) | 363 | MIT | `blender-film`, `blender-forest`, `blender-car-film` | Narrow; ElevenLabs mentioned |

## Avoid or flag

- **Fake copies:** many repos named `https-github.com-digitalsamba-claude-code-video-toolkit` (accounts such as gionmosley, emanc95, abdullah7yemen-stack, shadowralilo-max), plus `kush-coder/autopilot-claude-code-video-toolkit` ("Official Build & Verified Release"). These pose as the digitalsamba toolkit and are a common way to spread malware. Never use them.
- **vibe-motion/skills** (2,736★): no licence file, so all rights are reserved by default. Its interesting parts are `perspective-illusion`, `disney-animation-rule-skill`, `threejs-earth-render` and `colorize`. Read them, don't vendor them.
- **hypit-ai/hypit** (33k★): a modified Apache-2.0 licence with extra conditions. It clones viral videos with face swap and word swap. Risky for both licence and ethics.
- **fadelabs/phantom** (audio mix and master): AGPL-3.0 with a "patent pending" notice. Built for music production; we don't need it.
- **scenario-labs/skills** (5k★, MIT): 178 skills, but all of them drive the paid Scenario platform (Kling, Veo, Seedance, ElevenLabs, Meshy and others).
- **squall01337/mixamo-llm-mocap** (MIT): turns video into Mixamo animation. It needs GVHMR checkpoints from Hugging Face (blocked here), SMPL-X research registration and a GPU, and its docs are Windows `.exe` based.
- **kaomei/stickman-video-director:** its "Model Engine" mode uses paid video models, and it advertises paid API partners through Telegram. Only its code-engine mode is free.
- **Installers in general:** several repos install with `npx skills add …` (the third-party vercel-labs `skills` CLI) or their own `install.sh`. If we adopt one, copy the skill folder by hand after reading it, as we did with the existing vendored kits.

## Suggested next step (needs the user's OK; nothing installed)

1. Vendor **#1 fahniazz** (`cartoon-3d-short`, `captions`) and **#2 kaomei/explainer-video** into `tools/external/`, as read-only references for 3D story reels and fact reels.
2. Add **#3 Barty-Bart `sound-effects`** and **#4 soundexpert** for sound design. Audit soundexpert's scripts first.
3. Use **#5 youtube-agent-skill**, **#8 motionmaxxing** and **#12 cinematography-director** as review and planning layers. They are text only, with no runtime risk.
