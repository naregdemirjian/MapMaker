#!/bin/sh
# Runs continents.ts for each "SHAPE|GRADE" setting given, four at a time, and prints the marks that matter.
S2=$(dirname "$0"); cd $S2; SEEDS=${SEEDS:-1,2,3,4}; n=0; files=""
for g in "$@"; do
  n=$((n+1)); f=cg-$$-$n.txt; files="$files $f"
  (SHAPE="${g%%|*}" GRADE="${g##*|}" node --disable-warning=ExperimentalWarning continents.ts earth-src.bin $SEEDS > $f 2>&1; echo END >> $f) &
  [ $((n % 4)) -eq 0 ] && wait
done
wait
for f in $files; do grep -E "settings|land %|under 200|centiles|middle height|low land|steepness|sea cells beside" $f | cut -c1-140; rm -f $f; done
