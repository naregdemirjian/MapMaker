#!/bin/sh
# Round 2: every final picture again. First make the galaxies (about 3 minutes each on 4 cores):
#   for k in mw@Q grand barred fleecy lens ragged; do python3 make2.py $k mid; done
# then: sh shots.sh && python3 proof2.py
cd "$(dirname "$0")"
python3 shot2.py G_mw@Q mw_Q.jpg 0 180 36 1916 1118
python3 shot2.py G_mw@Q mw_Q55.jpg 55 180 30 1916 1118
python3 shot2.py G_mw@Q mw_Q84.jpg 84 180 20 1916 1118
python3 shot2.py G_mw@Q mw_Q90.jpg 90 180 14 1916 1118
python3 shot2.py G_mw@Q mw_close.jpg 0 180 9 1916 1118 5.5 -2.0 9
python3 shot2.py G_mw@Q mw_close55.jpg 55 180 9 1916 1118 5.5 -2.0 10
python3 shot2.py G_grand k_grand.jpg 25 200 30 1916 1118
python3 shot2.py G_barred k_barred.jpg 30 200 30 1916 1118
python3 shot2.py G_barred k_barred_edge.jpg 88 200 20 1916 1118
python3 shot2.py G_fleecy k_fleecy.jpg 50 200 28 1916 1118
python3 shot2.py G_lens k_lens.jpg 40 200 20 1916 1118
python3 shot2.py G_ragged k_ragged.jpg 40 200 15 1916 1118
# for the blind test: other views than the proof sheets'
python3 shot2.py G_mw@Q b_mw30.jpg 30 60 34 1916 1118
python3 shot2.py G_grand b_grand50.jpg 50 80 30 1916 1118
python3 shot2.py G_barred b_barred0.jpg 0 140 30 1916 1118
python3 shot2.py G_fleecy b_fleecy20.jpg 20 300 28 1916 1118
python3 shot2.py G_lens b_lens60.jpg 60 20 18 1916 1118
python3 shot2.py G_grand b_grand87.jpg 87 30 22 1916 1118
python3 shot2.py G_mw@Q b_mwclose.jpg 20 100 8 1916 1118 -4.0 5.0 9
