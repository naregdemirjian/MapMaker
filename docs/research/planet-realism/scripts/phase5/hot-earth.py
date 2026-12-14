# (D333) The Earth's hotspots at sea and the islands on their chains: a table of hotspots written by hand from the
# usual catalogues (places to a degree or so; the reach is how far the chain's islands lie from the plume today),
# and for each the land masses on the yardstick's map of the real Earth within that reach that are not joined to
# a land over 1 million km2 by sea shallower than 200 m: their number by size and their areas.
#   python hot-earth.py <earth-4096.f32>
import numpy as np, sys
from scipy import ndimage
W,H=4096,2048; R=6371.0
lat=(np.pi/2-(np.arange(H)+0.5)*np.pi/H); px=(2*np.pi*R/W)*(np.pi*R/H)*np.cos(lat)
HOT=[('Hawaii',19.4,-155.3,650),('Galapagos',-0.4,-91.3,300),('Canaries',28.3,-16.6,450),('Cape Verde',15.5,-24.0,300),('Azores',38.5,-28.4,450),
('Madeira',32.7,-17.0,150),('Reunion and Mauritius',-21.2,55.7,300),('Comoros',-11.7,43.4,300),('Society (Tahiti)',-17.6,-149.4,350),('Marquesas',-9.4,-139.6,300),
('Samoa',-13.8,-172.0,300),('Sao Tome and Principe',0.9,7.0,250),('Iceland',64.9,-18.5,300),('Kerguelen and Heard',-50.5,71.0,450),('Jan Mayen',71.0,-8.3,100),
('Carolines (Pohnpei, Kosrae)',6.2,160.5,400),('St Helena',-15.96,-5.7,100),('Ascension',-7.94,-14.37,100),('Tristan and Gough',-38.7,-11.1,300),('Trindade',-20.5,-29.3,100),
('Fernando de Noronha',-3.85,-32.4,100),('Easter',-27.1,-109.4,100),('Juan Fernandez',-33.7,-79.5,200),('San Felix',-26.3,-80.1,100),('Pitcairn',-25.07,-130.1,150),
('Macdonald and the Australs',-26.0,-145.0,700),('Louisville',-50.9,-138.1,100),('Bowie',53.3,-135.6,100),('Cobb',46.0,-130.0,100),('Bermuda',32.3,-64.8,100),
('Bouvet',-54.4,3.4,100),('Crozet',-46.4,51.8,150),('Marion (Prince Edward)',-46.9,37.75,100),('Amsterdam and St Paul',-38.3,77.5,150),('Balleny',-66.8,163.3,150),
('Socorro',18.8,-111.0,100),('Guadalupe',29.0,-118.3,100),('Great Meteor',30.0,-28.5,100),('Discovery',-42.0,0.0,100),('Shona',-51.5,6.0,100),
('Lord Howe',-31.55,159.08,100),('Tasmantid',-39.0,156.0,100),('Rarotonga',-21.2,-159.8,150),('Rodrigues',-19.7,63.4,100),('Vema',-31.6,8.3,100),('Foundation',-37.7,-111.0,100),('Arago',-23.4,-150.7,100)]
h=np.fromfile(sys.argv[1],np.float32).reshape(H,W)
land=h>0; lab,n=ndimage.label(land)
for r in range(H):
    a,b=lab[r,0],lab[r,-1]
    if a and b and a!=b: lab[lab==max(a,b)]=min(a,b)
idx=np.arange(1,n+1); area=ndimage.sum(np.broadcast_to(px[:,None],land.shape),lab,index=idx); ok=area>0
com=ndimage.center_of_mass(land,lab,index=idx[ok]); area=area[ok]; ids=idx[ok]
rows=np.array([c[0] for c in com]); cols=np.array([c[1] for c in com]); peak=ndimage.maximum(h,lab,index=ids)
slab,m=ndimage.label(h>-200)
for r in range(H):
    a,b=slab[r,0],slab[r,-1]
    if a and b and a!=b: slab[slab==max(a,b)]=min(a,b)
plat=ndimage.maximum(slab,lab,index=ids).astype(int); great=set(plat[area>=1e6])
la=np.pi/2-(rows+0.5)*np.pi/H; lo=(cols+0.5)/W*2*np.pi-np.pi
xyz=np.stack([np.cos(la)*np.cos(lo),np.cos(la)*np.sin(lo),np.sin(la)],1)
free=np.array([p not in great for p in plat])&(area<1e6)
tot=np.zeros(4); withIsl=0; cnts=[]; BANDS=[0,75,150,250,400,600,1e9]; band=np.zeros(6); bandA=np.zeros(6); allIsl=[]; peaks=[]
for name,a,b,reach in HOT:
    a_,b_=np.radians(a),np.radians(b); v=np.array([np.cos(a_)*np.cos(b_),np.cos(a_)*np.sin(b_),np.sin(a_)])
    d=np.arccos(np.clip(xyz@v,-1,1))*R; sel=free&(d<reach)
    ar=np.sort(area[sel])[::-1]; big=ar[ar>=300]; cnts.append(len(big))
    for dd,aa,pk in zip(d[sel],area[sel],peak[sel]):
        if aa>=300 and aa<30000:
            peaks.append((dd,pk,aa))
            q=[i for i in range(6) if BANDS[i]<=dd<BANDS[i+1]][0]; band[q]+=1; bandA[q]+=aa; allIsl.append((name,round(float(dd)),round(float(aa))))
    c=[int((ar<300).sum()),int(((ar>=300)&(ar<3000)).sum()),int(((ar>=3000)&(ar<30000)).sum()),int((ar>=30000).sum())]; tot+=c; withIsl+=len(big)>0
    print(f'{name:30s} under 300 km2: {c[0]:2d}   300-3,000: {c[1]:2d}   3,000-30,000: {c[2]:2d}   larger: {c[3]:2d}   | '+', '.join(f'{x:.0f}' for x in ar[:9]))
print(f'\n{len(HOT)} hotspots at sea in the table; {withIsl} with an island of 300 km2 or more; islands: under 300 km2 {tot[0]:.0f}, 300-3,000 {tot[1]:.0f}, 3,000-30,000 {tot[2]:.0f}, larger {tot[3]:.0f}')
cn=np.array(cnts); print('islands of 300 km2 and more for each hotspot: none', int((cn==0).sum()), ' one', int((cn==1).sum()), ' two or three', int(((cn>=2)&(cn<=3)).sum()), ' four and more', int((cn>=4).sum()))

print('islands of 300 to 30,000 km2 by how far their middle lies from the plume today (km): '+', '.join(f'{BANDS[i]:.0f}-{BANDS[i+1] if BANDS[i+1]<1e8 else 0:.0f}: {band[i]:.0f} ({bandA[i]/max(1,band[i]):.0f} km2 each)' for i in range(6)))
if len(sys.argv)>2: print(sorted(allIsl,key=lambda t:(t[0],t[1])))

pk=np.array(peaks)
for lo_,hi_ in ((0,150),(150,600)):
    q=pk[(pk[:,0]>=lo_)&(pk[:,0]<hi_)]
    print(f'islands {lo_} to {hi_} km from the plume: {len(q)}; their highest ground on the map (m): quartiles {np.percentile(q[:,1],25):.0f} {np.percentile(q[:,1],50):.0f} {np.percentile(q[:,1],75):.0f}, the highest {q[:,1].max():.0f}; area: quartiles {np.percentile(q[:,2],25):.0f} {np.percentile(q[:,2],50):.0f} {np.percentile(q[:,2],75):.0f} km2')
