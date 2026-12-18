#!/bin/bash
# One command for the central skills folder: makes every entry in skills/ usable and links them all into ~/.claude/skills.
# usage: bash skills/setup.sh   (safe to re-run in a fresh container)
ROOT="$(cd "$(dirname "$0")/.." && pwd)"; W=~/.claude/workspace
mkdir -p "$ROOT/tools/external" ~/.claude/skills
# 1. repos from the workspace copy (claude/setup-eqohv2) appear under tools/external
for r in "$W"/tools/external/*/; do r=${r%/}; n=$(basename "$r"); [ -e "$ROOT/tools/external/$n" ] || ln -s "$r" "$ROOT/tools/external/$n"; done
# 2. the pro-editor repos are fetched at pinned commits
bash "$ROOT/tools/external/fetch_pro_skills.sh"
# 3. link every skill into ~/.claude/skills (real folders there are left alone)
ok=0; miss=0
for s in "$ROOT"/skills/*/; do s=${s%/}; n=$(basename "$s"); [ -f "$s/SKILL.md" ] || { miss=$((miss+1)); echo "missing target: $n"; continue; }
  if [ -e ~/.claude/skills/$n ] && [ ! -L ~/.claude/skills/$n ]; then continue; fi
  ln -sfn "$s" ~/.claude/skills/$n; ok=$((ok+1)); done
echo "skills linked: $ok, missing: $miss  (index: skills/INDEX.md)"
