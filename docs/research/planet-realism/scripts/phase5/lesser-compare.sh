#!/bin/sh
# (D335) Two sets of reliefs of the same 16 foundations (before, after; the bench's `s2/<set><nn>/heights.i16`): the
# yardstick, the islands by place, the plumes' own chains and the lesser plumes', the land lost and made.
#   sh lesser-compare.sh <bench folder> <set before> <set after> [<set whose trench files are used, default a>]
# The volcanoes are read from the set after's `s2/<set><nn>-pts.json` (points-dump.ts), the trenches from
# `s2/<trench set><nn>-tr.json` (trench-lines.mjs). From the repository's root.
S=$1; A=$2; B=$3; T=${4:-a}; PY=$S/venv/bin/python; P5=docs/research/planet-realism/scripts/phase5
N="${LIST:-01 02 03 04 05 06 07 08 09 10 11 12 13 14 15 16}"
echo "=== the yardstick"; $PY $P5/sets.py $S $A $B 2>&1
for set in $A $B; do
  a=""; b=""; for i in $N; do a="$a $set$i=$S/s2/$set$i/heights.i16:$S/s2/$T$i-tr.json"; b="$b $set$i=$S/s2/$set$i/heights.i16:$S/s2/$B$i-pts.json"; done
  echo "=== islands by place, set $set"; $PY $P5/island-places.py $a 2>&1 | grep "mean of each"
  echo "=== the plumes' own chains, set $set"; $PY $P5/hot-chains.py $b 2>&1 | tail -4
  echo "=== the lesser plumes' chains, set $set"; KIND=3 $PY $P5/hot-chains.py $b 2>&1 | tail -4
done
d=""; for i in $N; do d="$d $i=$S/s2/$A$i/heights.i16:$S/s2/$B$i/heights.i16"; done
echo "=== land lost and made"; $PY $P5/land-diff.py $d
