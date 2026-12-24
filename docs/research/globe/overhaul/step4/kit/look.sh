#!/bin/sh
# A quick look at a change to the sky's maker, without the whole build (40 seconds): a strip of the glow about a
# longitude of the galaxy, shown as the app's film shows it, above the sky before; and the light of both by latitude.
#   TODAY_GLOW=<the star map before, stars-glow-2k.webp> sh look.sh <out folder> <name> [centre longitude 0] [half width 64] [half height 42] [dots a degree 6] [lens 100]
# (The usual lens: `... 0 34 20 12 58`.) Run from the repository's root.
out=$1; n=$2; c=${3:-0}; hw=${4:-64}; hh=${5:-42}; ppd=${6:-6}; fov=${7:-100}
K=docs/research/globe/overhaul/step4/kit
l0=$(python3 -c "print($c-$hw)"); l1=$(python3 -c "print($c+$hw)")
mkdir -p "$out"
node --disable-warning=ExperimentalWarning $K/strip.ts "$out/$n.f32" $l0 $l1 -$hh $hh $ppd || exit 1
W=$(python3 -c "print(round(2*$hw*$ppd))"); H=$(python3 -c "print(round(2*$hh*$ppd))")
python3 $K/look.py "$out/$n.jpg" $c $fov "strip:$out/$n.f32:$W:$H:$l0:$l1:-$hh:$hh:${UNIT:-3.6e-4}"
