# The example cities' sheets: what a hand does (drawn over the empty map), what the builder made, and it seen tilted.
import json, sys, math, os
from PIL import Image, ImageDraw, ImageFont
E=os.environ['EX']+'/'; F=E+'out/f/'
B=lambda s: ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',s)
P=lambda s: ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',s)
INK,SOFT,LINE,BLUE=(26,28,32),(84,88,96),(208,212,218),(30,98,196)
COL={'Downtown':(214,62,58),'Centre':(214,62,58),'Towers':(214,62,58),'Needles':(150,30,60),'Tower line':(214,62,58),'North centre':(214,62,58),'West centre':(214,62,58),'East centre':(214,62,58),'Far west':(214,62,58),'South-west':(214,62,58),'North-east':(214,62,58),
 'Blocks':(236,138,46),'Midtown':(236,138,46),'Inner blocks':(236,138,46),'Court blocks':(236,138,46),'Slab belt':(236,138,46),'Row houses':(236,200,50),'Terraces':(236,200,50),'Closes':(110,190,150),'Small houses':(190,150,100),'Estate':(90,140,220),'Estates':(90,140,220),'Port':(120,110,150),'Works':(120,110,150),'Old quarter':(160,90,190),
 'Great park':(40,150,70),'North park':(40,150,70),'West park':(40,150,70),'Green ring':(40,150,70),'Green gap':(40,150,70),'Garden ring':(150,190,90)}
def plate(d,x,y,t,f,fill=(255,255,255,235),ink=INK):
    w=d.textlength(t,font=f); h=f.size; d.rounded_rectangle([x-w/2-7,y-h/2-5,x+w/2+7,y+h/2+6],6,fill=fill); d.text((x-w/2,y-h/2-2),t,font=f,fill=ink)
def overlay(cid,mpp,size,names=20,at=None):
    """The painted parts, strokes and peaks over the plan's picture."""
    im=Image.open(F+cid+'p.png').convert('RGBA'); s=im.width/1278; k=json.load(open(E+'projects/'+cid+'.json'))
    X=lambda x,y:(im.width/2+x/mpp*s, im.height/2-y/mpp*s)
    ring=lambda g:[X(g[i],g[i+1]) for i in range(0,len(g),2)]
    lay=Image.new('RGBA',im.size,(0,0,0,0)); d=ImageDraw.Draw(lay)
    d.polygon(ring(k['outline']),fill=(150,190,90,95) if cid!='c4' else (0,0,0,0))
    for p in k['parts']:
        c=COL.get(p['name'],(150,190,90)); solid=Image.new('RGBA',im.size,(0,0,0,0)); m=Image.new('L',im.size,0); ImageDraw.Draw(m).polygon(ring(p['ring']),fill=255)
        lay.paste(Image.new('RGBA',im.size,c+(150,)),(0,0),m); d=ImageDraw.Draw(lay); r=ring(p['ring']); d.line(r+[r[0]],fill=c+(255,),width=round(2.2*s),joint='curve')
    r=ring(k['outline']); d.line(r+[r[0]],fill=(20,24,30,255),width=round(2.6*s),joint='curve')
    im=Image.alpha_composite(im,lay); d=ImageDraw.Draw(im,'RGBA')
    for g in k['strokes']: d.line(ring(g),fill=(200,20,20,255),width=round(4*s),joint='curve')
    for g in k.get('giants',[]):
        x,y=X(g[0],g[1]); q=8*s; d.rectangle([x-q,y-q,x+q,y+q],fill=(60,70,90,255),outline=(255,255,255,255),width=round(1.4*s))
    f=B(round(names*s)); n=0
    for i,p in enumerate(k['parts']):
        g=p['ring']; m=len(g)/2; cx,cy=sum(g[0::2])/m,sum(g[1::2])/m
        if at and i in at: 
            if at[i] is None: continue
            cx,cy=at[i]
        plate(d,*X(cx,cy),p['name'],f)
    for q in k['peaks']:
        x,y=X(q['x'],q['y']); y+=(-30 if cid!='c5' else 62)*s; h=12*s
        d.polygon([(x-h*.8,y+h),(x+h*.8,y+h),(x,y-h)],fill=(255,255,255,255),outline=(20,24,30,255)); plate(d,x+(16+names*1.6)*s,y+1*s,f"{q['height']} m",B(round(f.size*.9)),fill=(20,24,30,235),ink=(255,255,255))
    return im.convert('RGB')
def crop(im,box): return im.crop([round(box[0]*im.width),round(box[1]*im.height),round(box[2]*im.width),round(box[3]*im.height)])
def wrap(d,t,f,w):
    out=[];cur=''
    for x in t.split():
        q=(cur+' '+x).strip()
        if d.textlength(q,font=f)<=w: cur=q
        else: out.append(cur);cur=x
    return out+[cur]
def sheet(out,title,kind,pics,moves,facts,edits,note=None,W=2400,mg=44,gap=26):
    """pics: [(heading, image)] of three; or five numbers of boxes given with each picture."""
    n=len(pics); pw=(W-2*mg-gap*(n-1))//n; top=128; S=Image.new('RGB',(W,2200),(255,255,255)); d=ImageDraw.Draw(S)
    d.text((mg,34),title,font=B(46),fill=INK); w=d.textlength(title,font=B(46)); d.text((mg+w+26,50),kind,font=P(28),fill=SOFT)
    if len(pics[0])==2:
        y1=0
        for i,(h,im) in enumerate(pics):
            x=mg+i*(pw+gap); d.text((x,top-18),h,font=B(26),fill=BLUE); im=im.resize((pw,round(im.height*pw/im.width)),Image.LANCZOS); S.paste(im,(x,top+22)); d.rectangle([x,top+22,x+pw-1,top+22+im.height-1],outline=LINE); y1=max(y1,top+22+im.height)
    else:
        y1=0
        for h,im,(x0,y0,ww) in pics:
            im=im.resize((ww,round(im.height*ww/im.width)),Image.LANCZOS); d.text((mg+x0,top+y0-18),h,font=B(26),fill=BLUE); S.paste(im,(mg+x0,top+y0+22)); y1=max(y1,top+y0+22+im.height)
    y=y1+30; colw=(W-2*mg-2*48)//3; fb,fp=B(25),P(25); lh=34
    tot=sum(m[1] for m in moves); ys=[]
    d.text((mg,y),f'Your moves: {tot}',font=B(30),fill=INK); d.text((mg+18+d.textlength(f'Your moves: {tot}',font=B(30)),y+6),'(a click, a brush stroke, a typed name or a changed number)',font=P(23),fill=SOFT); yy=y+48
    half=(len(moves)+1)//2
    for c in (0,1):
        yy=y+48
        for t,k in moves[c*half:(c+1)*half]:
            x=mg+c*(colw+48-120); d.text((x+44-d.textlength(str(k),font=fb),yy),str(k),font=fb,fill=BLUE)
            for l in wrap(d,t,fp,colw-190): d.text((x+60,yy),l,font=fp,fill=INK); yy+=lh
            yy+=7
        ys.append(yy)
    x=mg+2*(colw+48)-130; colw2=W-mg-x; d.text((x,y),'Built',font=B(30),fill=INK); yy=y+48
    for l in facts: 
        for q in wrap(d,l,fp,colw2): d.text((x,yy),q,font=fp,fill=INK); yy+=lh
    yy+=16; d.text((x,yy),'Change it',font=B(30),fill=INK); yy+=46
    for l in edits:
        for i,q in enumerate(wrap(d,l,fp,colw2-26)): d.text((x+(0 if i==0 else 26),yy),('• ' if i==0 else '')+q,font=fp,fill=INK); yy+=lh
    ys.append(yy); y=max(ys)+8
    if note:
        for l in wrap(d,note,P(22),W-2*mg): d.text((mg,y),l,font=P(22),fill=SOFT); y+=30
    S=S.crop((0,0,W,y+26)); S.save(out,quality=87); print(out.split('/')[-1],S.size)
