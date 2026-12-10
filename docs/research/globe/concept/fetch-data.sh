#!/bin/sh
# Downloads the pictures the globe concept draws with, into a scratch folder (not into the repository).
#   sh fetch-data.sh <scratch folder>
# About 150 MB. Every source is free to use with credit (see README.md).
set -eu
OUT=${1:?give a scratch folder}
mkdir -p "$OUT/tiles/day" "$OUT/tiles/night"
GIBS=https://gibs.earthdata.nasa.gov/wmts/epsg4326/best
# NASA Blue Marble Next Generation (the Earth without clouds, 500 m) and VIIRS Black Marble 2016 (city lights), as
# 20 x 10 tiles of 512 pixels (level 4 of NASA GIBS' geographic grid: 18 degrees a tile).
for row in 0 1 2 3 4 5 6 7 8 9; do
  for col in $(seq 0 19); do
    d="$OUT/tiles/day/${row}_${col}.jpeg"; n="$OUT/tiles/night/${row}_${col}.png"
    [ -s "$d" ] || curl -sf --retry 4 -o "$d" "$GIBS/BlueMarble_NextGeneration/default/2004-08-01/500m/4/$row/$col.jpeg" &
    [ -s "$n" ] || curl -sf --retry 4 -o "$n" "$GIBS/VIIRS_Black_Marble/default/2016-01-01/500m/4/$row/$col.png" &
  done
  wait
done
get() { [ -s "$OUT/$1" ] || curl -sf --retry 4 -o "$OUT/$1" "$2"; }
# Clouds (Solar System Scope, CC BY 4.0, from NASA imagery).
get earth_clouds_8k.jpg https://www.solarsystemscope.com/textures/download/8k_earth_clouds.jpg
# The Moon: LRO's colour mosaic and LOLA's heights (NASA SVS CGI Moon Kit).
SVS=https://svs.gsfc.nasa.gov/vis/a000000
get lroc_color_poles_4k.tif $SVS/a004700/a004720/lroc_color_poles_4k.tif
get ldem_16.tif $SVS/a004700/a004720/ldem_16.tif
# The stars and the Milky Way (NASA SVS Deep Star Maps 2020, from Gaia DR2, Hipparcos-2 and Tycho-2), HDR.
get starmap_2020_4k.exr $SVS/a004800/a004851/starmap_2020_4k.exr

# Sharper pictures of a few places, for the views from the Space Station (level 6: 4.5 degrees a tile, about 1 km a
# pixel): <name> <west> <south> <east> <north> <day|night>.
detail() {
  name=$1; w=$2; s=$3; e=$4; n=$5; kind=$6
  mkdir -p "$OUT/detail/$name"
  c0=$(( (w + 180) * 2 / 9 )); c1=$(( (e + 180) * 2 / 9 - 1 )); r0=$(( (90 - n) * 2 / 9 )); r1=$(( (90 - s) * 2 / 9 - 1 ))
  for row in $(seq $r0 $r1); do
    for col in $(seq $c0 $c1); do
      if [ "$kind" = day ]; then u="$GIBS/BlueMarble_NextGeneration/default/2004-08-01/500m/6/$row/$col.jpeg"; f="$OUT/detail/$name/${row}_${col}.jpeg"
      else u="$GIBS/VIIRS_Black_Marble/default/2016-01-01/500m/6/$row/$col.png"; f="$OUT/detail/$name/${row}_${col}.png"; fi
      [ -s "$f" ] || curl -sf --retry 4 -o "$f" "$u" &
    done
    wait
  done
  echo "$name: rows $r0-$r1, columns $c0-$c1" > "$OUT/detail/$name/box.txt"
}
# (Boxes on the 4.5-degree grid.)
detail sahara -9 18 45 45 day
detail china 99 18 144 54 night
detail andes -81 -45 -54 -18 day
ls -la "$OUT" | tail -n +2
