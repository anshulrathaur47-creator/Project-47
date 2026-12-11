---
name: openmontage
description: Use OpenMontage (tools/external/OpenMontage), an open-source agentic video production system with 12 pipelines (animated explainer, documentary montage, talking head, cinematic, product, data viz and more). Use when the user asks for an OpenMontage pipeline or a full research→script→narration→render production.
---

# OpenMontage

Installed at `tools/external/OpenMontage` (venv in `.venv`, `make setup` done; HyperFrames cached).

1. Read `tools/external/OpenMontage/AGENT_GUIDE.md` and `skills/INDEX.md` first, then the pipeline in `pipeline_defs/`.
2. Run its tools with `tools/external/OpenMontage/.venv/bin/python`. Check what is available with `make preflight` (run inside the folder).
3. Cloud providers (image/voice/video APIs) need keys in `tools/external/OpenMontage/.env`; none are set. Ask the user before any paid provider. Free/local paths: Piper TTS, Remotion, HyperFrames, FFmpeg.
4. Keep our workspace rules: projects in `projects/<date>-<name>/`, exports to `exports/`, 1080x1920 for reels.
