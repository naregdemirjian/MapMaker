# The sources of the earth's edge lands (D2000), each in a folder of its own under <src folder> (2 GB; none needs a login).
# GEBCO's heights are fetched by gebco.py, the Arctic's summer days by fetch-arctic-days.sh. What each is, and its licence: README.md.
# usage: sh fetch.sh <src folder>
set -e
S=$1; mkdir -p "$S/add/coast" "$S/add/rock-landsat/x" "$S/promice" "$S/lima/x" "$S/rgi" "$S/rema/x"
get() { [ -s "$2" ] || { curl -sSfL --retry 3 --max-time 1800 -o "$2.part" "$1" && mv "$2.part" "$2"; }; ls -la "$2"; }
BAS=https://ramadda.data.bas.ac.uk/repository/entry/get
get "$BAS/add_coastline_med_res_polygon_v7_13.gpkg?entryid=synth%3A96ffb7ba-69a9-4ec3-aede-07e746f1555a%3AL2FkZF9jb2FzdGxpbmVfbWVkX3Jlc19wb2x5Z29uX3Y3XzEzLmdwa2c%3D" "$S/add/coast/poly.gpkg"
get "$BAS/add_rockoutcrop_landsat_v7.3.zip?entryid=synth%3A178ec50d-1ffb-42a4-a4a3-1145419da2bb%3AL2FkZF9yb2Nrb3V0Y3JvcF9sYW5kc2F0X3Y3LjMuemlw" "$S/add/rock-landsat/rock.zip"
get https://dataverse.geus.dk/api/access/datafile/96892 "$S/promice/06-ice-nunatak.gpkg"
get https://dataverse.geus.dk/api/access/datafile/96893 "$S/promice/07-ice-cl1.gpkg"
get https://lima.usgs.gov/tiff_90pct.zip "$S/lima/tiff_90pct.zip"
get https://data.pgc.umn.edu/elev/dem/setsm/REMA/mosaic/v2.0/500m/rema_mosaic_500m_v2.0_filled_cop30.tar.gz "$S/rema/rema.tar.gz"
# The Randolph Glacier Inventory 7.0, region by region, from UNESCO's mirror (its own list of files).
get "https://ihp-wins.unesco.org/api/3/action/package_show?id=randolph-glacier-inventory-rgi-7-0-glacier-product" "$S/rgi/pkg.json"
python3 -I - "$S/rgi/pkg.json" <<'P' | while read -r n u; do mkdir -p "$S/rgi/$n"; get "$u" "$S/rgi/$n/g.zip"; done
import json, re, sys
for r in json.load(open(sys.argv[1]))['result']['resources']:
    m = re.match(r'(\d\d) .*RGI2000 v7\.0 G', r['name'])
    if m and re.match(r'https://ihp-wins\.unesco\.org/[\w./-]+\.zip$', r['url']): print(m.group(1), r['url'])
P
# Unpacked by Python (names checked: nothing is written outside the folder).
python3 -I - "$S/add/rock-landsat/rock.zip" "$S/add/rock-landsat/x" "$S/lima/tiff_90pct.zip" "$S/lima/x" <<'P'
import os, sys, zipfile
for z, d in zip(sys.argv[1::2], sys.argv[2::2]):
    for i in zipfile.ZipFile(z).infolist():
        f = os.path.join(d, os.path.basename(i.filename))
        if i.is_dir() or os.path.exists(f): continue
        with zipfile.ZipFile(z).open(i) as a, open(f, 'wb') as b:
            while (c := a.read(1 << 20)): b.write(c)
        print(f, i.file_size)
P
python3 -I -c 'import sys, tarfile; tarfile.open(sys.argv[1]).extractall(sys.argv[2], filter="data")' "$S/rema/rema.tar.gz" "$S/rema/x"
