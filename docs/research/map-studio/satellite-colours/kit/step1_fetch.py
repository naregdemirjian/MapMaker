# Step 1: prints the list of downloads for the Earth's rough "layer 1" (what grows where), one "address<TAB>file" a line.
#   python3 -I step1_fetch.py <scratch folder> step1-views.json | (downloaded by step1-fetch.sh)
# Sources, all public, no login:
#  - NASA Blue Marble Next Generation, the twelve months of 2004, 21,600 x 10,800 (1.9 km), from assets.science.nasa.gov
#    (NASA GIBS serves one picture only, whatever date is asked);
#  - MODIS vegetation index (Terra, monthly, 1 km), the twelve months of 2019, by NASA GIBS: the whole world at level 4
#    (3.9 km) and level 6 (1 km) over the boxes of the middle and close views;
#  - MODIS land cover (IGBP kinds, 2020), by NASA GIBS: the world at level 5 (1.9 km), the boxes at level 6, the close
#    views at level 7 (500 m);
#  - the two layers' colour keys; Natural Earth II and Natural Earth's glaciated areas are fetched by step1-fetch.sh.
import sys, json, math
W = sys.argv[1].rstrip('/'); views = json.load(open(sys.argv[2]))
G = 'https://gibs.earthdata.nasa.gov/wmts/epsg4326/best/'
ND = 'MODIS_Terra_L3_NDVI_Monthly'; LC = 'MODIS_Combined_L3_IGBP_Land_Cover_Type_Annual'
months = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december']
out = []
for i, m in enumerate(months):
    out.append((f'https://assets.science.nasa.gov/content/dam/science/esd/eo/images/bmng/bmng-base/{m}/world.2004{i + 1:02d}.3x21600x10800.jpg', f'{W}/ref/bmng12/{i + 1:02d}.jpg'))
out.append(('https://gibs.earthdata.nasa.gov/colormaps/v1.3/MODIS_L3_NDVI.xml', f'{W}/ref/gibs/ndvi.xml'))
out.append(('https://gibs.earthdata.nasa.gov/colormaps/v1.3/MODIS_IGBP_Land_Cover_Type.xml', f'{W}/ref/gibs/lc.xml'))
def tiles(level, box=None):
    span = 288 / 2 ** level
    if box is None: rows, cols = range(math.ceil(180 / span)), range(math.ceil(360 / span))
    else:
        w, s, e, n = box
        rows = range(max(0, int((90 - n) // span)), min(math.ceil(180 / span) - 1, int((90 - s) // span)) + 1)
        cols = range(int((w + 180) // span), int((e + 180) // span) + 1)
    return [(r, c) for r in rows for c in cols]
def nd(level, box=None):
    for mo in range(1, 13):
        for r, c in tiles(level, box): out.append((f'{G}{ND}/default/2019-{mo:02d}-01/1km/{level}/{r}/{c}.png', f'{W}/ref/gibs/ndvi/{mo:02d}/{level}-{r}-{c}.png'))
def lc(level, box=None):
    for r, c in tiles(level, box): out.append((f'{G}{LC}/default/2020-01-01/500m/{level}/{r}/{c}.png', f'{W}/ref/gibs/lc/{level}-{r}-{c}.png'))
nd(4); lc(5)
for name, lon, lat, zoom in views:
    if zoom < 3: continue
    k = 0.96 * 1916 / 360 * 2 ** zoom
    box = (lon - 958 / k - 1, lat - 559 / k - 1, lon + 958 / k + 1, lat + 559 / k + 1)
    nd(6, box); lc(6, box)
    if zoom >= 7: lc(7, box)
for u, p in dict.fromkeys(out): print(u + '\t' + p)
