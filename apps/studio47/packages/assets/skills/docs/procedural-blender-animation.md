# 3D production and animation: a working framework for agents

Produce an animation, a still or a set from the current brief, with justified decisions, observable criteria and evidence-backed gates. The framework is independent of the character, the previous film, the art style and the rig architecture. Python-driven Blender is one way to deliver, not an obligation to build everything from primitives: sourced assets, scans, PBR textures and HDRIs are legitimate when their provenance is recorded. Nothing here guarantees a cinematic result; it makes the target checkable and stops work where the client must judge.

## When to Use
- Creating a film, a shot, a still, a set, an animated character or a 3D sequence.
- Raising the visual level of a set, a look, an effect or a motion to match references.
- Analysing a reference before production.
- Do not use to impose the assets, recipes or artistic choices of a past project on a new one.

## Core contract: learn without copying
- Take the current project's brief and references as the source of intentions and constraints.
- Keep lessons in the form **symptom → possible cause → diagnostic method → validation criterion**. Do not keep, in the general method, a history of fixes, solved poses, or the colours, angles or timings of an earlier film.
- Distinguish an earlier in-house production (never an implicit model, acting template or gag library) from a reference the client explicitly chooses for this brief (it may define character, proportions, art direction and visual standard). A new shot requires a new action or staging, not necessarily a different character or style.
- Reuse a tool or asset only after auditing its relevance, availability and rights. No script, palette, time of day, set type, lighting, face type, shot count or rig chain is inherited without justification.
- Store project-specific decisions in the project folder, never as universal prescriptions of the skill.

## Tool names
Tool names in this suite (`terminal`, `read_file`, `search_files`, `skill_view`, `vision_analyze`, sub-agent delegation) are those of Hermes Agent. On another agent, use its equivalent: shell, file read, search, open the skill file, view the image, spawn sub-agents. The mapping table is in the repository's `docs/COMPATIBILITY.md`.

## Prerequisites
- Current brief: goal, audience, action/message, subject, art direction, deliverables, constraints and stop points.
- References and assets, with provenance and rights where needed.
- Environment discovered on the machine: software, versions, engines, hardware, encoders, and the real means of video playback and listening. Do not assume a path, a GPU or a historical install.
- If the project exists: read its documentation and actual state before changing anything. Preserve approved versions and work unrelated to the request.
- If information is missing: pick a reversible default and say so; ask only if the decision materially changes the result, the cost or the scope.

## Intake: five essential questions
Before building anything, ask only what the request and its attachments do not already answer, in a single form with a proposed default for each question:
1. **Goal, format and length:** what should the viewer feel or do, and for which use? (default: inferred from the request; aspect ratio and length from that use)
2. **Complete visual references** (subject from several angles, materials, mood)? If missing or partial, generate them (question 3), show them as one labelled board and wait for approval before modelling: they become the look lock.
3. **Image generation model** available (which one, how it is accessed)? It produces references and photographic textures. Without one, work procedurally and from licensed libraries, ask the client for references, and state the realism ceiling this implies.
4. **Realism level:** photoreal or stylised? It decides between procedural-only surfaces and photographic textures, and drives render cost.
5. **Validation points:** a short excerpt (about 3 s) before the final render, or a full low-quality preview? (default: short excerpt first)
Decide everything else (brand, sound, deliverables) by reversible default and write it in the brief. Record the answers in the project brief that every stage and agent reads, update it after each client feedback, and announce the planned pipeline (roles, order, stop points) before launching.

## Working documents
- `templates/sequence-brief.md`: neutral brief and delegation contract.
- `references/visual-quality-contract.md` + `templates/quality-contract.md`: admission, observable criteria, fidelity tier, asset strategy, budgets, gates, approvals.
- `references/quality-pipeline.md`: stages, responsibilities and gate criteria.
- `references/acting-and-shots.md`: intention, poses, rhythm, camera and error diagnosis.
- `references/premium-animation.md`: reference analysis, rig capabilities and demanding finishing.
- `references/fx-and-simulation.md` + `templates/fx-contract.md`: when to simulate, credible effect classes, caches, proof ladder.
- `references/mechanical-motion.md`: machines, vehicles, rolling, steering, slip, periodic flows.
- `references/techniques.md`: implementation choices, checks and general technical pitfalls.
- `references/agent-contract.md`: division of crafts, control ownership, handoffs, pilot integration practices.
- `references/imported-characters.md`: third-party or client mesh/rig (intake audit, licence, shared skeleton, posing a rig with unknown local axes).
- `references/fx-showcase.md`: technique showcase micro-shots (animated screen, material morph, assembly, bullet time, voxel teleport, volumetric light, style change from the passes of one render).
- Reusable rig and motion (craft skills): `three-d-rigging/references/control-rig-recipes.md` + `three-d-rigging/scripts/` (humanoid control rig, qualification); `three-d-body-animation/references/mocap-locomotion.md` + `three-d-body-animation/scripts/` (capture measurement, retarget, walk/run/jump plan, contact probes).
Load the references useful for the current work; their techniques are conditional, not a catalogue to apply in full.

## Procedure
### 1. Frame the result
Write the brief with confirmed choices, assumptions, exclusions and success criteria. Distinguish new work, continuation and revision, and creative proposal, still, animated preview and final film: a request for a still authorises neither a sequence, nor a camera move, nor a test clip. Follow the client's order of work and stop points (for example the set's visual level before the story). Estimate preparation, iterations and rendering from a local measurement. If perceptual review (real-time playback, listening) must be human, name that reviewer now.
**Output:** workable brief, clear scope, stop points and reviewers.

### 2. Set the visual target before building
Inspect every reference at full size and in crops before writing scene code; analyse motion, apparent rig, camera, art direction, materials and editing separately, keeping observation, hypothesis and proposal apart. Turn them into observable criteria (mass and scale, macro/meso/micro detail, materials, lighting, composition, atmosphere, motion, delivery), choose the fidelity tier, the source of each asset and the budgets, then define gates with their evidence. Lint the contract with `scripts/quality_contract.py`.
**Output:** a quality contract that passes the linter, agreed with the client where it changes scope.

### 3. Validate design and feasibility
Define the action, key poses and necessary transitions. A storyboard to approve before production is real illustrated boards (numbered shots, durations, action, expression, camera, transitions, motivated effects), not a text table or a collage of one old angle; count shots, frames and durations from one structured source, label drawings and proxies as previs, and wait for explicit approval before animation, final simulation or video render. Choose the rig from the capabilities these actions require. Test ranges of motion, deformations, contacts and risky framings before full animation.
**Output:** readable poses and passed capability tests, or an explicit adaptation of the design.

### 4. Prove the look on stills, in order
Baseline still (set alone, planned framing) → integration still (subject and main props in the approved set) → motion. Review each still at full size and in 1:1 crops against the criteria; wait for approval when that milestone is a stop point. Freeze each approved still, its scene and dependencies with `scripts/approval_manifest.py`.
**Output:** approved, hashed stills; the next stage starts from a copy.

### 5. Build the motion
Block so intention and duration can be judged. Design the overall motion and the supports before the detail. Work on paths and spacing; then add useful secondary actions. Do not confuse fluidity with smoothing or constant jitter. The first frame of a shot built on an approved still matches that still within a stated tolerance.
**Output:** a complete, low-cost animated preview of the modified shot, at delivery speed.

### 6. Critique, then fix
Examine still poses, real-time playback, slow motion and consecutive frames at risky moments. Keep the technical audit (probes, manifests, metadata) separate from the artistic review against the references and the story. Fix intention, weight, paths, contacts and framing first; embellishments must not hide these problems. A stage whose required criteria still fail is "delivered for review" or REVISE, never "OK" because the files exist. Check text margins on the whole encoded frame and the actual reading time of on-screen text before a costly render.
**Output:** blocking defects resolved and remaining limitations documented.

### 7. Validate effects and the animated look
Take each effect through the proof ladder of `references/fx-and-simulation.md`: unit test, scene probe, still at final look, then a micro clip of about 3 s watched in real time, before any large render. Check readability and temporal stability at delivery size. Do not impose a universal background, contrast, shader or colour treatment.
- To change the look of an already rendered film (background, palette, lighting): render two variants plus the current look on the same still, in the film's exact camera and framing (otherwise the client compares framings, not looks), side by side and labelled; let the client choose; apply the choice to the whole film behind a switch (for example an environment variable) that keeps the old look reproducible; announce the re-render cost before launching.
**Output:** effects and look approved on the micro clip, with measured cost.

### 8. Render, assemble and deliver
Measure the cost of a sample before the long render. Render at delivery resolution (a lower-resolution render is a declared preview, never upscaled into fake HD), as a resumable, versioned frame sequence. Check frame count against frame rate × duration, the final encode, sound if any, cuts and first/last frames. Deliver the actual file, the sources that produced it and a short report: verified, limitations, changes (`three-d-finishing`).
**Output:** a readable, checked final media file, with reproducible sources and settings.

## Agent organisation
Load `references/agent-contract.md` before delegating or integrating several crafts; it also holds the pilot's integration practices. The in-depth skills are three-d-staging, three-d-mise-en-scene, three-d-modeling, three-d-rigging, three-d-body-animation, three-d-hands-contacts, three-d-lookdev, three-d-finishing and three-d-quality-review. Load the relevant craft skill; do not replace its content with a persona in the prompt. A single agent may use several skills if the scope is simple.
- The pilot owns the brief, the quality contract, artistic consistency and stage-gate decisions.
- Delegate by deliverable; no fixed number of agents. Parallelise only independent work, with inputs, outputs, dependencies and one owner per file.
- Do not force each agent to copy a previous script. Discover the project's interfaces and decide what gets reused.

> [Truncated by Studio47 at 12 KB. The full skill is in github:remi-kailli/blender-procedural-animation-skill.]
