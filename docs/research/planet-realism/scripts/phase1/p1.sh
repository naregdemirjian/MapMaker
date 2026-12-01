#!/bin/sh
# Phase 1's bench: for each "WELD settings" given (an empty string for the rules as set), 16 planets at the cells, four
# processes at once, and one line of their middles (least to most).   sh p1.sh <scratch> "" "inTwo=1" ...
# SEEDS=a,b,c,d;e,f,g,h;... gives other planets (four lists).
D=$(cd "$(dirname "$0")" && pwd); S=$1; shift; N="node --disable-warning=ExperimentalWarning"
SEEDS=${SEEDS:-"1,2,3,4;5,6,7,8;9,10,11,12;13,14,15,16"}
[ -f "$S/out/p1-earth.json" ] || $N "$D/p1score.ts" "$S/s2/earth-src.bin" earth > "$S/out/p1-earth.json"
k=0
for w in "$@"; do
  k=$((k+1)); f="$S/out/p1-$$-$k"; i=0
  for s in $(echo "$SEEDS" | tr ';' ' '); do i=$((i+1)); WELD="$w" $N "$D/p1score.ts" "$S/s2/earth-src.bin" "$s" > "$f-$i.txt" 2>&1 & done
  wait
  echo "== WELD '$w'"; cat "$f"-*.txt | grep -v '^{' | head -5
  cat "$f"-*.txt | grep '^{' > "$f.jsonl"; "$S/venv/bin/python" "$D/p1table.py" "$S/out/p1-earth.json" "$f.jsonl"; rm -f "$f"-*.txt
done
