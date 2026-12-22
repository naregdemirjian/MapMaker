import os,sys, r, numpy as np, glx
from PIL import Image
G=r.load('G_mw.pkl'); zs=glx.ZSTR
im=r.shot(G,90,30,10,rk=dict(kappa0=1.0/zs),W=1916,H=700); Image.fromarray(im).save(r.S+'edge_zs%s.jpg'%zs,quality=90)
im=r.shot(G,82,30,14,rk=dict(kappa0=1.0/zs),W=958,H=450); Image.fromarray(im).save(r.S+'edge82_zs%s.jpg'%zs,quality=90)
