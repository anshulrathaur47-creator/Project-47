# Faceless Shorts (UI-explainer reel)

- **Input:** `vo.mp3` (46 s Hinglish VO, from reel DgQkmjZzYtZ) and its English text in `references/faceless-shorts_text.txt`.
- **Style:** `style-ui-explainer`, dark theme (black + green glow, gold/red key words), engine `tools/ui-explainer-reel/`.
- **Timing:** Whisper segments (`vo.words.json`); each script line has `"at": [start, end]` taken from them. Captions were rewritten in Roman Hinglish from the audio, since Whisper's Devanagari was garbled.
- **Scenes (11):** hero (channel studio, "Lakhon views") → compare (camera/editing/animator struck, "ZERO EDITING") → big "FREE" skill → steps (Settings, Skills, Upload) → chat typing `/faceless-shorts 3 din na soye…` → plan checklist (script, 14 scenes, facts) → render/download → "ek Short mein sab" checklist → chat with a screenshot ("isi style mein") → daily terminal (topic, render, YouTube upload) → CTA "FACELESS" comment box with DM reply.
- **Handle:** "The Media Times .live" from `brand-kit/` (change `handle` in `script.json` if this goes on another page).
- **Export:** `exports/2026-12-02_faceless-shorts_v1.mp4` (47.4 s, -14 LUFS).
- Engine change: `make_reel.py` now takes hand-picked line times (`"at"`), and skips copying or re-transcribing a VO that is already in the project.

## v2 (2026-12-02)
- User asked for "ekdum professional" transitions and the handle **@anshul_rathaur47** (not The Media Times).
- Engine now has per-scene transitions (`tr`): whip → zoom (FREE) → push → flip → whip → flip → push → iris (screenshot, with shutter) → arrow → zoom (CTA, with a riser before it). Directional motion blur (SVG), light streaks, bloom, light sweep on landing, and a sound per transition type.
- Export: `exports/2026-12-02_faceless-shorts_v2.mp4` (47.4 s, -14.1 LUFS).

## v3 (2026-12-02): new look
- User: "ye template accha nahi lag raha, kuch dusra try karo".
- New engine `tools/phone-wall-reel/`: 3D phones playing our real 3D reels (Sheru Bhai, Kaliya, Bandar, Machhar, Bhalu, Kulhadi...), glass UI, big bold captions with yellow marker key words, violet-pink background with grid floor, upbeat 120 bpm bed.
- 12 scenes: phone wall + LAKHON VIEWS → camera/editing/animator crossed out → code editor → phone → KAISE? + FREE skill + DM link → settings > skills > upload → chat typing /faceless-shorts + topic → script + 14-scene storyboard + FACTS CHECKED → HAAN + timer → SHORT READY → voice/captions/animation/music chips → 5 phones fan (5 STYLES) → trending screenshot → same style → roz subah 7:00 conveyor with UPLOADED → COMMENT FACELESS + DM + Follow @anshul_rathaur47.
- Script: `phonewall.json` ("|" marks caption phrase breaks). Export `exports/2026-12-02_faceless-shorts_v3.mp4` (47.4 s, -14.1 LUFS).
