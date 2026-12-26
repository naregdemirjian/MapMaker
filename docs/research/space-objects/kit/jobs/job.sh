#!/bin/sh
# job.sh <box> <file.mjs> [seconds]: one job given to app.mjs, its answer waited for
name="$(basename "$2" .mjs)-$(date +%s%N)"; cp "$2" "$1/$name.tmp" && mv "$1/$name.tmp" "$1/$name.mjs"
i=0; n=$(( ${3:-100} * 5 )); while [ ! -e "$1/$name.done" ] && [ $i -lt $n ]; do sleep 0.2; i=$((i + 1)); done
if [ -e "$1/$name.done" ]; then cat "$1/$name.done"; echo; else echo "not done after ${3:-100} s ($name)"; fi
