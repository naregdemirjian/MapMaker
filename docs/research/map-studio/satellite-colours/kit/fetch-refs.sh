#!/bin/sh
# Downloads the reference maps for the pictures (both public domain, no login), into <scratch folder>/ref:
#  - Natural Earth II's land cover colours (a hand-made natural-colour map, 16,200 x 8,100; the zip is 73 MB);
#  - NASA's Blue Marble Next Generation, August 2004, from NASA GIBS: the whole world at level 3 (50 tiles, 7.8 km
#    a pixel) and level 6 (1 km a pixel) over the boxes of the middle-distance views.
#   sh fetch-refs.sh <scratch folder>
# Downloads are data, not programs: they are kept in folders of their own and read with python3 -I.
set -e
W="$1"; [ -n "$W" ] || { echo "usage: sh fetch-refs.sh <scratch folder>"; exit 1; }
mkdir -p "$W/ref/ne2" "$W/ref/bmng" "$W/ref/bmng6"
[ -f "$W/ref/ne2/NE2_LR_LC.tif" ] || { curl -sS -f -o "$W/ref/ne2.zip" https://naturalearth.s3.amazonaws.com/10m_raster/NE2_LR_LC.zip && unzip -o -q "$W/ref/ne2.zip" -d "$W/ref/ne2"; }
G=https://gibs.earthdata.nasa.gov/wmts/epsg4326/best/BlueMarble_NextGeneration/default/2004-08-01/500m
for r in 0 1 2 3 4; do for c in 0 1 2 3 4 5 6 7 8 9; do
  [ -s "$W/ref/bmng/3-$r-$c.jpg" ] || curl -sS -f -o "$W/ref/bmng/3-$r-$c.jpg" "$G/3/$r/$c.jpeg"
done; done
# level 6: a tile spans 4.5 degrees; the boxes (west south east north) of the Nile, the Alps and the Himalaya views
for box in "23 22 40 33" "4 42 17 50" "79 25 91 32"; do
  set -- $box
  python3 -I -c "
import sys
w, s, e, n = map(float, sys.argv[1:5])
for r in range(int((90 - n) // 4.5), int((90 - s) // 4.5) + 1):
    for c in range(int((w + 180) // 4.5), int((e + 180) // 4.5) + 1): print(r, c)
" "$1" "$2" "$3" "$4" | while read r c; do
    [ -s "$W/ref/bmng6/6-$r-$c.jpg" ] || curl -sS -f -o "$W/ref/bmng6/6-$r-$c.jpg" "$G/6/$r/$c.jpeg"
  done
done
echo "references in $W/ref"
