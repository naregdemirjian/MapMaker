# The proof sheets.  python3 proof.py [1 2 3 4 c]   (after kinds.py and proofshots.py; today's-app pictures and photographs in the scratch folder)
import sys, os, numpy as np, r, glx
from PIL import Image
from sheet import sheet
O='/home/user/MapMaker/docs/research/galaxy-look/'; S=r.S+'proof/'; T='/tmp/claude-0/s/220168993641/scratchpad/today/'
P=lambda id,sc,cx=0.5,cy=0.5:('photo',id,sc,cx,cy)
SQ=(399,0,1517,1118)
new=lambda n,box=SQ:('file',S+n+'.jpg',box); old=lambda n,box=SQ:('file',T+n+'.png',box)
def cut(src,x,y,s=470): return (src[0],src[1],(x,y,x+s,y+s))
foot='Photograph pieces for study only: ESA/Hubble, ESO (CC BY 4.0); credits in README.md. NEW = the trial kit of this study (not yet in the app). TODAY = the app\'s own code.'
which=sys.argv[1:] or ['1','2','3','4','c']
G=None
def extra(name, **kw):
    global G
    f=S+name+'.jpg'
    if not os.path.exists(f) or os.path.getmtime(f)<os.path.getmtime(r.S+'G_mw.pkl'):
        if G is None: G=r.load('G_mw.pkl')
        Image.fromarray(r.shot(G,**kw)).save(f,quality=93)
    return f
if '1' in which:
    R=Image.open(O+'reference/the-users-reference.jpg').convert('RGB')
    sheet(O+'proof-1-milky-way.jpg','Proof 1: a Milky Way, whole, from four sides','TODAY (the app) · NEW (this study\'s way) · photographs of real galaxies at the same scale. Whole pictures at 1,916 x 1,118: folder full/.',[
     (old('mw_top'),'TODAY, from above',''),(new('mw_top'),'NEW, from above','Nothing is drawn: dust and stars lie where the made history left them.',1),(R,'Your reference','Bolder arms and cooler colour than NEW: see the plan, "Decisions".'),(P('heic1803a',0.2),'Photograph: NGC 3344','A real many-armed spiral from above.'),
     (old('mw_55'),'TODAY, tilted 55 degrees',''),(new('mw_55'),'NEW, tilted 55 degrees','Dust darker on the near side (below), as in photographs.',1),(P('heic1104a',0.2),'Photograph: NGC 2841, tilted',''),(P('potw1535a',0.13),'Photograph: M63, tilted',''),
     (old('mw_75'),'TODAY, tilted 75 degrees',''),(new('mw_75'),'NEW, tilted 75 degrees','',1),(P('heic1513a',0.22),'Photograph: NGC 6503, steeply tilted',''),(P('opo0328a',0.12),'Photograph: M104, nearly edge on',''),
     (old('mw_edge'),'TODAY, edge on',''),(new('mw_edge'),'NEW, edge on','A dark lane through the glow; small at this size.',1),(('file',extra('mw_edge_close',incl=90,az=30,h=9),SQ),'NEW, edge on, closer','Clouds rise off the lane. Still smoother than real lanes.',1),(P('eso0525a',0.6),'Photograph: NGC 4565, edge on',''),
    ],4,T=(470,470),cap=58,foot=foot)
if '2' in which:
    tc=old('mw_close',None); nt=new('mw_close_top',None); n5=new('mw_close_55',None); na=new('mw_close_arm',None)
    sheet(O+'proof-2-close.jpg','Proof 2: close in, at full size','Pieces cut from 1,916 x 1,118 pictures, not shrunk. About 25 to 30 light-years a pixel in all of them.',[
     (cut(tc,700,300),'TODAY','Pen-stroke dust, stamped blobs, beads.'),(cut(tc,1250,150),'TODAY',''),(cut(nt,300,330),'NEW, from above','Dust as clouds, stars as grain. Red knots still too alike.',1),(cut(nt,1050,560),'NEW, from above','',1),
     (cut(n5,700,400),'NEW, tilted 55 degrees','Soft where a photograph has sharp threads.',1),(cut(na,700,300),'NEW, twice as close','Here the dust begins to go soft: the limit named in the plan.',1),(P('heic0506a',1.0,0.43,0.38),'Photograph: M51 (Hubble)',''),(P('heic1403a',0.7,0.62,0.72),'Photograph: M83 (Hubble)',''),
     (('file',extra('mw_edge_close2',incl=90,az=30,h=4.5,target=(3.0,0,0)),(700,324,1170,794)),'NEW, edge on, close','The weakest view: a band with a glowing rim; too few lumps and wisps.',1),(P('opo0107a',0.9),'Photograph: NGC 4013, edge on',''),(('file',extra('mw_82_close',incl=82,az=30,h=9),(700,324,1170,794)),'NEW, tilted 82 degrees, close','Soft and flat: not good yet.',1),(P('heic1513a',0.5),'Photograph: NGC 6503',''),
    ],4,T=(470,470),cap=58,foot=foot)
if '3' in which:
    rows=[('grand','Two bold arms',P('heic0506a',0.19,0.36,0.5),'M51'),('fleecy','Fleecy',P('heic1104a',0.22),'NGC 2841'),('barring','Barred, with a ring',P('opo0501a',0.13),'NGC 1300'),('lens','Lens-shaped, with dust',P('heic0905a',0.5,0.5,0.55),'NGC 7049'),('ragged','Ragged',P('heic0711a',0.11),'NGC 4449')]
    tiles=[]
    for n,name,ph,pn in rows:
        tiles+=[(new(n+'_top'),'NEW: %s, from above'%name,'',1),(new(n+'_55'),'NEW: tilted 55 degrees','',1),(new(n+'_edge'),'NEW: from the side','',1),(ph,'Photograph: '+pn,'')]
    sheet(O+'proof-3-kinds.jpg','Proof 3: five other kinds of galaxy','Each made by the same history with other settings, beside a photograph of its kind. Honest notes in the plan, section 4.',tiles,4,T=(470,400),cap=30,foot=foot)
if '4' in which:
    tl=[(('file',S+'turn_%d.jpg'%i,None),'%d'%(i+1),'') for i in range(8)]
    sheet(O+'proof-4-turn.jpg','Proof 4: the camera goes round and over one galaxy','Eight views of the same made galaxy, from nearly above to edge on and beyond. Near and far side change places; nothing is a flat plate.',tl,4,T=(479,280),cap=24,foot='NEW = the trial kit of this study.')
if 'c' in which:
    if G is None: G=r.load('G_mw.pkl')
    cam=glx.camera(incl=35,az=30,width_kpc=26*958/559,W=958,H=559)
    lin,pts=glx.render(G,cam,star_gain=2.0)
    warm=glx.develop(lin*1.6,pts*1.6)
    wb=np.array([0.80,0.96,1.22],np.float32); lin2,pts2=glx.render(G,cam,star_gain=3.0,hii_gain=1.3)
    cool=glx.develop(lin2*wb*1.6,pts2*wb*1.6)
    sheet(O+'decision-colour.jpg','Decision: colour','The same made galaxy, two settings of the camera.',[(Image.fromarray(warm),'Warm: as telescope photographs','Cream middle, brown dust.'),(Image.fromarray(cool),'Cool: toward your reference','Blue-grey arms, brighter young stars.')],2,T=(958,559),cap=44)
