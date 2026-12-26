#!/bin/sh
# make.sh <scratch folder>: every picture of the plan made again, into <scratch folder>/final (two minutes on 4 cores).
# Needs: the app built (node scripts/build.mjs) with its data, Python with numpy and Pillow, the test browser.
# To change a mock-up: edit its job here and run this again with the same folder (what is calculated is not made twice).
# To change what is calculated: delete c-sky.png in <scratch folder>/draw first.
K=$(cd "$(dirname "$0")" && pwd); ROOT=$(cd "$K/../../../.." && pwd); mkdir -p "$1/kit" "$1/pA" "$1/pB" "$1/final"; S=$(cd "$1" && pwd); export ROOT SCRATCH="$S/"
rm -rf "$S/boxA" "$S/boxB" "$S/out" "$S/outB"; cp -r "$K/draw" "$S/"; cp "$K"/jobs/* "$S/kit/"; tar xzf "$K/project-star-map.tgz" -C "$S/pA"; tar xzf "$K/project-systems.tgz" -C "$S/pB"
cd "$S/draw"; if [ ! -e c-sky.png ]; then echo "what is calculated"
for p in 0 1 2; do node --disable-warning=ExperimentalWarning othersky.ts $p 3 other & done; python3 station.py & wait
python3 maps1.py & python3 q1.py & python3 f1.py row & python3 f1.py fed & wait
python3 f1.py quiet & python3 f2.py pulsar & python3 f2.py worm & python3 f3.py & wait; python3 f4.py; fi
echo "the app's own screens, and what is laid over them"; cd "$S"
node kit/app.mjs 5311 "$S/boxA" "$S/out" "$S/pA" > appA.log 2>&1 & node kit/app.mjs 5312 "$S/boxB" "$S/outB" "$S/pB" > appB.log 2>&1 &
i=0; while [ $i -lt 150 ] && ! { grep -q ready appA.log && grep -q ready appB.log; }; do sleep 0.4; i=$((i + 1)); done
job() { echo "$2: $(sh kit/job.sh "$S/$1" "kit/$2.mjs" "$3" | head -c 160 | tr '\n' ' ')"; }
(for j in a-open a-bases a-p2; do job boxA $j 60; done) & A=$!
(for j in b-fresh b-p56 b-fresh b-p4 b-fresh b-ossaglobe b-p7 b-fresh b-sarn b-fresh b-bigs; do job boxB $j 60; done) & B=$!
wait $A $B; job boxB b-sheets 60; for b in boxA boxB; do echo "export default async () => 'quit';" > kit/quit.mjs; job $b quit 10; done
python3 - "$S" <<'PY'
import sys; from PIL import Image
S=sys.argv[1]+'/'
for a,b in (('outB/s-one','1-three-distances'),('out/p2','2-star-map'),('outB/s-near','3-star-map-near'),('outB/p4','4-system-map'),('outB/p5','5-window'),('outB/p6','6-own-station'),('outB/p7','7-close-on-the-globe'),('outB/s-looks','8-close-looks'),('outB/s-hole','choice-a-black-hole'),('outB/s-quasar','choice-b-quasar'),('outB/s-own','choice-c-own-things')):
    i=Image.open(S+a+'.png').convert('RGB'); assert i.size==(1916,1118); i.save(S+'final/'+b+'.jpg',quality=86,subsampling=0,optimize=True)
print('eleven pictures in', S+'final')
PY
