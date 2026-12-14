import json,glob,collections,sys
p=json.load(open(glob.glob(sys.argv[1]+'/*.cpuprofile')[0]))
lines=collections.Counter(); tot=0; own=collections.Counter()
for n in p['nodes']:
    f=n['callFrame']; name=f['functionName'] or '(anon)'
    for t in n.get('positionTicks',[]): lines[(name,t['line'])]+=t['ticks']
    tot+=n.get('hitCount',0); own[name]+=n.get('hitCount',0)
for name,t in own.most_common(9):
    ls=sorted([(l,t2) for (nm,l),t2 in lines.items() if nm==name])
    print(f'{name} {100*t/tot:.1f}%: ', ' '.join(f'{l}:{100*t2/tot:.1f}' for l,t2 in ls if 100*t2/tot>=0.5))
