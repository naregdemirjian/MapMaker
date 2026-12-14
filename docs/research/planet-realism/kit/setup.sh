#!/bin/sh
# Rebuilds the measuring bench in a scratch folder (nothing made here belongs in the repository).
#   sh docs/research/planet-realism/kit/setup.sh <scratch folder>
# Makes: <folder>/s2 (the bench's scripts, and the Earth as a foundation holds it: earth-src.bin), <folder>/f1 (the
# plain view's scripts), <folder>/p0 (the yardstick of the foundation plan's phase 0), <folder>/bp/earth-4096.f32 (the Earth's true heights at 10 km), <folder>/venv (Python with
# numpy, scipy, Pillow), and e2e/_look.e2e.ts in the repository (ignored by git). About two minutes.
set -e
K=$(cd "$(dirname "$0")" && pwd); R=$(cd "$K/../../../.." && pwd); S=${1:?usage: setup.sh <scratch folder>}
mkdir -p "$S/s2" "$S/f1" "$S/p0" "$S/p1" "$S/out" "$S/bp" "$S/pb2002" "$S/cache"; S=$(cd "$S" && pwd)
cp "$K"/../scripts/stage2/* "$S/s2/"; cp "$K"/../scripts/foundation/* "$S/f1/"; cp "$K"/../scripts/phase0/* "$S/p0/"; cp "$K"/../scripts/phase1/* "$S/p1/"; cp "$K/../scripts/dump-earth.ts" "$S/bp/"
# (The scripts were written with the repository at /home/user/MapMaker.)
[ "$R" = /home/user/MapMaker ] || sed -i "s#/home/user/MapMaker#$R#g" "$S"/s2/*.ts "$S"/s2/*.sh "$S"/f1/*.ts "$S"/p0/*.ts "$S"/p0/*.py "$S"/p1/*.ts "$S"/bp/dump-earth.ts
cp "$K/data/glim-0point5deg.zip" "$S/cache/"; gunzip -c "$K/data/pb2002-steps-slim.json.gz" > "$S/pb2002/steps.json"
[ -x "$S/venv/bin/python" ] || { python3 -m venv "$S/venv" && "$S/venv/bin/pip" -q install numpy scipy pillow; }
N="node --disable-warning=ExperimentalWarning"
[ -f "$S/bp/earth-4096.f32" ] || $N "$S/bp/dump-earth.ts" "$S/bp/earth-4096.f32"
[ -f "$S/s2/earth-src.bin" ] || $N "$S/s2/earth-src.ts" "$S/s2/earth-src.bin" "$S/pb2002/steps.json" "$S/cache"
cp "$K/look.e2e.ts" "$R/e2e/_look.e2e.ts"
cp "$K/looks.e2e.ts" "$R/e2e/_looks.e2e.ts"
echo "The bench is ready in $S"
