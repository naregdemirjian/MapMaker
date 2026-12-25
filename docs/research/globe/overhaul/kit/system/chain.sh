#!/bin/sh
# One job after another: chain.sh <box> <seconds each> <name> <json> [<name> <json> ...]. (Old marks of the same names go first.)
B=$1; T=$2; shift 2; H=$(dirname "$0"); k=0; for x in "$@"; do k=$((k+1)); [ $((k % 2)) = 1 ] && rm -f "$B/$x.done"; done
while [ $# -gt 1 ]; do "$H/job.sh" "$B" "$1" "$2" "$T"; shift 2; done
