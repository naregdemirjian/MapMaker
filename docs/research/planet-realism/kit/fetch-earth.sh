#!/bin/sh
# The Earth's mapped rivers, lakes and plates for the yardstick of the foundation plan's phase 0 (measure.py,
# sheet.py), into <scratch folder>/ref. About 620 MB are downloaded and then deleted; what is kept is 31 MB.
#   sh docs/research/planet-realism/kit/fetch-earth.sh <scratch folder>      (after setup.sh; about two minutes)
# - HydroRIVERS v1.0 and HydroLAKES v1.0 (Lehner and Grill 2013; Messager and others 2016; hydrosheds.org, free for
#   scientific and educational use with credit; not carried in the repository).
# - Bird's plates PB2002 (Bird 2003, G3 4; github.com/fraxen/tectonicplates, ODC Attribution License 1.0).
set -e
S=${1:?usage: fetch-earth.sh <scratch folder>}; S=$(cd "$S" && pwd); mkdir -p "$S/ref" "$S/out"; cd "$S/ref"
"$S/venv/bin/pip" -q install pyogrio shapely
[ -f PB2002_plates.json ] || curl -sS -o PB2002_plates.json https://raw.githubusercontent.com/fraxen/tectonicplates/master/GeoJSON/PB2002_plates.json
if [ ! -f rivers10.npz ] || [ ! -f lakes10.npz ] || [ ! -f outlets.npz ]; then
  curl -sS -o hl-points.zip https://data.hydrosheds.org/file/hydrolakes/HydroLAKES_points_v10_shp.zip
  curl -sS -o hr.zip https://data.hydrosheds.org/file/HydroRIVERS/HydroRIVERS_v10_shp.zip
  unzip -o -q hr.zip; unzip -o -q hl-points.zip
  "$S/venv/bin/python" "$S/p0/extract.py" "$S/ref"
  rm -rf hr.zip hl-points.zip HydroRIVERS_v10_shp HydroLAKES_points_v10_shp
fi
"$S/venv/bin/python" "$S/p0/earth-plates.py" PB2002_plates.json "$S/out/earth-plates.json"
echo "The Earth's rivers, lakes and plates are in $S/ref"
