# The one sheet of the light's trial: today, the proposal, NASA. python3 sheet.py <shots> <refs> <out.jpg>
# (shots: light/ and light2/ by light-dump.mjs from the app and from the trial, own-app/ and own-2/ by own-shots.mjs; refs:
# NASA's pictures, named by their ids; images.nasa.gov, epic.gsfc.nasa.gov, photojournal.jpl.nasa.gov)
import sys; from PIL import Image, ImageDraw, ImageFont; Image.MAX_IMAGE_PIXELS=None
S,R,OUT=sys.argv[1]+'/',sys.argv[2]+'/',sys.argv[3]
W,H,G,TOP,LAB=560,374,6,64,40
F=lambda s,b='': ImageFont.truetype(f'/usr/share/fonts/truetype/dejavu/DejaVuSans{b}.ttf',s)
def cut(path,cx=.5,cy=.5,h=1.,turn=0):      # a piece as wide as 1.5 its height, its middle and height as shares of the picture's
    im=Image.open(path).convert('RGB'); im=im.rotate(turn) if turn else im; w0,h0=im.size; hh=h*h0; ww=hh*W/H; x,y=cx*w0-ww/2,cy*h0-hh/2
    o=Image.new('RGB',(round(ww),round(hh))); o.paste(im,(-round(x),-round(y))); return o.resize((W,H),Image.LANCZOS)
T,P='light/','light2/'; A,B='own-app/','own-2/'
ROWS=[
 ('The Earth from far away, by day', [(S+T+'epic-africa.png',),(S+P+'epic-africa.png',),(R+'epic/20151022100451.jpg',.5,.5,.93)], 'NASA, 22 October 2015, the same minute'),
 ('From low orbit, by day', [(S+T+'station.png',.5,.68,.62),(S+P+'station.png',.5,.68,.62),(R+'more/iss-horizon-day.jpg',.5,.5,1)], 'from the space station'),
 ('The edge of the day', [(S+T+'edge.png',.5,.40,.5),(S+P+'edge.png',.5,.40,.5),(R+'nasa/iss028e007274.jpg',.5,.5,1)], 'from the space station, close up'),
 ('Night: city lights (Italy)', [(S+T+'cities.png',.383,.66,.68),(S+P+'cities.png',.383,.66,.68),(R+'more/iss037e018864.jpg',.5,.45,.9)], 'from the space station'),
 ('Night: the Milky Way', [(S+T+'milky.png',.5,.45,.85),(S+P+'milky.png',.5,.45,.85),(R+'milky-search/iss060e022358.jpg',.5,.6,.8)], 'from the space station, long exposure'),
 ('An own planet, "Photo" (no clouds until step 3)', [(S+A+'earth4-photo.png',.498,.498,.72),(S+B+'earth4-photo.png',.498,.498,.72),None], ''),
 ('The same planet, "Your map"', [(S+A+'earth4-map.png',.498,.498,.72),(S+B+'earth4-map2.png',.498,.498,.72),(S+B+'earth4-flat.png',.528,.47,.372)], 'the map itself, flat'),
 ('Mars', [(S+T+'mars.png',.5,.5,.66),(S+P+'mars.png',.5,.5,.66),(R+'nasa/PIA00407.jpg',.5,.5,1.06)], 'Viking'),
 ('Jupiter', [(S+T+'jupiter.png',.47,.5,.66),(S+P+'jupiter.png',.47,.5,.66),(R+'more/PIA04866.jpg',.45,.5,1.0)], 'Cassini, true colour'),
 ('A lava world', [(S+A+'lava-photo.png',.498,.498,.80),(S+B+'lava-photo.png',.498,.498,.80),None], ''),
]
O=Image.new('RGB',(3*W+2*G,TOP+len(ROWS)*(LAB+H+G)),(24,24,26)); d=ImageDraw.Draw(O)
for i,t in enumerate(('Today','Proposal (a trial, not in the app)','To judge by')): d.text((i*(W+G)+10,16),t,fill=(255,255,255),font=F(27,'-Bold'))
for r,(name,cells,by) in enumerate(ROWS):
    y=TOP+r*(LAB+H+G); d.text((10,y+7),name,fill=(255,214,120),font=F(22,'-Bold')); d.text((2*(W+G)+10,y+9),by,fill=(190,190,195),font=F(18))
    for i,c in enumerate(cells):
        if c: O.paste(cut(*c),(i*(W+G),y+LAB))
        else: d.text((i*(W+G)+10,y+LAB+8),'(no photograph of it can exist)',fill=(130,130,135),font=F(18))
O.save(OUT,quality=90,subsampling=0); print(O.size)
