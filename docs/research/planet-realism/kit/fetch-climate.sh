#!/bin/sh
# The Earth's measured climate for the yardstick of the rain and the water balance (D339): WorldClim 2.1 at 10
# minutes, the years 1970 to 2000: rain and snow and the mean temperature of each month (Fick and Hijmans 2017,
# Int. J. Climatol. 37; worldclim.org: free for research and other use that is not commercial, not to be passed on:
# so it is not carried in the repository). 45 MB are downloaded into <scratch folder>/wc/x.
#   sh docs/research/planet-realism/kit/fetch-climate.sh <scratch folder>      (after setup.sh; half a minute)
set -e
S=${1:?usage: fetch-climate.sh <scratch folder>}; mkdir -p "$S/wc/x"; cd "$S/wc"
for v in prec tavg; do
  [ -f "x/wc2.1_10m_${v}_12.tif" ] || { curl -sS -L -o "wc_$v.zip" "https://geodata.ucdavis.edu/climate/worldclim/2_1/base/wc2.1_10m_$v.zip"; (cd x && unzip -o -q "../wc_$v.zip"); rm -f "wc_$v.zip"; }
done
# The sea's surface temperature for the same yardstick (D340): NOAA OISST v2, the long-term means of 1991 to 2020 by
# month at 1 degree (NOAA PSL, Boulder; free to use), 1 MB, brought to plain arrays in <scratch folder>/sst.
mkdir -p "$S/sst"
[ -f "$S/sst/sst-months.npy" ] || {
  curl -sS -L -o "$S/sst/sst.ltm.nc" "https://downloads.psl.noaa.gov/Datasets/noaa.oisst.v2/sst.ltm.1991-2020.nc"
  "$S/venv/bin/python" -c "import netCDF4" 2>/dev/null || "$S/venv/bin/python" -m pip -q install netCDF4
  "$S/venv/bin/python" -I - "$S/sst" <<'PY'
import sys, numpy as np, netCDF4
out = sys.argv[1]; d = netCDF4.Dataset(out+'/sst.ltm.nc'); a = np.ma.filled(d['sst'][:].astype('f4'), np.nan); a[np.abs(a) > 100] = np.nan
np.save(out+'/sst-months.npy', a); np.save(out+'/lat.npy', np.asarray(d['lat'][:])); np.save(out+'/lon.npy', np.asarray(d['lon'][:]))
PY
}
echo "The measured climate is in $S/wc/x, the sea's temperature in $S/sst"
