#!/bin/bash
# Re-fetch the vetted pro-editor skill repos at pinned commits and link their skills into ~/.claude/skills.
# usage: bash tools/external/fetch_pro_skills.sh   (safe to re-run)
cd "$(dirname "$0")"
PINS="
Barty-Bart/motion-graphics 3d83d987d658601d8a1269eb691622bdcd427335
EGSECDA/vocaloid-style-mv-pipeline 1b13be4d16691efec540ef6aee25ed8a0ca5c317
EL4CTEO/blender-skills ab56338e2c785a959d99fbaf31424e3dbae301fd
Jakeschincariol/youtube-agent-skill a2feb2104981a375ffd4f87ee04f4f5344ac43c6
Tejashmakwana/motionmaxxing 8c8ec0f2a6f6c9a0da15cd24f7b1298ab298368c
atomcut/soundexpert f08dfeb1cb01759caac228567479ff3cbd77ad95
charlie947/motion-graphics-skills 229022ebca76972e119e36ada23a1648d51665ab
fahniazz/claude-shorts-skills a40095fcc78212956e11fb8a742fe028e1f6f7ac
heygen-com/hyperframes-community-skills ba7a0bb6d3567d124c51f6074625043bfe0b32eb
iart-ai/motion-skills eaa73411fc299ef205c89ada88f0d74f018378d1
jayaprakash-pixel/cinematography-director 4ffb979ddcce27dd623f150f6a161bb4fe7a14cb
kaomei/explainer-video c07f287d3828deda3fcffb15ea1887cb532e1a01
kevinbadi/claude-motion-faceless-skills ca04944b268c38d0c7218069f312b425781ce834
remi-kailli/blender-procedural-animation-skill 0b13fe9cdc30b79fc08aee9e1c29b2e395c67ede
wish-motion/skills cb36ccb0b01bd2382f74c4fe08df06634f1c7ba3
"
echo "$PINS" | while read r sha; do [ -z "$r" ] && continue; d=$(echo $r | sed 's#/#_#')
  if [ ! -d "$d" ]; then git init -q "$d" && git -C "$d" fetch -q --depth 1 https://github.com/$r "$sha" && git -C "$d" checkout -q FETCH_HEAD && rm -rf "$d/.git" && echo "fetched $r" || echo "FAILED $r"; fi
done
# link every SKILL.md folder; duplicate names get the repo owner as prefix
mkdir -p ~/.claude/skills; tmp=$(mktemp)
for f in $(find . -name SKILL.md -not -path "*/node_modules/*" | sort); do d=$(dirname "$f"); n=$(grep -m1 -E "^name:" "$f" | sed "s/name:\s*//; s/[\"']//g" | tr -d ' '); [ -z "$n" ] && n=$(basename "$d"); echo "$n|${d#./}"; done > "$tmp"
while IFS='|' read n d; do if [ "$(grep -c "^$n|" "$tmp")" -gt 1 ]; then o=${d%%_*}; n="$(echo $o | tr 'A-Z' 'a-z')-$n"; fi
  [ -e ~/.claude/skills/$n ] && [ ! -L ~/.claude/skills/$n ] && continue; ln -sfn "$PWD/$d" ~/.claude/skills/$n; done < "$tmp"
ln -sfn "$(cd ../.. && pwd)/skills/pro-editor" ~/.claude/skills/pro-editor
echo "linked $(wc -l < "$tmp") skills + pro-editor"; rm -f "$tmp"
