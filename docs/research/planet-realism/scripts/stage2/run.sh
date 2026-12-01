#!/bin/sh
# Stage 2 bench: the relief of a source, four parts at once. Usage: run.sh <source.bin> <out folder> [TRIAL settings]
S2=$(dirname "$0"); SRC=$1; OUT=$2; export TRIAL=$3
cd /home/user/MapMaker
N="node --disable-warning=ExperimentalWarning"
$N $S2/bench.ts top $SRC $OUT || exit 1
for i in 0 1 2 3; do $N $S2/bench.ts tiles $SRC $OUT $i 4 & done
wait
$N $S2/bench.ts bake $SRC $OUT
rm -f $OUT/t-*.f32
