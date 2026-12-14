#!/bin/sh
# (D369) Makes the app's data/terrain/earth-finer.bin: the Earth's finer pattern (what the Blue Marble Next Generation
# has between the 10 km pixels and 2.44 km, on wild land: the rule that ties it to the land's fine shape, and the
# pieces of the rest). About an hour on four cores; downloads about 1.5 GB (the photograph from NASA GIBS, the
# heights from the AWS terrain tiles at zoom 6; public sources only, nothing about the user is sent); needs about
# 4 GB of disk and 10 GB of memory.
#   sh build.sh <scratch folder> <bench folder (kit/setup.sh)> [<file to write, default data/terrain/earth-finer.bin>]
# Before: the bench (docs/research/planet-realism/kit/setup.sh <bench>: its Python with numpy, scipy and Pillow, and
# <bench>/bp/earth-4096.f32), and the Earth's ground at 5 km dumped into <scratch>/dump:
#   node --disable-warning=ExperimentalWarning scripts/measure-ground.ts --level 3 --variant rivers --dump <scratch>/dump
set -e
W="$1"; S="$2"; FILE="${3:-data/terrain/earth-finer.bin}"
HERE="$(cd "$(dirname "$0")" && pwd)"; ROOT="$(cd "$HERE/../../../../.." && pwd)"
PY="$S/venv/bin/python -I"; E4="$S/bp/earth-4096.f32"
mkdir -p "$W/dl" "$W/out"
$PY "$HERE/fetch_all.py" "$W/dl" "$E4"                        # the photograph and the heights at 2.44 km
$PY "$HERE/masks.py" "$W/dl" "$W/dump" "$ROOT/data/natural-earth" # land, lakes, the photograph's water, rivers
$PY "$HERE/clean.py" "$W/dl" "$W/dump" "$W/out"                 # where the rule is learned and pieces are cut
$PY "$HERE/band_all.py" "$W/dl" "$W/dump" "$E4" "$W/out"        # the band; samples of it and of the land's fine shape
$PY "$HERE/rule.py" "$W/out"                                    # the rule (held-out check printed)
$PY "$HERE/pieces.py" "$W/dl" "$W/dump" "$E4" "$W/out"          # the rest, in pieces, with what each is like at 10 km
$PY "$HERE/speck.py" "$W/out"                                   # the speckled ones
$PY "$HERE/lines.py" "$W/out" "$W/out/lines.png"                # the ones whose pattern runs in lines
LINES_PCT=80 $PY "$HERE/select.py" "$W/out"                     # the library
$PY "$HERE/encode.py" "$W/out" "$FILE"
