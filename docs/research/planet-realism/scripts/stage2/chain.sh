#!/bin/sh
# One planet through the whole chain: its foundation with the settings given, its relief on the bench, the marks.
#   chain.sh <name> <seed> "<SHAPE>" "<GRADE>"
S2=$(dirname "$0"); P=$S2/../venv/bin/python; E=$S2/../bp/earth-4096.f32; n=$1
cd /home/user/MapMaker
SHAPE="$3" GRADE="$4" node --disable-warning=ExperimentalWarning $S2/planet-src.ts $2 $S2/$n.bin > $S2/$n.log 2>&1 || exit 1
sh $S2/run.sh $S2/$n.bin $S2/$n "" >> $S2/$n.log 2>&1
$P $S2/shape.py --truth $E now=$S2/$n/heights.i16 > $S2/$n/shape.json 2>> $S2/$n.log
$P $S2/coastrise.py $n=$S2/$n/heights.i16 > $S2/$n/marks.txt 2>&1
$P $S2/inland.py $n=$S2/$n/heights.i16 >> $S2/$n/marks.txt 2>&1
$P - $S2/$n/shape.json >> $S2/$n/marks.txt <<'PY'
import json,sys
d=json.load(open(sys.argv[1]))
for k in ['coast per million km2 of land','fractal dimension 20-160 km',"land masses over 1,000 km2 (for the Earth's land area)",'land masses over 1 million km2','number-area exponent 1e3-1e5 km2','land under 200 m, % (under 60 deg)','median land height (m)','rise at the coast, foundation scale (m/km, median)','fine bumps: lowlands, uplands (m), ratio','land relief by octave (m rms)','relief within 300 m of sea level (m rms)','sea shallower than 200 m, % of the sea']:
    print(k,'|',json.dumps(d['truth'].get(k,'')),'|',json.dumps(d['now'].get(k,'')))
PY
echo END >> $S2/$n/marks.txt
