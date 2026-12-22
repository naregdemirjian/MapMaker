# A blind set: our pictures mixed among photographs, same size, numbered by lot.  The key stays in the scratch folder.
# python3 blind.py <round> ; edit SETS below.
import sys, random, os, json
from PIL import Image
from sheet import piece
S='/tmp/claude-0/s/220168993641/scratchpad/'; P=lambda id,sc,cx=0.5,cy=0.5:('photo',id,sc,cx,cy)
def ours(name,box=None,size=None):
    im=Image.open(S+'out/proof/'+name+'.jpg').convert('RGB')
    if box: im=im.crop(box)
    return im
SQ=(399,0,1517,1118)
SETS={
 1:[('ours',ours('mw_top',SQ)),('ours',ours('grand_55',SQ)),('ours',ours('fleecy_top',SQ)),('ours',ours('barring_top',SQ)),('ours',ours('mw_close_top',(578,179,1338,939))),
    ('photo',P('heic0506a',0.26,0.36,0.5)),('photo',P('heic0602a',0.11)),('photo',P('heic1104a',0.3)),('photo',P('heic1403a',0.2)),('photo',P('potw1535a',0.25)),('photo',P('opo0501a',0.25)),('photo',P('heic1803a',0.42)),('photo',P('heic1403a',0.6,0.62,0.72))],
 2:[('ours',ours('mw_edge',(458,279,1458,839))),('ours',ours('lens_55',SQ)),('ours',ours('ragged_top',SQ)),('ours',ours('mw_75',SQ)),('ours',ours('grand_top',SQ)),('ours',ours('mw_close_55',(578,179,1338,939))),('ours',ours('barring_55',SQ)),
    ('photo',P('eso0525a',0.6)),('photo',P('heic0905a',0.5,0.5,0.55)),('photo',P('heic0711a',0.2)),('photo',P('heic1513a',0.4)),('photo',P('heic0719a',0.3)),('photo',P('opo9925a',0.6)),('photo',P('heic1302a',0.14)),('photo',P('opo0107a',0.7)),('photo',P('heic0706a',0.3,0.52,0.5))],
}
n=int(sys.argv[1]); out=S+'blind%d/'%n; os.makedirs(out,exist_ok=True)
items=SETS[n][:]; random.Random(100+n).shuffle(items); key={}
for i,(kind,src) in enumerate(items):
    im=piece(src,(760,760)) if not isinstance(src,Image.Image) else src.resize((760,int(760*src.size[1]/src.size[0])),Image.LANCZOS)
    im.save(out+'%02d.jpg'%(i+1),quality=88); key['%02d'%(i+1)]=kind
json.dump(key,open(S+'blind%d-key.json'%n,'w')); print(key)
