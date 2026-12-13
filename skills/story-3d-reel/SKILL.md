---
name: story-3d-reel
description: Make a 3D animated Hindi story reel (moral/twist story narration, ReelAudio-*.mp3 + _hin.txt) with the shared story3d kit — humans, monkey, crocodile, elephant, ants, bear, fox, crane, mosquito, axes, river/forest/room scenes. Use whenever the user sends a narration mp3 + text for a story reel.
---

# Story 3D reel

Read **`tools/story3d/CATALOG.md`** first. It is the only file you need for the APIs, the coordinates, the workflow commands and the camera rules. Do not re-read old project files in full; grep the one reel the catalog points to for the staging you need.

User preferences, learned from feedback:
- **Twist story told with grades:**
  - sepia for "the story everyone tells", then ◀◀ rewind into the truth
  - warm memory grades
  - a golden or sunset moral
- **New character looks every reel**, with expressive faces, tears and signs for key words (a heart, a red drop, glowing eggs…).
- **Subtitles:** only the narration lines, in static Devanagari.
- **Render mode:**
  - Fast mode (no shadow maps) is the default.
  - Use full shadows when the user asks for shadows ("parchai", "shadow").
- **When done:**
  - export, commit and push, and send the file
  - reply in Hinglish with the story beats
  - give a caption idea
  - say the timing is Whisper-estimated
