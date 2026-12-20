#!/bin/sh
# Step 12a's three photographs (D918): a ragged dwarf, a starburst, a blue compact dwarf, downloaded again from ESA/Hubble
# for the sheet (not kept in the repository but as the app's small twins in data/galaxies/: CC BY 4.0, credited).
#   sh docs/research/galaxy-studio/kit/fetch12a.sh <folder>
set -e
out="${1:?a folder to download into}"
mkdir -p "$out"
for id in heic0711a heic0604a heic0716a; do
  curl -sS --fail --max-time 120 -o "$out/$id.jpg" "https://cdn.esahubble.org/archives/images/screen/$id.jpg"
done
