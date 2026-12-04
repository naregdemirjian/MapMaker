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
echo "The measured climate is in $S/wc/x"
