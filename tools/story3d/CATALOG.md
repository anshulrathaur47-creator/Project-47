# Story-3D kit: catalog (read this instead of the old project files)

The kit used for every 3D story reel since Nov 2026: Remotion, @remotion/three and three.js, with 1080×1920 at 30 fps. All models are hand-made in code.

**Files:**
- `lib/`: shared models and helpers. A new project symlinks them, so a fix here reaches every new reel.
- `scripts/`: new project, previews, chunked render, finish.
- `template/Story.tsx`: the starting story file.

## Workflow (about 6 tool calls before the full render)
1. **Save the inputs and get timings.**
   - Copy the mp3 to `assets/music/` and the txt to `references/`.
   - Run `python3 tools/transcribe.py <mp3> --lang hi --no-vad`.
   - Print the timings with `python3 tools/story3d/scripts/words.py <mp3 base>.words.json`.
   - **Gaps:** cut a wav with ffmpeg, then run `python3 tools/story3d/scripts/whisper_window.py <wav> <offset> <out.json>`. Use windows shorter than 12 s, or Whisper loops.
2. **Create the project:** `tools/story3d/scripts/new_project.sh <YYYY-MM-DD-name> <Comp> assets/music/<file>.mp3`. It prints the frame count (audio length + 1.6 s).
3. **Write the story in `projects/<name>/src/<Comp>.tsx`:**
   - `SUBS`: Devanagari lines from the user's txt, timed to Whisper.
   - `T`: beat times.
   - `modeAt`: grades.
   - Actor functions of t, and `camAt(t)`.
4. **Preview:** run `bash tools/story3d/scripts/stills.sh <Comp> s <frames…>` from the project dir. It renders 2 stills at a time; use about 25 frames. Then `python3 tools/story3d/scripts/sheet.py out/sheet.jpg 9 out/s_*.png` and Read the sheet. Fix, then re-preview only the frames that changed.
5. **Render** (detached; it survives the tool timeout):
   - `setsid nohup bash tools/story3d/scripts/render_chunks.sh $PWD <Comp> <frames> 0 1 2 … > out/chunks.log 2>&1 < /dev/null & disown`
   - Use 750 frames per chunk.
   - Wait with a background `until grep -q "chunk N" out/chunks.log; do sleep 30; done`.
6. **Finish:**
   - `bash tools/story3d/scripts/finish.sh projects/<name> YYYY-MM-DD_<name>_v1.mp4 <secs>`. It joins the chunks, muxes the audio, keeps the file under 100 MB, writes the contact sheet `out/cs.jpg` and deletes the parts.
   - Then commit the export, push, and send it with SendUserFile.
   - Write `notes.md` (story, look, render) and commit the project before rendering.

**Speed:**
- Fast mode, with no shadow maps and `Blob` contact shadows: about 25–40 s of render per 1 s of reel. This is the default.
- Full shadows: pass `shadows` to `<ThreeCanvas>` and `OutdoorLight shadows`. For a room, use a DirectionalLight with castShadow and a 2048 map, plus a SpotLight (see the Machhar reel). About 20 s per 1 s, because the room is small.

## Coordinates and rules that saved re-renders
- Models face **+z** at yaw 0. Use `yawTo(a, b)` to face b, and `rotY(offset, yaw)` to place things in a model's frame.
- A camera too close is the most common bug.
  - Face close-up: `faceCam(headOf(act), yaw, 1.5)`, about 1.5 m from a human head.
  - Animals: about 2–2.5 m.
  - Insects at scale 0.012: 6–8 cm, with near = 0.002.
  - Always check that a trunk or bush is not between the camera and the subject.
- **River scene (`River`):**
  - Near bank z > −0.4; water at `WY` = −0.12 between z −0.4 and −9 (opaque, so it hides submerged bodies); far bank z < −9.
  - Use `clear` to keep grass and reeds away from spots.
- **Lying human:**
  - Wrap it in `<group position={[0, 0.12, 0]} rotation={[-PI/2, 0, 0]}>`; the head then goes toward −z from the feet.
  - The forearm top is at about y = base + 0.15.
- **Arm angles** (`armL`/`armR` = [x, z]):
  - x < 0 swings forward and up (−3 is overhead).
  - **armR z > 0 / armL z < 0 point outward**: arms open, waving.
  - Chest pat: arm [0.5, ±0.1] with elbow −2.35. Hand to chin or mouth: arm [−0.35 or −0.75, ±0.1] with elbow −2.45.
- **Typical grades:**
  - sepia for "the story everyone tells", then a ◀◀ rewind into the truth
  - warm "memory"
  - "slowmo" red vignette for tense beats
  - golden or sunset for the moral
- **Subtitles:** narration only, static Devanagari at top 1300.

## lib/Real.tsx: core
- **Helpers:** `clamp, lerp, smooth, seg(t,a,b)` (eased 0→1), `rng(seed)`.
- **Textures:** `canvasTex, dirtTex, barkTex, mudTex, woodTex, clothTex, furTex, strawTex, ropeTex`.
- **Materials:** `mat(key, make)` (cached), `skinMat, clothMat, furMat, plainMat(c, rough, metal), basicMat`.
- **Geometry and meshes:**
  - `GEO`: sphere, sphereLo, box, cyl, capsule, lidTop (eyelid), arc (mouth), cone, hairCap.
  - `M`: a mesh with g, m, p, r, s and shadow.
  - `Seg`: a limb segment.
  - `Branch {a, b, r0, r1, m}`: a cylinder between two points.
- **Human `{look: HLook, p: HPose}`:** about 1.75 m, origin at the feet.
  - HLook:
    - `lion: "lion" | "lioness"` swaps the head for a lion head (mane of ~120 soft drooping locks, broad nose bridge, dark nose, white whisker pads, amber eyes with dark rims); `mane`, `fur`, `shades` (sunglasses), `chain` (gold chain). Redone 2026-12-02 to look like the user's Sheru Bhai picture.
    - skin, hair
    - `hairStyle`: short, bun, kid, kidgirl, bald, bob (shoulder-length)
    - top, `topStyle`: kurta, blouse, shirt, frock
    - bottom, `bottomStyle`: dhoti, saree, shorts, pants
    - optional: pallu, stubble, moustache, beard, glasses, vest (sleeveless jacket), cap, turban, chappal, worn, bindi, lip
  - HPose (`hRest()`):
    - walk, phase, armL/armR, elbowL/R
    - headYaw/Pitch/Roll, spine, sit (0..1)
    - eyes (lid 0..1.2), brow, anger, mouth, smile, tear, lookX/Y
    - handR/handL: React nodes held in the hand
- **Monkey `{look: MLook, p: MPose}`:** a seated macaque about 0.45 m tall; use scale 1.25–1.3.
  - MLook: fur, furLow, chest, face.
  - MPose: lean, head*, armL/R, elbows, eyes, brow, mouth, grin, tail, plus tear, scarf, fruit.
  - To run, pitch the group about 0.95 and swing the arms. To jump, use `arc`.
- **Foliage:**
  - `useLeaves(blobs[{c, r, n}], seed, size)` returns an instanced leaf mesh.
  - `useGrass(n, seed, area(r) => [x, z] | null, h, tint)`.
- **Sky:**
  - `SkyEnv {preset, name}` gives the sky and IBL. `sunDir(preset)`.
  - `nightSkyMat()` is a star shader for a big sphere.
- **Wolf `{p: WPose}`, Sheep `{p: SPose}`** come from the wolf and sheep reels.

## lib/Stage.tsx: building blocks (fast mode)
- **Types and vectors:** `V, lerp3, add, yawTo, rotY, arc`.
- **People and camera:**
  - `Act`; `headOf(act)` works standing, sitting or lying.
  - `Cam`, `CameraRig {cam}`, `faceCam(head, yaw, d, side, up, fov)`.
- **Contact shadow:** `Blob {at, sx, sz, yaw, o, y}`.
- **Lighting:** `PRESETS` (morn, day, noon, golden, eve, sunset, gloom) and `OutdoorLight {name, shadows?, focus?}`, which gives sky, sun, fill and fog.
- **River scene:**
  - `River {t, glow?, clear?}`: banks, shader water, reeds, far trees, hills. `glow` 0..1 makes the water golden.
  - `WY`; `Ripples {rings: [x, z, age][]}`.
- **Trees and ground:** `Tree {at, h, branches: [fromY, toPoint][]}`, `groundMat()`.
- **2D layer:**
  - `Overlay {t, frame, subs, grade, cuts, flashes, blackDips, end, rewind, shake}`: subtitles, grade tints, vignette, dips and flashes.
  - `gradeFilter(grade, frame)` for the CSS filter of the 3D layer.
  - `layerTransform(frame, grade, rewind, shake)`.

## Saved casts (`lib/Characters.tsx`)
- **Dholakpur-style kids** (our designs, not copies), from `projects/2026-12-01-kaliya-3d`. For their village akhada set, the cot, the gada and the garlanded photo, grep that reel.
  - `KALIYA`: a chubby wrestler, scale [0.84, 0.7, 0.84]
  - `BHEEM`
  - `KALIYA_BABA`
  - `DHOLAKPUR_KIDS`
- **Cartoon leaders:** `LEADER_A` and `LEADER_B`, from the Dost Zone reel.
- Each cast is `{look, scale}`. Render it as `<group scale={c.scale}><Human look={c.look} p={pose} /></group>`, and pass `s: c.scale[1]` to `headOf`.

## Animal and prop models (each origin on the ground, facing +z)
| File | Export | Size / scale | Pose fields (rest fn) |
|---|---|---|---|
| `Croc.tsx` | `Croc {p}`, `Turtle`, `Heart {glow}` | croc 3 m, use scale 0.8; body y about −0.26 in water | CPose (`cRest`): phase, swim, jaw, eyes, sad, red (red eyes), tear, headYaw/Pitch, turn. TPose: neck, mouth, eyes, headYaw |
| `ElephantAnt.tsx` | `Elephant {p}`, `Ant {p, hero}` | elephant 2.6 m; ant built 1 unit, scale 0.045 | EPose (`eRest`): walk, phase, stomp, lie, roll, trunk (curl to sniff), ears (umbrella), head*, eyes, smile, mouth. APose: phase, walk, fist, look, angry, mouth, carry |
| `Bear.tsx` | `Bear {p, fur?, hi?, snout?, chest?, scarf?}` (colours; `chest={null}` hides the cream V; brown cubs in the Takla Lakha reel), `Bush {s, seed}` | about 1 m at the shoulder, scale 1.1 (cubs 0.8) | BPose (`bRest`): walk, phase, rear (stand up), jaw (roar), headPitch/Yaw, eyes, sniff |
| `FoxCrane.tsx` | `Fox {p}`, `Crane {p}`, `Bone` | fox 0.45 m; crane 1 m | FPose (`fRest`): walk, phase, mouth, snarl, head*, eyes, brow, lie, lift (hurt leg), wound, bandage, ears (flatten), tail. KPose (`kRest`): reach (beak forward and down), bow, sad, flap, fly, phase, beak, eyes, headYaw, walk |
| `Mosquito.tsx` | `Mosquito {p, male}`, `Palm {skin}` | built about 1 unit, scale 0.012 | QPose (`qRest`): fly, phase, tremble, eyes, sad, eggs (glow), tear, squash, headPitch, sip |
| `Axe.tsx` | `Axe {metal, glow}`, `Held {metal}` (put in handR), `metalMat` | handle 0.8 m | metal: iron, gold, silver |

## Finished reels to copy staging from (read only the part you need, e.g. with grep)
| Reel | What it has |
|---|---|
| `projects/2026-11-29-bandar-dost-3d` | river, jamun tree, monkey riding a crocodile, night river with moon, chest-pat heart sign |
| `projects/2026-11-29-chiti-3d` | elephant and ants, storm, rain, lightning, macro ant shots |
| `projects/2026-11-29-bhalu-dost-3d` | forest clearing, climbing tree, bear, two friends, slow-mo beat |
| `projects/2026-11-30-kulhadi-3d` | river goddess rising (halo, glow), thrown axes, villagers cheering and mocking, golden water |
| `projects/2026-11-30-bagula-3d` | fox, crane and crocodile lunge, monkey binding herbs, branch-to-branch leaps |
| `projects/2026-12-01-machhar-3d` | **full-shadow night room** (window bars, lantern spotlight, dawn sun), insect macro shots, slap |
| `projects/2026-11-28-chakki-3d` | village shop and mansion, night sea with boat, magic mill |
| `projects/2026-11-28-kambal-3d`, `2026-11-27-bhediya-3d` | winter village, beggar and blanket; wolf and sheep, villagers |
