import sys, os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import sheets as s
from PIL import Image, ImageDraw
F=s.F; O=s.E+'final/'; import os; os.makedirs(O,exist_ok=True)
pic=lambda n: Image.open(F+n+'.png').convert('RGB')
# the small buttons at the right edge go: the pictures are cut a little
cut=lambda im,l=0,t=0,r=.97,b=1: s.crop(im,(l,t,r,b))
one=lambda n: cut(pic(n),.0,.0,.96,.96)
wh=lambda im: cut(im,.005,.04,.96,.96)
NOTE='Built and drawn by the software itself on 28 December 2026. The moves are counted from the design of the Town tool, which is still being built; I ran them by a script. The land was shaped beforehand.'
SAME='Any building or street: move, reshape or delete it by hand; it then stays yours when the rest is built again'
which=sys.argv[1:] or list('1234567')
C3={0:(-4800,9300),1:(-9300,-2300),7:(-900,6000)}
if '1' in which: s.sheet(O+'1-harbour-city.jpg','1  Harbour city','modern, 12 km across',[('What you draw',wh(s.overlay('c1',11.5,None))),('What gets built',wh(pic('c1w'))),('Downtown, tilted',one('c1t'))],
 [('Open Town, paint where the city is',2),('Main roads: pick “Along the shore”, change 4 numbers',6),('Draw 4 bridges and the road along the water (red)',6),('Paint 7 parts and type a name on each',14),('Numbers: big sheds for the port, houses along the slope, height of Downtown',13),('Two brush strokes that thin the edge of the city',3),('Set two peaks for the skyline',3),('Build',1)],
 ['92,028 buildings, 788 km of streets, in 10 seconds'],['A part turned into another kind: 2 clicks','A peak dragged: the skyline follows',SAME],NOTE+' (Here the script also drew the 12 short streets that join the road along the water to the rest; the tool must learn to do that.)')
if '2' in which: s.sheet(O+'2-city-on-a-grid.jpg','2  City on a grid','modern, 18 km across',[('What you draw',wh(s.overlay('c2',17.6,None,at={0:(700,-3680),3:(900,880)}))),('What gets built',wh(pic('c2w'))),('Downtown, tilted',one('c2t'))],
 [('Open Town, paint where the city is',2),('Main roads: pick “Grid”, change 5 numbers',7),('Paint 10 parts and type a name on each',20),('Numbers: big sheds for the works, heights of two centres, three ways picked by hand',15),('Two brush strokes that thin the edge of the city',3),('Set three peaks for the skyline',4),('Build',1)],
 ['292,219 buildings, 2,712 km of streets, in 20 seconds'],['The grid turned, wider or closer: a number, then Build','The park made bigger: one stroke',SAME],NOTE)
if '3' in which: s.sheet(O+'3-metropolis.jpg','3  Metropolis','modern, 45 km across, seven centres',[('What you draw',wh(s.overlay('c3',48,None,names=15,at=C3))),('What gets built',wh(pic('c3w'))),('The middle and the bay',one('c3m'))],
 [('Open Town, paint where the city is',2),('Main roads: pick “Mesh of motorways”, change 4 numbers',6),('Draw the coast road (red)',2),('Paint 20 parts and type a name on each',40),('Numbers: big sheds for the ports, heights of seven centres',18),('Two brush strokes that thin the edge of the city',3),('Set seven peaks for the skyline',8),('Build',1)],
 ['2,048,279 buildings, 17,792 km of streets, in 68 seconds'],['One centre turned into courtyard blocks: 2 seconds; the other 2,062,284 things stayed exactly as they were',SAME],NOTE)
if '4' in which: s.sheet(O+'4-ring-capital.jpg','4  Ring capital','future, 10 km across',[('What you draw',wh(s.overlay('c4',11.5,None,at={0:(0,4300),1:(0,3230),2:(0,2310),3:(0,1500),4:(0,800),5:(0,0)}))),('What gets built',wh(pic('c4w'))),('The middle, tilted',one('c4t'))],
 [('Open Town, draw a circle',2),('Main roads: pick “Rings and spokes”, change 4 numbers',6),('Draw 6 circles and type a name on each',12),('Give 5 of them round streets: 3 numbers each',15),('Numbers: your own towers and needles, heights of four rings',21),('Build',1)],
 ['179,070 buildings, 1,116 km of streets, in 20 seconds'],['More rings, fewer spokes: a number, then Build','A ring turned from terraces into towers: 2 clicks',SAME],NOTE)
if '5' in which:
    band=lambda im: s.crop(im,(.005,.255,.995,.745)); w5=1130
    s.sheet(O+'5-line-city.jpg','5  Line city','future, 25 km long, 2 km wide',[('What you draw',band(s.overlay('c5',23,None,names=19,at={0:(-2300,-325),1:(-9000,-50),2:(-4600,520),3:(-100,2230),4:(4600,3560),5:(9000,3120)})),(0,0,w5)),('What gets built',band(pic('c5w')),(0,478,w5)),('Both banks, tilted',s.crop(pic('c5t'),(0,.02,.96,.89)),(w5+30,0,2400-88-w5-30))],
 [('Draw the canal',2),('Open Town, paint along it with a wide brush',3),('Main roads: pick “Along the shore”, change 4 numbers',6),('Draw 17 bridges',18),('Paint the tower line, name it, set its sizes and height',10),('Paint 5 green gaps and name them',10),('Pick the way of the outer blocks and its height',2),('Set six peaks for the skyline, 700 m in the middle',9),('Build',1)],
 ['37,524 buildings, 715 km of streets, in 14 seconds'],['The band wider or longer: one stroke, then Build','A green gap moved: only the quarters there are built again',SAME],NOTE)
if '6' in which: s.sheet(O+'6-city-of-giants.jpg','6  City of giants','future, 7 km across, 29 towers of 640 m',[('What you draw',wh(s.overlay('c6',7.4,None))),('What gets built',wh(pic('c6w'))),('The giants, tilted',one('c6t'))],
 [('Make your own kind of building: name, height, colour',4),('Draw one giant: 12 corners',13),('Set it down 28 times more, a click each',30),('Open Town, paint where the city is',2),('Main roads: pick “Grid”, change 3 numbers',5),('Pick the way of the whole city and its height',2),('Paint the middle part, name it, set its numbers',9),('One brush stroke that thins the edge',2),('Build: the city closes round the giants',1)],
 ['77,088 buildings, 585 km of streets, in 4 seconds'],['A giant’s height or colour changed once: all 29 follow','A giant moved: Build again, and the city closes round its new place',SAME],NOTE)
if '7' in which:
    E=s.E+'out/e/'; ep=lambda n: s.crop(Image.open(E+n+'.png').convert('RGB'),(0,0,.96,.96)); ft=lambda n: s.crop(pic(n),(0,0,.96,.96))
    cols=[('One part, another kind','Terraces turned into towers','2 clicks, 1.4 seconds','76,014 other things exactly as they were',ep('A0'),ep('A1')),('A new avenue','Drawn right through built quarters, over the river','1 click and 1 stroke, 1.5 seconds','Only the 10 quarters it cuts were built again',ep('B0'),ep('B1')),('A building of your own','An arena drawn into Downtown','1 click, 1 shape, Build: 0.4 seconds','Only the quarter round it was built again',ep('D0'),ep('D1')),('The skyline','The peak pulled up to 620 m, a second one set','1 click and 2 drags, 0.2 seconds','No street or outline changed, only 4,037 heights',ft('C0t'),ft('C1t'))]
    W,mg,g=2400,44,22; pw=(W-2*mg-3*g)//4; ph=round(pw*cols[0][4].height/cols[0][4].width); S=Image.new('RGB',(W,2*ph+420),(255,255,255)); d=ImageDraw.Draw(S)
    d.text((mg,34),'Changing a city that is already built',font=s.B(46),fill=s.INK); d.text((mg+1010,50),'the harbour city: before (top) and after (below)',font=s.P(28),fill=s.SOFT)
    for i,(t,a,b,c,p,q) in enumerate(cols):
        x=mg+i*(pw+g); d.text((x,112),t,font=s.B(28),fill=s.BLUE)
        for k,im in enumerate((p,q)): im=im.resize((pw,ph),Image.LANCZOS); S.paste(im,(x,156+k*(ph+16))); d.rectangle([x,156+k*(ph+16),x+pw-1,156+k*(ph+16)+ph-1],outline=s.LINE)
        y=156+2*ph+34
        for l,f in ((a,s.P(24)),(b,s.B(24)),(c,s.P(24))):
            for r in s.wrap(d,l,f,pw): d.text((x,y),r,font=f,fill=s.INK); y+=33
            y+=6
    S.save(O+'7-changing-a-built-city.jpg',quality=87); print('7',S.size)
