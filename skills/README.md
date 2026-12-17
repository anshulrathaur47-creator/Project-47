# skills/ — the one central folder for every skill

- **INDEX.md**: all skills grouped by job (3D, music, sound, captions, motion graphics, growth, tooling, footage styles).
- **setup.sh**: run once in a fresh container. It links the workspace repos, fetches the pro-editor repos at pinned commits, and links every skill into `~/.claude/skills`.
- **build_index.py**: rebuilds INDEX.md after adding a skill.
- **New skill:** make `skills/<name>/SKILL.md` here (our own), or vendor the repo into `tools/external/` and add a relative link `skills/<name> -> ../tools/external/<repo>/<path>`. Then run `setup.sh` and `build_index.py`.
