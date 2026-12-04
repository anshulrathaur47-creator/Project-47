# Bagula 3D: the fox's harsh words saved the crane (ReelAudio-54950)

**Input:** `assets/music/ReelAudio-54950.mp3` (46.4 s Hindi narration), text in `references/ReelAudio-54950_hin.txt`.
- Timings come from Whisper (`--no-vad`); 26–36 s was re-transcribed in short windows and checked against the speech energy.
- All timings are estimated.

**Twist:**
- The crane pulls the bone from the fox's throat and asks for a reward. The fox snarls, "Get lost, be thankful you're alive." Everyone calls the fox ungrateful.
- But the fox had seen a crocodile gliding up behind the crane. Its wounded throat could only manage a snarl, and that was enough to make the crane freeze, then fly. The crocodile's jaws snapped shut on empty air.
- Angry, the crocodile caught the fox's leg. The fox wriggled free and limped off.
- A monkey in a tree saw it all. It bound herbs on the fox's leg, then leapt branch to branch to the crane and told it the truth.
- The crane came back, this time to say thank you.

## Look (fast mode: no shadow maps)
- **River scene:** the same as the earlier river reels, plus three trees with branches for the monkey's leaps and a herb bush.
- **New models** (`src/Beasts.tsx`):
  - **Fox:** orange fur, white chest, cheeks and tail tip, dark socks. It can snarl with its ears flattened and fangs showing, limp with the hurt leg raised, and lie down. It has throat scratches and a green herb bandage.
  - **Crane:** a white body, a long Bézier neck, a yellow beak, a red crown and flapping wings. It can reach into the fox's mouth, droop sadly, fly and bow.
  - **Fish bone.**
- **Reused:** the crocodile from the monkey reel; a new bonnet-macaque colouring for the monkey.
- **Grades:**
  - sepia old film for the story everyone tells (0–9 s), then ◀◀ rewind
  - a red vignette while the crocodile creeps up
  - a white flash and shake when the jaws snap shut
  - sunset for the three friends at the end

## Render
Rendered in 750-frame chunks:

```
render_chunks2.sh <dir> Bagula3D 1440 0 1
```

The chunks are joined, the narration is muxed in, and the result goes to `exports/2026-11-30_bagula-3d_v1.mp4`.
