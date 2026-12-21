#!/bin/sh
# Step 11a's three photographs of ringed galaxies (D917), downloaded again from ESA/Hubble for the sheet (not kept in the
# repository: CC BY 4.0, credited on the sheet).
#   sh docs/research/galaxy-studio/kit/fetch11a.sh <folder>
set -e
out="${1:?a folder to download into}"
mkdir -p "$out"
for id in heic1712a potw1427a potw2433a; do
  curl -sS --fail --max-time 120 -o "$out/$id.jpg" "https://cdn.esahubble.org/archives/images/screen/$id.jpg"
done
