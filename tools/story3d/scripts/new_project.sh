#!/bin/bash
# usage: tools/story3d/scripts/new_project.sh <project-name> <Comp> <audio.mp3>
# Creates projects/<name>/ wired to the shared kit: src/ gets symlinks to tools/story3d/lib/*, a Root.tsx and a story template.
set -e
cd "$(dirname "$0")/../../.."
name=$1; comp=$2; audio=$3
P=projects/$name; mkdir -p $P/src $P/public $P/out
cp tools/story3d/template/{package.json,tsconfig.json,remotion.config.ts} $P/
ln -sfn ../../tools/three-starter/node_modules $P/node_modules
for f in tools/story3d/lib/*.tsx; do ln -sfn ../../../$f $P/src/$(basename $f); done
printf 'import { registerRoot } from "remotion";\nimport { RemotionRoot } from "./Root";\nregisterRoot(RemotionRoot);\n' > $P/src/index.ts
dur=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$audio"); frames=$(python3 -c "import math;print(int(math.ceil(($dur+1.6)*30)))")
cat > $P/src/Root.tsx <<R
import { Composition } from "remotion";
import { $comp, DURATION } from "./$comp";
export const RemotionRoot: React.FC = () => <Composition id="$comp" component={$comp} durationInFrames={DURATION} fps={30} width={1080} height={1920} />;
R
sed "s/__COMP__/$comp/g; s/__FRAMES__/$frames/" tools/story3d/template/Story.tsx > $P/src/$comp.tsx
cp "$audio" $P/public/audio.mp3
grep -q "$P/node_modules" .gitignore || printf "$P/node_modules\n" >> .gitignore
echo "created $P ($frames frames). Edit $P/src/$comp.tsx"
