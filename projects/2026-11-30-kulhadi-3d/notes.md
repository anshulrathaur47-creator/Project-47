# Kulhadi 3D: the second woodcutter took the risk (ReelAudio-93871)

**Input:** `assets/music/ReelAudio-93871.mp3` (70.7 s Hindi narration), text in `references/ReelAudio-93871_hin.txt`.
- Timings come from Whisper (`--no-vad`); 16–40 s was re-transcribed in short windows.
- All timings are estimated.

**Twist:**
- Everyone calls the boy who threw his iron axe into the river greedy. But he didn't want to leave his luck to someone else's accident.
- The first woodcutter's axe slipped by mistake. The river goddess rose with gold and silver axes and gave him all three for his honesty.
- The boy chose to make his own chance: he threw his axe in on purpose, and lost it.
- Moral: throw your axe again, a hundred times, a thousand times. Success makes you "brave"; failure makes you "a fool". He was content because he chose for himself.

## Look (fast mode: no shadow maps)
- **River scene:** the same as the monkey reel (shader water, ripples, reeds, banks), plus the woodcutters' tree with a chopped notch, a woodpile and a rock.
- **New models:** iron, gold and silver axes (`Axe`, `Held`); thrown axes fly on a spinning arc into a splash.
- **New characters:**
  - the boy: plum kurta, cream dhoti
  - the old woodcutter: saffron turban, white moustache
  - the river goddess: gold blouse, white saree, gold pallu, a halo and a warm glow; she rises out of the water
  - three villagers
- **Visual signs:**
  - "100, 1000": axes rain into the river all along the bank
  - "नदी का रुख ही मोड़ दो": the river fills with golden light
  - "बहादुर": a golden grade with sparkles and a raised gold axe while the villagers cheer
  - "बेवकूफ या लालची": sepia, the villagers point and laugh
- **Grades:**
  - sepia old film for the story everyone tells (0–5.7 s) and the "fool" line (52.6–57 s)
  - a warm memory grade for the first woodcutter (9.7–16.5 s)
  - sunset for the ending: carving a new axe, then throwing again, with a faint golden glimmer under the water

## Render
Rendered in 750-frame chunks:

```
render_chunks2.sh <dir> Kulhadi3D 2160 0..2
```

The chunks are joined, the narration is muxed in, and the result goes to `exports/2026-11-30_kulhadi-3d_v1.mp4`.
