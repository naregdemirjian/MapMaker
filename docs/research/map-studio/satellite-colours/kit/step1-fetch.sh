#!/bin/sh
# Step 1: downloads the public data for the Earth's rough layer 1 into <scratch folder>/ref (1.3 GB, 10 minutes).
#   sh step1-fetch.sh <scratch folder>          (run from the repository's folder; after fetch-refs.sh)
# Downloads are data, not programs: they are kept in folders of their own and read with python3 -I.
set -e
W="$1"; [ -n "$W" ] || { echo "usage: sh step1-fetch.sh <scratch folder>"; exit 1; }
K=$(dirname "$0")
python3 -I "$K/step1_fetch.py" "$W" "$K/step1-views.json" > "$W/fetch-list.tsv"
cut -f2 "$W/fetch-list.tsv" | xargs -n 200 dirname | sort -u | xargs mkdir -p
for round in 1 2 3; do
  while IFS="$(printf '\t')" read -r u p; do [ -s "$p" ] || printf '%s\n%s\n' "$u" "$p"; done < "$W/fetch-list.tsv" > "$W/fetch-todo.txt"
  [ -s "$W/fetch-todo.txt" ] || break
  echo "round $round: $(($(wc -l < "$W/fetch-todo.txt") / 2)) files"
  xargs -P 8 -n 2 sh -c 'curl -sS -f -m 300 --retry 2 -o "$1.part" "$0" && mv "$1.part" "$1" || echo "failed $0"' < "$W/fetch-todo.txt" | tail -5
done
mkdir -p "$W/ref/ne-ice"
[ -f "$W/ref/ne-ice/ne_10m_glaciated_areas.shp" ] || { curl -sS -f -o "$W/ref/ne-ice.zip" https://naturalearth.s3.amazonaws.com/10m_physical/ne_10m_glaciated_areas.zip && unzip -o -q "$W/ref/ne-ice.zip" -d "$W/ref/ne-ice"; }
echo "left: $(while IFS="$(printf '\t')" read -r u p; do [ -s "$p" ] || echo x; done < "$W/fetch-list.tsv" | wc -l) of $(wc -l < "$W/fetch-list.tsv")"
