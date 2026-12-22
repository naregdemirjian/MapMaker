# A blind set as one sheet with the key shown.  python3 blindsheet.py <round>
import sys, json
from sheet import sheet
S='/tmp/claude-0/s/220168993641/scratchpad/'; n=int(sys.argv[1]); key=json.load(open(S+'blind%d-key.json'%n))
tiles=[(('file',S+'blind%d/%s.jpg'%(n,k),None),k+('  OURS' if v=='ours' else '  photograph'),'',v=='ours') for k,v in sorted(key.items())]
sheet('/home/user/MapMaker/docs/research/galaxy-look/blind-%d.jpg'%n,'Blind test %d: the set as the judge saw it (without these labels)'%n,'Green = ours. Verdicts in BLIND.md.',tiles,5,T=(380,380),cap=24,quality=84,foot='Photograph pieces for study only: ESA/Hubble, ESO (CC BY 4.0); credits in README.md.')
