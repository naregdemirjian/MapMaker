#!/bin/sh
# job.sh <box> <name> <json> [seconds]: hands a job over and waits until it is done.
rm -f "$1/$2.done"; printf '%s' "$3" > "$1/$2.tmp"; mv "$1/$2.tmp" "$1/$2.json"
n=0; until [ -f "$1/$2.done" ] || [ $n -ge $((${4:-110} * 2)) ]; do sleep 0.5; n=$((n+1)); done
[ -f "$1/$2.done" ] && echo "done in $((n/2)) s" || echo "not done after ${4:-110} s"
