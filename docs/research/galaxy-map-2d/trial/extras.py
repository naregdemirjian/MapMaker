# Two more sketches in the atlas look: three ways a power's ground is made, and the same map closer in.
import sys
from designs import *
what = sys.argv[1]; sc = SC.build(); cap = sc['stars'][sc['caps'][2]]
if what == 'reach': st = Stage(1000, 707, ss=2, follow=0.0, reach=3300, sc=sc); im = atlas(st, frame=False)
elif what == 'arms': st = Stage(1000, 707, ss=2, follow=1.0, reach=3600, sc=sc); im = atlas(st, frame=False)
elif what == 'sectors': st = Stage(1000, 707, ss=2, sc=sc, sectors=True); im = atlas(st, frame=False)
elif what == 'zoom1': st = Stage(1000, 707, ss=2, sc=sc); im = atlas(st, frame=False)
elif what == 'zoom2': st = Stage(1000, 707, ss=2, span=52000, cx=cap['x'] + 9000, cy=cap['y'] + 9000, sc=sc, all_names=True); im = atlas(st, frame=False, ring_step=5000)
elif what == 'zoom3':
    st = Stage(1000, 707, ss=2, span=15000, cx=cap['x'] + 1500, cy=cap['y'] + 800, sc=sc, all_names=True); im = atlas(st, frame=False, ring_step=1000); d = ImageDraw.Draw(im); x, y = (q / 2 for q in cap['px']); f = font('inter', 12, 600)
    d.rectangle((x - 46, y - 34, x + 46, y + 34), outline=(20, 20, 24), width=1); d.rectangle((x - 46, y + 34, x + 122, y + 54), fill=(20, 20, 24)); d.text((x - 40, y + 44), 'Opens the star map of Ephn', font=f, fill=(250, 248, 240), anchor='lm')
if what in ('zoom2', 'zoom3'):   # where the closer view lies is marked on the wider one by the sheet
    open(SC.ROOT + f'box-{what}.txt', 'w').write(f"{st.v.cx} {st.v.cy} {st.v.w * st.ss / st.v.k} {st.v.h * st.ss / st.v.k}")
im.save(SC.ROOT + f'x-{what}.png'); print(what, 'done')
