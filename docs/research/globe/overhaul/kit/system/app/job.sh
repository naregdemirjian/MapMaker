#!/bin/sh
# One job given to app.mjs, waited for (at most <seconds>), and what it said: job.sh <box> <name> <json> [<seconds>]
# (Every job has a name of its own, by the clock: nothing is ever removed.)
job="$2-$(date +%s%N)"; printf '%s' "$3" > "$1/$job.tmp" && mv "$1/$job.tmp" "$1/$job.json"
i=0; n=$(( ${4:-90} * 5 )); while [ ! -e "$1/$job.done" ] && [ $i -lt $n ]; do sleep 0.2; i=$((i + 1)); done
if [ -e "$1/$job.done" ]; then cat "$1/$job.done"; echo; else echo "not done after ${4:-90} s ($job)"; fi
