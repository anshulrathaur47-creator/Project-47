# Pro Short-Form Editor Playbook (for a code-only editor)

Research compiled 2026-12-13 for Instagram Reels / YouTube Shorts: Indian faceless fact/explainer reels and animated (2D/3D) story reels made with Remotion + three.js, ffmpeg and Pillow.

**How to read this.** Each section is a list of rules: Do X, avoid Y, with numbers where a source gives one. Source links are inline. Many numbers come from vendor blogs (Opus, CapCut, Revid and others) with undisclosed methods, so they are marked *(vendor)*. Use them as starting points, not laws. Rules marked *(craft)* are standard editing practice and have no single source. Platforms publish **no official safe zones and no official retention benchmarks** (see [Tella](https://www.tella.com/help/editing/social-safe-zones), [1of10](https://1of10.com/blog/youtube-shorts-analytics/)).

Two hosts could not be reached from this session (alexanderjarvis.com for the full MrBeast memo, creators.instagram.com), so the points from those sources come from secondary coverage.

---

## 0. The editor's priority order (Walter Murch, *In the Blink of an Eye*)

Murch's "Rule of Six" ranks what a cut must serve: **Emotion 51%, Story 23%, Rhythm 10%, Eye-trace 7%, 2D screen plane 5%, 3D space 4%** ([StudioBinder](https://studiobinder.com/blog/walter-murch-rule-of-six), [No Film School](https://nofilmschool.com/2016/11/6-rules-good-cutting-according-oscar-winning-editor-walter-murch)).

- When two goals conflict, give up the lower one first. Never trade emotion for continuity.
- In fast vertical edits, **eye-trace matters more than 7%** ([No Film School critique](https://nofilmschool.com/2018/08/editing-eye-trace-mind-rule-six-incorrect)). At 1–3 s per shot the viewer has no time to search the frame, so put the next shot's focal point where the last shot's focal point was (usually the centre third).

---

## 1. Retention editing and pacing

### Hook (0–3 s)
- Adam Mosseri: "The first three seconds of a reel are super important… we call this the hook." He suggests **on-screen text** to strengthen it ([Inman, 2025](https://www.inman.com/2025/03/07/head-of-instagram-reveals-secrets-to-social-media-success/)).
- Structure *(vendor)*: **hook 0–3 s → promise or context 3–5 s → body → short CTA** ([CapCut](https://www.capcut.com/create/short-form-video-hooks)).
- **Frame 1 must already be moving or showing the subject.** No logo intro, no fade from black, no "Hi guys". "No slow intros" ([SocialPilot](https://www.socialpilot.co/instagram-marketing/instagram-hacks-for-reels)); "clarity usually beats ceremony" ([CapCut](https://www.capcut.com/create/short-form-video-hooks-first-3-second-patterns)).
- Hook types to rotate ([dev.to hook engineering](https://dev.to/bulkdl/hook-engineering-the-science-of-the-first-3-seconds-in-short-form-video-2026-2jp9), [Opus](https://www.opus.pro/blog/instagram-reels-hook-formulas)):
  1. **Curiosity gap:** "Is train ke andar 3000 log kaise?"
  2. **Bold claim or number:** a big counter slamming in.
  3. **Visual shock or pattern interrupt:** an impossible image, a scale jump, a crash zoom.
  4. **Relatable pain:** "Tatkal ticket kabhi nahi milta?"
  5. **Payoff-first:** show the most striking frame from the end, then "here's how we got here".
  6. **Contradiction:** "Everyone thinks X. Wrong."
- Visual pattern interrupts for frame 0–1 s: a hard zoom punch (100→115% in 4–6 frames), a whip or flash in, a colour flip, an object entering at speed toward camera, a scale reveal, a sound hit on frame 0. The opening shot should be the most dynamic shot in the video *(craft)*.
- Spoken and written hook together: **audio, on-screen text and image must say the same thing in the first 2 s.** Many people watch muted.

### Pacing and shot length
- High-performing Shorts average **one cut every 2–4 s**, with a **new visual or story beat every 5–7 s** for 30–45 s pieces *(vendor)* ([Opus](https://www.opus.pro/blog/ideal-youtube-shorts-length-format-retention)).
- One analysis of the top 100 Shorts (2024) found a **~2.5 s average clip length** correlated with 35% higher completion than clips averaging 4 s or more *(vendor, no method given)* ([Vidpros](https://vidpros.com/video-clip-length/)).
- Pattern interrupts **every ~4 s**: 58% vs 41% retention for static talking heads *(vendor)* ([Opus](https://www.opus.pro/blog/anatomy-of-a-viral-tiktok-2026)).
- Working norm for our reels: **15–30 visual changes per minute**. A change can be a cut, an angle change, a punch-in, a new graphic or a new caption block. Never hold one static composition longer than **~3 s** unless it is a deliberate breather after a payoff.
- Vary rhythm. Keep the average fast but mix in **one or two longer held shots (3–5 s)** at emotional beats. Uniform metronome cutting reads as machine-made *(craft, Murch "rhythm")*.

### Length
- OpusClip (34,635 clips): viral-tier median **41 s**. The 15–30 s bucket is over-represented among viral videos ([Opus](https://www.opus.pro/blog/how-long-should-a-tiktok-be-2026)). Adobe Express found Shorts longer than 41 s were **31% more engaging** ([Adobe](https://adobe.com/express/learn/blog/secret-to-viral-youtube-shorts)).
- Shorts can run **up to 3 min** (since 15 Oct 2024), but "most songs can be used for up to 90 seconds" in a 3-minute Short ([YouTube Help](https://support.google.com/youtube/answer/15424877?hl=en), [YouTube blog](https://blog.youtube/news-and-events/tall-updates-coming-to-shorts/)).
- Rule: **make it as long as the story needs and not one beat longer.** For fact reels, 25–45 s. For story reels, 30–60 s.

### Re-hooks, open loops, payoff
- MrBeast memo: the first minute is the highest-stakes part, and its job is to prove the thumbnail or title promise will be met. Later segments (min 1–3, 3–6, 6–end) each have their own job ([Tubefilter summary](https://www.tubefilter.com/2024/09/17/mrbeast-internal-production-guide-leaked-key-points/), [Simon Willison](https://simonwillison.net/2024/Sep/15/how-to-succeed-in-mrbeast-production/)). For shorts, scale that down: **0–3 s proves the promise, every 5–8 s re-hooks, the last 3 s pays off.**
- Re-hook every 5–8 s with a new question, a "but…", a number escalation, a location or angle change, or a sound hit. Phrases that work: "Lekin asli twist…", "Aur ye sirf shuruat hai", "Ab dhyan se dekho".
- **Open the loop in the hook and close it in the last 10–15% of runtime.** Never answer the hook question before the 70% mark.
- Find drop-offs in analytics and add dynamic edits there ([CapCut](https://www.capcut.com/create/short-form-video-hooks-first-3-second-patterns)). YouTube shows "Viewed vs swiped away" for Shorts ([YouTube Help](https://support.google.com/youtube/answer/12220281)).

### Ending, loop and CTA
- **Seamless loop:** make the last frame flow into the first. Options: a sentence that ends mid-thought and completes with the hook line, a camera move that continues into frame 1, or the same composition. Rewatches inflate watch time *(craft; widely reported, no official confirmation)*.
- **No long outro.** End within ~0.5 s of the payoff. No "thanks for watching" card.
- Keep the CTA short and at the end ([CapCut](https://www.capcut.com/create/short-form-video-hooks)). Prefer a **send or share CTA** ("Ye us dost ko bhejo jo…") over "like", because sends per reach drive non-follower reach on Instagram (§11).
- The handle (@anshul_rathaur47) should be small and persistent, or shown in the last 2 s. Keep it inside the safe zone.

---

## 2. Cutting craft

- **Cut on action:** cut mid-movement, for example with the hand on the doorknob, so the motion hides the edit ([StudioBinder](https://studiobinder.com/blog/what-is-a-film-cut-definition/), [MasterClass](https://www.masterclass.com/articles/essential-film-cuts)). In code, start the incoming shot **2–4 frames into** the continuing motion, not at its start.
- **J-cut and L-cut** (split edits; [Vimeo](https://vimeo.com/blog/post/guide-to-film-cuts), [Adobe](https://www.adobe.com/africa/creativecloud/video/discover/j-cut-and-l-cut.html)):
  - J-cut: the next scene's sound starts **6–15 frames** before its picture. Use it to pull the viewer into a new location (train horn before the train shot).
  - L-cut: the sound carries over the new picture. Use it for continuity of narration across B-roll.
  - Never cut sound and picture on the same frame at every edit.
- **Match cut:** link shots by shape, colour or action (the bone-to-spaceship cut in *2001*; [Artlist](https://artlist.io/blog/editing-techniques)). Examples: a round clock becomes a train wheel, a falling coin becomes a falling person. Align the matched object's **position and scale exactly** across the cut.
- **Jump cut:** the same framing with time removed. Fine for VO pacing. In animation, add a **10–20% scale change** so it reads as intentional.
- **Smash cut:** an abrupt cut for tonal contrast or comedy, from calm to chaos or silence to loud ([MasterClass](https://www.masterclass.com/articles/essential-film-cuts)). Pair it with an audio jump: silence then hit, or hit then silence.
- **Cutaway and B-roll:** cover every abstract VO noun with a literal visual ("dil" shows a heart, "1.3 crore" shows a crowd). Keep B-roll clips 1–3 s. Return to the "anchor" (character, presenter or map) every 2–4 cutaways so the viewer stays oriented.
- **180-degree rule:** keep the camera on one side of the action line so screen direction stays consistent ([Adobe](https://www.adobe.com/mena_en/creativecloud/video/discover/what-is-the-180-degree-rule.html)). A train moving left→right must keep moving left→right until you show a deliberate turn or a neutral (head-on) shot.
- **30-degree rule:** consecutive shots of the same subject differ by **≥30° in angle or one shot size or more**, otherwise it reads as a glitch ([StudioBinder](https://www.studiobinder.com/blog/what-is-continuity-editing/)).
- **Eyeline match:** when a character looks off-screen, the next shot shows what they see, matching left/right and height ([StudioBinder](https://www.studiobinder.com/blog/what-is-an-eyeline-match/)).
- **Kuleshov effect:** a neutral face reads as different emotions depending on the next shot ([Fiveable](https://fiveable.me/key-terms/introduction-to-film-theory/180-degree-rule)). With a limited set of expressions, you get emotion from juxtaposition: a neutral face, then a breaking heart, then the face again.
- **Shot variety:** cycle **wide (establish) → medium (action) → close (emotion) → extreme close (detail or sign)**. Never place two identical sizes back to back. Alternating wide, medium and close every 1–2 s is a common short-form pattern ([CapCut](https://www.capcut.com/create/short-form-video-hooks-first-3-second-patterns)). Angles carry meaning *(craft)*:
  - low angle = power or awe
  - high angle = small or vulnerable
  - dutch tilt (8–15°) = unease or masti
  - overhead = map or scale
  - POV = immersion
  - feet shot = travel
- **Cut on the beat or on the word.** Land cuts on the stressed syllable or downbeat. In code, snap cut frames to Whisper word starts, minus **1–2 frames**: a picture that slightly leads the sound feels tighter than one that lags. With music, cut on downbeats and put the strongest changes on bar starts. Don't cut on every beat; vary between 1, 2 and 4 beats.

---

## 3. Camera motion in the edit

- **Nothing is ever perfectly still.** Add a slow push-in on every held shot: **2–5% scale over the shot's duration**, eased. Static frames are the biggest "AI-made" tell *(craft)*.
- **Push-in** = tension, focus or reveal of importance. **Pull-out** = context, scale reveal or ending. Use pull-outs for "itna bada!" number reveals.
- **Zoom punch-in:** an instant or 3–5-frame jump of **110–130%** on a key word. Use at most one every 3–5 s, or it becomes noise.
- **Speed ramp:** fast → slow at the impact moment → fast. Ease the ramp over **4–8 frames**, never a linear step. In 3D, ramp the time variable fed to the animation, not just the playback ([Nikon editing tips](https://www.nikon.co.uk/en_GB/learn-and-explore/magazine/tips-and-tricks/cut-to-the-chase-10-tricks-to-add-pace-and-energy-to-your-edits)).
- **Handheld shake:** low-amplitude noise (1–4 px translate, 0.2–0.5° rotation) at 0.5–2 Hz using Perlin or Simplex noise. Never use random per-frame jitter. Bigger shake only on impacts (8–20 px, decaying over 6–10 frames).
- **Parallax:** separate layers into at least 3 depths (foreground, subject, background). Move the foreground about 1.5–2× and the background about 0.3–0.5× the subject speed. This is the cheapest way to make 2D look 3D.
- **Whip pan:** a fast pan whose motion blur hides the cut ([No Film School](https://nofilmschool.com/how-to-do-a-whip-pan)). Keep the speed and direction identical on both sides of the cut. **6–10 frames total** with directional blur.
- **Motion blur:** the cinematic standard is a 180° shutter, meaning exposure is half the frame interval (1/60 s at 30 fps) ([StudioBinder](https://www.studiobinder.com/blog/what-is-the-180-degree-shutter-rule/)). In code renders, emulate it by sub-frame accumulation (Remotion `<CameraMotionBlur>` / `<Trail>`, or render 4–8 sub-samples and average). Add **directional blur on any element moving faster than ~1/10 of the frame width per frame**. Without blur, fast CG motion strobes.

---

## 4. Transitions

- **The best transition is usually a cut.** Use designed transitions only to mark a change of place, time or topic, roughly every 3–5 cuts *(craft)*.
- **Invisible transitions** look most professional:
  - motion-match: continue the same camera direction across the cut
  - object wipe: a foreground object passes the lens
  - match cut on shape or colour
  - zoom-through: into a dark area or object, out of the next shot
- **Match the transition to meaning:**

| Transition | Use for |
|---|---|
| Whip pan | Energy, same story with a new place |
| Zoom-through | Going deeper ("andar dekho") |
| Dip to black (6–12 frames) | Time skip, sombre beat, before a twist |
| Flash (2–4 white frames) | Shock or memory |
| Vertical swipe | List items |
| Iris or shutter | Reveal |
| 3D cube flip | Comparison or "other side" |

- **Avoid:** star wipes, page curls, spinning cubes on every cut, repeated identical transitions, and transitions longer than ~12 frames (0.4 s) in a short. The workspace rule "never one repeated move" matches pro taste.
- **Every designed transition gets a sound:** whoosh for whips, boom or sub drop for zoom-through, shutter click for iris. Sync the sound peak to the transition midpoint.
- **Transition ease:** a fast-in/fast-out curve (ease-in-out cubic or exponential), so the midpoint carries the most speed and blur.

---

## 5. Captions and typography for shorts

### Safe zones (1080×1920)
No platform publishes official organic safe zones. These are cross-checked third-party figures:

| Platform | Top clear | Bottom clear | Right clear | Left | Source |
|---|---|---|---|---|---|
| Instagram Reels | 220–270 px | 420–670 px (caption length varies) | 120–130 px | ~65 px | [Revid](https://www.revid.ai/instagram-reels-safe-zone), [Socialync](https://www.socialync.io/tools/safe-zones/instagram-reels), [Hopper](https://www.hopperhq.com/blog/instagram-reel-size/), [Keywords Everywhere](https://keywordseverywhere.com/tools/instagram-reels-safe-zone-checker/) |
| YouTube Shorts | 120–288 px | 300–672 px | 96–192 px | 48–65 px | [Socialync](https://www.socialync.io/tools/safe-zones/youtube-shorts), [Revid](https://www.revid.ai/youtube-shorts-safe-zone) |
| TikTok | ~108–240 px | ~320 px (370 with ad CTA) | ~120 px | ~60 px | [Zeely](https://zeely.ai/blog/tiktok-safe-zones/), [Hopper](https://www.hopperhq.com/blog/tiktok-dimensions/) |

- **One master rule for all three:** keep text, faces and key objects inside **x 65–900, y 270–1250** (about the central 835×980 px region of Revid's 895×980). Captions go in a band at **y ≈ 1000–1250** (the "upper lower-third"), never below y = 1300. The top 270 px can hold background only.
- Check every export against a safe-zone overlay PNG (render one test frame with the overlay).

### Type rules
- **Font:** a bold or black-weight sans for faceless explainers (Poppins Black, Montserrat ExtraBold, Noto Sans Devanagari Bold). Avoid thin weights ([Kapwing](https://www.kapwing.com/resources/social-media-captions-styles-a-complete-guide/), [Opus](https://www.opus.pro/blog/video-caption-design-placement)).
- **Size at 1080 px width:** caption cap height **~60–90 px** (font size ~70–110 px). Hook or title words can be 120–180 px. Nothing smaller than ~42 px will read on a phone *(craft, derived from small-screen guidance)*.
- **Words per line:** **1–4 words per caption beat** for punchy reels. At most 2 lines, about 32 characters per line ([Opus](https://www.opus.pro/blog/youtube-shorts-caption-subtitle-best-practices), [Rev](https://www.rev.com/blog/best-open-caption-font-sizes-for-videos-on-social-media)).
- **Timing:** VO-synced word-by-word or phrase pop-on. A static block stays on screen at least **~1.5 s**. Reading speed is about 160–250 wpm on mobile *(vendor)*.
- **Keyword highlight:** **1–3 highlighted words per beat at most**, because if everything is highlighted nothing is ([Opus](https://www.opus.pro/blog/video-captions-for-maximum-readability)). Use one accent colour (yellow #FFD400 or the brand colour), a marker box or a scale bump of 110–120%.
- **Contrast:** white or near-white text with a **6–10 px dark stroke** (or a 60–80% black drop shadow, blur 8–16 px), or a semi-opaque pill behind it. Aim for WCAG contrast ≥ 4.5:1 against the actual background ([Kineclip checklist](https://kineclip.com/blog/caption-readability-checklist-short-videos-2026/)).
- **Never cover faces, hands or the object of attention** ([Opus](https://www.opus.pro/blog/video-caption-design-placement)). Move captions up or down per shot if needed.
- **Devanagari:** shape text with HarfBuzz/RAQM (`ImageFont.Layout.RAQM`). Check matras and conjuncts in a frame grab. Leave about 15% extra line height for upper matras.
- **Caption entrance animation:** a 4–8 frame pop (scale 80%→105%→100%, opacity 0→1), or a rise of 20–40 px with ease-out. The exit can be a hard cut.

---

## 6. Motion graphics and kinetic typography

- **Never animate linearly.** Even small easing immediately improves the perceived quality of motion ([Adobe](https://www.adobe.com/creativecloud/animation/discover/principles-of-animation.html)). Defaults:
  - entrances: ease-out (cubic or expo)
  - exits: ease-in
  - moves between positions: ease-in-out
  - Remotion `spring()` with damping 12–20, mass 0.6–1 for UI pops
- **Overshoot and settle:** the scale goes 0 → 110% → 97% → 100% over 10–15 frames. Springs give an organic overshoot that bezier curves can't ([userinterface.wiki](https://mintlify.com/raphaelsalaja/userinterface-wiki/animation/12-principles-of-animation)). Keep overshoot to 5–15% for serious content and 20–30% for playful content.
- **Anticipation:** a small reverse move (2–5% scale-down or a 10–20 px pull-back over 3–5 frames) before a big move ([IBM Design](https://www.ibm.com/design/language/animation/classic-principles)).
- **Staggering (offset):** list items, letters or bars enter **2–4 frames apart** (letters 1–2 frames). Stagger in reading order. Cap the total stagger at about 0.5 s.
- **Follow-through and overlapping action:** secondary parts (hair, a tag, a shadow) settle 2–6 frames after the main body.
- **Squash and stretch** for bouncy objects. Preserve volume: scaleX × scaleY ≈ 1.
- **Arcs:** move objects on curved paths, not straight lines.
- **Slow in/slow out and timing:** heavy objects take longer. Tiny UI chips take 6–10 frames, big panels 12–20 frames.
- **Staging and hierarchy:** one focal element at a time. Dim or blur the rest to 40–60% when a new element enters.
- **Kinetic type:** words physically react to meaning ("crash" shakes, "slow" stretches, "upar" rises). Hold each typographic composition long enough to read twice.
- **Data and number visualisation:**
  - **Counters:** roll the number with ease-out so it decelerates into the final value. Duration 0.8–1.5 s. Use a fixed-width (tabular) font so digits don't jitter. Use Indian grouping (1,30,00,000 or "1.3 crore") for Indian audiences. Land the final digit on a beat with a "ding" or hit.
  - **Comparisons:** show both bars or objects side by side and **make the multiplier visible** ("40×"), because the disparity is often the point ([Scholarly Kitchen](https://scholarlykitchen.sspnet.org/2017/06/16/data-visualization-scale)).
  - **Relatable units:** convert big numbers into familiar things, such as stadiums full, trains, cricket grounds or years of salary ([data.europa.eu](https://data.europa.eu/apps/data-visualisation-guide/when-data-needs-to-be-made-relatable-to-people), [UBC talk](https://www.cs.ubc.ca/~tmm/talks/hackers24/hackers24.pdf)).
  - **Progressive scale reveal:** start at human scale and pull out step by step (Powers of Ten style). Motion lets viewers grasp magnitude progressively ([arXiv 2602.19853](https://arxiv.org/html/2602.19853v1)). Keep each step 1–2 s and show the scale reference persistently, because long zooms overload memory.
  - Plain linear or log bar charts are poor at showing values across orders of magnitude ([arXiv 2404.01485](https://arxiv.org/html/2404.01485v1)). Use stacked unit icons or zoom-outs instead.

---

## 7. Sound design

### Voice-over chain (when the user supplies VO)
Processing order: **high-pass → (noise reduction) → corrective EQ → de-ess → compress → presence EQ → limiter/loudness.**
- **High-pass at 80–100 Hz**, steeper if there are plosives ([Rode](https://rode.com/en/about/news-info/a-guide-to-audio-processing-and-fx-for-podcasting), [Reverb](https://reverb.com/news/how-to-record-pro-level-podcasts-7-tips-for-vocal-tracks)).
- EQ *(craft)*: cut mud at 200–400 Hz by 2–4 dB and boxiness at 500–800 Hz if present. Add presence at 3–5 kHz (+2 dB) and air at 10–12 kHz (shelf +1–2 dB).
- **De-ess at 4–8 kHz.** Sibilance mostly sits at 4–7 kHz ([Rode](https://rode.com/pt-br/about/news-info/a-guide-to-audio-processing-and-fx-for-podcasting)).
- **Compress 2:1–3:1**, attack 5–20 ms, release 50–150 ms, 3–6 dB gain reduction ([zZounds](https://blog.zzounds.com/2018/08/29/how-to-mix-voiceover-audio/)). Apply it lightly, because overuse harms the recording.
- **Loudness:** integrated **−14 LUFS**, true peak **≤ −1 dBTP**, and −2 to −3 dBTP is safer because AAC encoding adds overs ([Sound On Sound](https://www.soundonsound.com/sound-advice/q-how-loud-should-master-tracks-intended-streaming), [Artistrack](https://artistrack.com/best-audio-export-settings-for-instagram-reels-tiktok/)). In ffmpeg, use a two-pass `loudnorm=I=-14:TP=-1.5:LRA=7`.
- **Room tone:** never leave digital silence under a VO edit. Fill gaps with room tone or a very low bed (−45 to −50 dBFS), and add 10–30 ms fades on every audio edit to avoid clicks.

### Music and SFX (when allowed)
- Music sits **18–22 dB below the VO** when un-ducked. Ducking is **6–12 dB** for a natural feel; 15–20 dB on every line is audible pumping ([Storyblocks](https://www.storyblocks.com/resources/tutorials/how-to-balance-audio-premiere-pro), [CapCut](https://www.capcut.com/create/audio-ducking-for-clear-dialogue-in-video)). Duck attack is about 100–200 ms and release about 300–600 ms.
- For user-supplied song reels, use the song as-is (workspace rule) and add SFX only where they don't fight the vocal.
- **Layer SFX in three parts:** transient (click or hit) + body (whoosh or impact) + tail (reverb or sub). Keep SFX peaks 3–6 dB under the VO peak.
- **Risers** of 1–4 s lead into reveals and stop dead on the reveal frame. A **downlifter or sub drop** goes on the reveal.
- **Silence as a tool:** cut all music for 0.3–1 s right before the twist or payoff, then hit. Contrast creates impact *(craft)*.
- Every on-screen motion of note gets a sound: a pop for an icon, a tick for a counter, a whoosh for a swipe, a thud for a landing. **Sync to the visual frame** (±1 frame).
- Stereo: keep VO centre and pan whooshes with the motion direction.

---

## 8. Colour and 3D look-dev

### Correction then grade
- **Correct first, then grade.** Fix exposure, then white balance or channel balance, then contrast and saturation. Only then apply the creative look ([Vimeo](https://vimeo.com/blog/post/color-grading-vs-color-correction-explained), [Dehancer](https://www.dehancer.com/learn/article/color-grading-color-correction-a-practical-guide-for-beginners)).
- **Skin tones** sit on the vectorscope skin line, the diagonal in the upper left between red and yellow ([Diyphotography](https://www.diyphotography.net/color-grading-vs-color-correction/)). Protect skin when pushing a look, using a qualifier or mask.
- **Teal and orange:** teal shadows with warm (orange) skin and highlights create complementary contrast that makes subjects pop ([MasterClass](https://www.masterclass.com/articles/how-to-color-grade-video-footage)). Keep it subtle, because heavy teal-orange is now a cliché.
- **One look per video.** Define 3–5 palette colours per reel (background, subject, accent, text, shadow) and apply a single grade or LUT to every shot so cuts don't jump in colour. Generate all scene colours from the palette.
- Contrast: use full range (true blacks around 2–5% luma, whites around 95%). Avoid crushed or flat. Mobile screens love contrast, but avoid clipping skin.
- **Vignette:** 10–25% darkening at the corners, a soft large radius, to pull the eye to the centre (and away from the UI zones).
- **Grain:** 2–4% monochrome film grain over CG and flat graphics hides banding and makes renders feel filmed. Animate it per frame and don't freeze it. Add dither before the 8-bit export to kill gradient banding.

### 3D render look-dev (three.js / Blender)
- **Three-point lighting** as a starting point ([Creative Bloq](https://www.creativebloq.com/3d/how-to-use-key-fill-and-rim-lighting-in-3d-art), [Adobe](https://helpx.adobe.com/dimension/using/cgi-3d-lighting-tips-techniques.html)):
  - **Key** at 30–45° off camera and raised, defining shadow direction.
  - **Fill** about 60–90° from the key at 20–50% of the key's intensity, gently lifting shadows.
  - **Rim or back light** for separation, essential on dark backgrounds.
  - Key and fill differ in colour temperature (warm key, cool fill).
- Shadows are never pure black, because the real world always has bounce fill. Use hemisphere or ambient light plus an environment map (HDRI or `RoomEnvironment`) for reflections ([Adobe](https://www.adobe.com/products/substance3d/discover/3d-lighting.html)).
- **Avoid the flat CG look** *(craft)*:
  - Use ACES or AgX tone mapping (three.js `ACESFilmicToneMapping`, sRGB output).
  - Use soft shadows (PCFSoft or VSM) and contact shadows or AO under objects.
  - Bevel hard edges, because nothing real has perfect 90° edges.
  - Add roughness variation and subtle texture noise to materials.
  - Never use pure #000 or #FFF in albedo.
- **Depth of field:** a shallow focus on the subject with background blur reads as cinematic and guides the eye. Rack focus can act as a transition.
- **Atmosphere:** exponential fog or height fog matched to the background colour gives depth separation. Add volumetric light or god-rays and floating dust particles for scale.
- **Camera:** use lens focal lengths like a real camera. 24–35 mm for wides, 50–85 mm for close-ups. Avoid 90°+ FOV distortion except for deliberate POV or speed effects.
- Add post: bloom (subtle), chromatic aberration (≤1 px at the edges), vignette and grain. Together these turn "render" into "shot".

---

## 9. Storytelling structure for 30–90 s explainers and fact reels

**Beat sheet (scale to length):**

| Time (45 s reel) | Beat | Job |
|---|---|---|
| 0–3 s | Hook | Curiosity gap or shocking number, shown visually |
| 3–6 s | Promise or setup | Why it matters to *me* (Indian, relatable context) |
| 6–20 s | Escalation 1 | First fact, concrete visual, re-hook at the end |
| 20–32 s | Escalation 2 | Bigger fact or scale comparison, "lekin…" |
| 32–40 s | Twist or peak | Most surprising fact, silence then hit |
| 40–45 s | Payoff + loop/CTA | Answer the hook, a send-CTA, loop to frame 1 |

- **One idea per reel.** Cut every sentence that doesn't serve the hook question.
- **Show, don't tell:** every claim gets a literal visual within 0.5 s of the word.
- **Escalate:** each beat must be bigger, closer, stranger or more personal than the last. If beats are interchangeable, the order is wrong.
- **Abstract numbers:**
  - Translate them into **familiar units** ("Mumbai local mein har din poore Australia jitne log").
  - Use **side-by-side scale** with the multiplier shown.
  - **Zoom out from human scale.**
  - **Countdown/count-up with a stakes framing.**
  - Round sensibly ("~1.3 crore", not 12,987,654) unless precision is the point.
- **Story reels:**
  - a character with a want
  - an obstacle
  - an emotional turn (Kuleshov cut to the reaction)
  - a resolution or twist
  - Change location every 1–2 beats.
  - Emotion drives structure (Murch: emotion 51%).
- **Write VO for the ear:** short sentences of 8–12 words, active voice and second person ("aap"/"tum").

---

## 10. Quality control and export

**Export settings for Instagram Reels and Shorts:**
- 1080×1920, 9:16, **constant 30 fps** (Instagram's minimum is 30 fps and 720 p; [Instagram Help](https://help.instagram.com/1038071743007909)).
- H.264 **High profile**, CABAC, progressive, **yuv420p**, `-movflags +faststart` ([Instagram Help](https://help.instagram.com/1038071743007909)).
- Bitrate: no official figure. **6–12 Mbps** VBR is the consensus ([KineMaster](https://kinemaster.com/blog/optimize-for-instagram-reels), [CapCut](https://www.capcut.com/resource/best-bitrate-for-instagram-reels)). With ffmpeg, use `-crf 18–20 -maxrate 12M -bufsize 24M` to stay under GitHub's 100 MB.
- Audio: AAC stereo, **48 kHz**, 192–320 kbps ([Artistrack](https://artistrack.com/best-audio-export-settings-for-instagram-reels-tiktok/)).
- SDR BT.709 tags (`-colorspace bt709 -color_primaries bt709 -color_trc bt709`) to avoid colour shifts.
- Instagram recompresses every upload, so constant frame rate and a clean codec matter more than a huge bitrate ([CapCut](https://www.capcut.com/resource/best-bitrate-for-instagram-reels)).

**Cover and first frame:** the first frame is effectively the thumbnail in the feed. Make it a striking, readable composition with a 2–4 word hook in the safe zone. Upload a separate 1080×1920 cover with the key text in the **centre 1080×1350** (the profile grid crops to 4:5 and 1:1).

---

## 11. Platform algorithm facts relevant to editing (2025–2026)

- **Instagram top three signals: watch time, likes per reach and sends per reach** (Mosseri, 2025). **Sends matter most for reaching non-followers; likes matter more for followers** ([Social Media Today](https://www.socialmediatoday.com/news/instagram-shares-algorithm-insights-2025/738034/), [Buffer](https://buffer.com/resources//instagram-algorithms/)). Sends per reach "correlate more… with overall reach than anything else" (Mosseri, 2024; [Social Media Today](https://www.socialmediatoday.com/news/instagram-chief-post-share-rates-key-driver-reach/)). **Editing implication:** build "send-worthy" moments (a relatable line, a surprising fact) and use a send-CTA.
- **Originality:** Instagram demotes re-uploads. Watermarks, minor crops, borders, subtitles or a caption credit do **not** count as original. Accounts that mainly repost become ineligible for recommendations, judged account-wide over a rolling 30-day window. About **75% of US recommendations** now come from original posts ([PetaPixel, Apr 2026](https://petapixel.com/2026/04/30/new-instagram-policies-target-reposted-content/), [Instagram creators blog](https://creators.instagram.com/blog/rewarding-original-creators-on-instagram)). **Implication:** never post other platforms' watermarked exports, and always materially transform third-party material.
- **Trial Reels** let you show a Reel to non-followers first, so you can A/B test two hooks or edit styles ([Hootsuite](https://blog.hootsuite.com/how-to-get-more-views-on-instagram)). Render 2 hook variants of important reels.
- **YouTube Shorts:** from 24 Aug 2026, views count from the first frame. The old metric is now "engaged views", and monetisation stays on engaged views and engaged watch hours ([YouTube blog](https://blog.youtube/inside-youtube/engaged-views-youtube-explained/)). The key Shorts diagnostic is **"Viewed vs swiped away"** ([YouTube Help](https://support.google.com/youtube/answer/12220281)). **Implication:** the first second decides the swipe.
- Shorts up to 3 min are allowed, but recommendations for longer Shorts were initially weaker ([YouTube Help](https://support.google.com/youtube/answer/15424877?hl=en)). Keep most Shorts under 60 s unless the story truly needs more.
- YouTube publishes no official Shorts benchmarks ([1of10](https://1of10.com/blog/youtube-shorts-analytics/)). Treat any "70% retention" target as a creator heuristic.

---

## 12. Pre-export checklist (25 items)

**Story and retention**
1. Frame 0 shows motion or the subject. No black frame, logo or fade-in.
2. Hook is stated visually and as text (and VO if present) within 0–2 s, and inside the safe zone.
3. The hook question stays unanswered until at least the 70% mark, and the payoff clearly answers it.
4. A re-hook (new question, escalation or angle/location change) lands every 5–8 s.
5. No static composition is held longer than ~3 s without a push-in, parallax or new element (except a deliberate breather).
6. Shot sizes and angles vary. No two identical framings back to back, and every same-subject cut changes angle by at least 30°.
7. Screen direction (180° rule) and eyelines are consistent.
8. The end lands within 0.5 s of the payoff. There is a loop into frame 1 and a short send/share CTA.

**Picture**

9. Every designed transition is motivated, at most ~12 frames, never the same move twice in a row, and has a synced SFX.
10. Fast motion has motion blur. Camera shake is noise-based, not random jitter.
11. All animation is eased (no linear), and stagger and overshoot are within limits.
12. One consistent grade or palette across all shots, with skin or character tones natural.
13. 3D shots have key, fill and rim light, soft shadows or AO, tone mapping, and a depth cue (DOF or fog). No pure black shadows.
14. Grain or dither is applied, and there is no visible gradient banding in a frame grab.

**Text**

15. All text, faces and handle sit inside the safe area (x 65–900, y 270–1250). Checked with an overlay frame.
16. Captions are 1–4 words per beat, at most 2 lines, cap height ≥ 60 px, with a stroke or shadow and contrast ≥ 4.5:1.
17. At most 1–3 highlighted keywords per beat, in one accent colour.
18. Spelling, numbers, units and Devanagari shaping (matras, conjuncts) are verified in frame grabs. Facts are double-checked.
19. The handle @anshul_rathaur47 is present (branding rules per reel type).

**Audio**

20. Cuts, captions and signs are synced to Whisper word timings (picture leads by 1–2 frames at most). There is no audio/video drift at the end.
21. VO chain is applied (HPF, de-ess, 2–3:1 compression). Integrated loudness is −14 LUFS ±1 and true peak ≤ −1.5 dBTP (measure with `ffmpeg -af ebur128`).
22. Music is ducked 6–12 dB under VO. There are no clicks (10–30 ms fades) and no digital-silence holes.

**Export**

23. 1080×1920, constant 30 fps, H.264 High, yuv420p, BT.709 tags, AAC 48 kHz stereo, `+faststart`, under 100 MB (CRF 18–20, maxrate ~12M).
24. The first frame and a separate cover read well when cropped to 4:5 and 1:1 for the profile grid.
25. Watched once full-screen on a phone-sized preview with sound and once muted. It must still make sense muted. File named `YYYY-MM-DD_<project>_vN.mp4` in `exports/`.
