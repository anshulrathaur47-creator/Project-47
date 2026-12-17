cd /home/user/Project-47/sardi-documentary
O=/home/user/Project-47/vfx-demo/build/plates
while read name a b; do
  node render.mjs --clean --fps 30 --no-audio --from $a --to $b --out $O/$name.mp4 > $O/$name.log 2>&1 && echo "ok $name" || echo "FAIL $name"
done <<'L'
intro 61.8 65.0
fire 14.0 17.7
lane 26.0 29.7
him 297.0 300.7
nightglobe 134.5 138.2
dayglobe 98.5 102.2
fog 482.0 485.7
city 508.5 512.2
outro 602.0 605.2
L
echo ALLDONE
