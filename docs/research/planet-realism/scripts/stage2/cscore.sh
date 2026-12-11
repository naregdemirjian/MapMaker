#!/bin/sh
# Runs continents.ts for each "SHAPE|GRADE" setting given, four at a time, and prints each one's score line.
S2=$(dirname "$0"); cd $S2; SEEDS=${SEEDS:-1,2,3,4}; n=0; files=""
for g in "$@"; do
  n=$((n+1)); f=cs-$$-$n.txt; files="$files $f"
  (SHAPE="${g%%|*}" GRADE="${g##*|}" node --disable-warning=ExperimentalWarning continents.ts earth-src.bin $SEEDS > $f 2>&1; echo END >> $f) &
  [ $((n % 4)) -eq 0 ] && wait
done
wait
n=0; for g in "$@"; do n=$((n+1)); f=cs-$$-$n.txt; echo "$g"; grep -h "SCORE" $f | cut -c1-560 || tail -3 $f; rm -f $f; done
