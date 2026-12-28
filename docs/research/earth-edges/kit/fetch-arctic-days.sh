# The Arctic's summer days as NASA's MODIS (Terra) saw them, 20 July to 10 August of 2016, 2019 and 2020: 66 pictures of 3,200 x 3,200
# at 2 km (EPSG:3413, 3,200 km each way from the pole), for arctic_ground.py. Public domain (NASA EOSDIS GIBS / Worldview Snapshots).
# usage: sh fetch-arctic-days.sh <folder>
D=$1; mkdir -p "$D"
for y in 2016 2019 2020; do for d in 07-20 07-21 07-22 07-23 07-24 07-25 07-26 07-27 07-28 07-29 07-30 07-31 08-01 08-02 08-03 08-04 08-05 08-06 08-07 08-08 08-09 08-10; do
  echo "$y-$d"; done; done | xargs -P 3 -I{} sh -c '
  f="$0/$1.jpg"; [ -s "$f" ] && exit 0
  for a in 1 2 3; do curl -sSf --max-time 180 -o "$f.part" "https://wvs.earthdata.nasa.gov/api/v1/snapshot?REQUEST=GetSnapshot&TIME=$1&BBOX=-3200000,-3200000,3200000,3200000&CRS=EPSG:3413&LAYERS=MODIS_Terra_CorrectedReflectance_TrueColor&WRAP=x&FORMAT=image/jpeg&WIDTH=3200&HEIGHT=3200" && mv "$f.part" "$f" && exit 0; sleep 4; done; echo "missing $1"' "$D" {}
ls "$D" | wc -l
