# Stage 1 (D292): the colour of the sea in the Earth's photograph (the app's bundled Sentinel-2 cloudless picture) by
# its depth (the app's bundled Earth heights, written out by dump-earth.ts): the median colour in each band of depth,
# between 55 degrees north and south, two pixels or more from land. Arguments: the folder holding earth-4096.f32.
import numpy as np, sys
from PIL import Image
from scipy import ndimage as ndi
W,H=4096,2048
ph=np.asarray(Image.open('/home/user/MapMaker/data/terrain/earth-photo-4096.webp').convert('RGB')).astype(np.float32)
h=np.fromfile(sys.argv[1]+'/earth-4096.f32',dtype=np.float32).reshape(H,W)
lat=90-(np.arange(H)+0.5)/H*180; band=(np.abs(lat)<55)[:,None]
sea=h<0; d=ndi.distance_transform_edt(sea)
for a,b in ((0,5),(5,10),(10,20),(20,50),(50,100),(100,200),(200,500),(500,1000),(1000,3000),(3000,6000),(6000,12000)):
    q=sea&band&(-h>=a)&(-h<b)&(d>=2)
    print(f'depth {a}-{b} m: {q.sum()} pixels, median colour {np.median(ph[q],0).round(0)}')
