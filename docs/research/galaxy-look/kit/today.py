# The sheet "why today's look fails": today's app (drawn by the app's own code, pictures in the scratch folder) beside the reference and photographs.
from sheet import sheet
from PIL import Image
O='/home/user/MapMaker/docs/research/galaxy-look/'; T='/tmp/claude-0/s/220168993641/scratchpad/today/'
P=lambda id,sc,cx=0.5,cy=0.5:('photo',id,sc,cx,cy)
def whole(n): return ('file',T+n+'.png',(399,0,1517,1118))
def cut(n,x,y,s=470): return ('file',T+n+'.png',(x,y,x+s,y+s))
R=Image.open(O+'reference/the-users-reference.jpg').convert('RGB')
def ref(cx,cy,sc):
    w=470/sc; return R.crop((int(cx-w/2),int(cy-w/2),int(cx+w/2),int(cy+w/2)))
sheet(O+'today-why-it-fails.jpg','Why today\'s look fails','Today\'s app (its own code, at the map\'s size 1,916 x 1,118) beside the reference you showed and real photographs at the same scale. Faults in plain words.',[
 (whole('mw_top'),'TODAY: the Milky Way, whole','Arms are drawn bands of even width. Blue and pink are confetti strewn along them. The edge of the disc is a clean oval.'),
 (R,'The reference you showed, whole','Arms are made of dust and star clouds of every size; they fray, fork and fade. No two stretches alike.'),
 (cut('mw_top',1010,330),'TODAY: full size','1 Pink dots of one size strung like beads on a red line. 2 Blue blobs of one size and one shape. 3 Dust is thin brown pen strokes. 4 Flat grey fog between.'),
 (ref(1330,760,0.55),'The reference, same scale','Dust is broad, layered and see-through, lit from behind. Stars are grains in clouds. Pink is ragged patches of unequal size.'),
 (whole('c1_top'),'TODAY: an invented two-armed galaxy','The same pieces again: line, beads, confetti. The lobed inner edge is a laid shape, repeated.'),
 (P('heic0506a',0.19,0.36,0.5),'Photograph: M51 (Hubble)','The lane is a web; spurs cross between arms; the light under it is smooth and warm.'),
 (cut('c1_top',500,300),'TODAY: full size','Hair-like dust strokes all of one length and thickness, laid along the turning: a brush pattern. Blobs are clumps of the same few shapes.'),
 (P('heic0506a',0.45,0.43,0.38),'Photograph: M51, same scale','Nothing repeats. Dust has thick and thin, hard and soft edges. Light glows through it.'),
 (('file',T+'mw_55.png',(399,0,1517,1118)),'TODAY: the Milky Way tilted 55 degrees','Near side and far side look the same: the dust is paint on a flat plate, not a layer in front of the stars.'),
 (P('potw1535a',0.25),'Photograph: M63, tilted','Dust is dark on the near side only; the far side is nearly clean.'),
 (('file',T+'mw_edge.png',(258,159,1658,1059)),'TODAY: edge on','A blue line and a smooth lens. No dust lane cuts the middle; no clouds, no wisps; the disc is a sheet.'),
 (P('eso0525a',0.6),'Photograph: NGC 4565, edge on','A dark lumpy lane splits the glow; the lane is thinner than the stars.'),
],4,T=(470,470),cap=70,foot='Photograph pieces for study only: ESA/Hubble, ESO (CC BY 4.0); credits in README.md. The reference is someone else\'s work and is never used in the app.')
