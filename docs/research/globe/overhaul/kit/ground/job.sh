#!/bin/sh
# (Step 9) Gives an open photographer (STAY) a job under a name of its own and waits until it is done:
#   sh job.sh <box> '<json>' [seconds, 600]
box=${1:?the box}; job=${2:?the job}; name=$(date +%s%N)
printf '%s' "$job" > "$box/$name.part" && mv "$box/$name.part" "$box/$name.json"
n=0; until [ -f "$box/$name.done" ]; do sleep 0.3; n=$((n+1)); [ $n -gt $(( ${3:-600} * 10 / 3 )) ] && { echo "still at it: $name"; exit 1; }; done
head -c 4000 "$box/$name.done"; echo
